import { z } from 'zod';
import type { FutureTrackerClient } from '../client.js';
import { opportunityCategory, opportunityFields, opportunityStatus } from './opportunities.js';
import { empty, id, limit, tool, type ToolContext } from './shared.js';

const opportunityPage = z.object({
    items: z.array(z.looseObject({
        id, title: z.string(), description: z.string().nullish(), link: z.string().nullish(),
        notes: z.string().nullish(),
    })),
    nextCursor: z.string().nullable(),
});
const analyticsSummary = z.object({
    total: z.number(), statusCounts: z.record(z.string(), z.number()),
    categoryCounts: z.record(z.string(), z.number()), metrics: z.record(z.string(), z.number()),
});
type Filters = { status?: z.infer<typeof opportunityStatus>; category?: z.infer<typeof opportunityCategory> };
type Opportunity = z.infer<typeof opportunityPage>['items'][number];

function normalizedLink(link?: string | null) {
    if (!link) return undefined;
    try {
        return new URL(link).href;
    } catch {
        return undefined;
    }
}

async function* opportunities(client: FutureTrackerClient, filters: Filters = {}) {
    let cursor: string | undefined;
    const seen = new Set<string>();
    do {
        const page = opportunityPage.parse(await client.request('/opportunities', { query: { ...filters, limit: 100, cursor } }));
        yield* page.items;
        cursor = page.nextCursor ?? undefined;
        if (cursor && seen.has(cursor)) throw new Error('FutureTracker returned a repeated opportunity cursor.');
        if (cursor) seen.add(cursor);
    } while (cursor);
}

export function registerAgentHelpers(ctx: ToolContext) {
    tool(ctx, 'get_workspace_snapshot', 'Get your identity, key analytics, pending interview rounds for the next 14 days (UTC), and the five newest opportunities.',
        empty, async (_, client) => {
            const today = new Date();
            const end = new Date(today);
            end.setUTCDate(end.getUTCDate() + 14);
            const [me, analytics, upcomingRounds, recent] = await Promise.all([
                client.request('/me'),
                client.request('/analytics'),
                client.request('/opportunities/rounds/upcoming', {
                    query: { from: today.toISOString().slice(0, 10), to: end.toISOString().slice(0, 10) },
                }),
                client.request('/opportunities', { query: { limit: 5 } }),
            ]);
            const recentOpportunities = opportunityPage.parse(recent).items.map(({ id, title, link, category, status, deadline }) =>
                ({ id, title, link, category, status, deadline }));
            return { me, analytics: analyticsSummary.parse(analytics), upcomingRounds, recentOpportunities };
        });

    tool(ctx, 'find_opportunities', 'Search titles, descriptions, links, and notes case-insensitively. Returns up to limit matches (default 25) across pages, newest first.',
        z.object({
            query: z.string().trim().min(1).max(5000), status: opportunityStatus.optional(),
            category: opportunityCategory.optional(), limit,
        }), async ({ query, limit = 25, ...filters }, client) => {
            const needle = query.toLowerCase();
            const items: Opportunity[] = [];
            for await (const item of opportunities(client, filters)) {
                if ([item.title, item.description, item.link, item.notes].some((field) => field?.toLowerCase().includes(needle))) {
                    items.push(item);
                    if (items.length === limit) break;
                }
            }
            return { items };
        });

    tool(ctx, 'track_application', 'Record an application without submitting it. Set updateIfExists to update only a matching posting URL or an explicit opportunityId. Title-only matches never overwrite a record.',
        opportunityFields.extend({
            updateIfExists: z.boolean().optional(), opportunityId: id.optional().describe('Existing record to target explicitly'),
        }), async ({ updateIfExists, opportunityId, ...body }, client) => {
            if (opportunityId) {
                const path = `/opportunities/${opportunityId}`;
                if (!updateIfExists) return { duplicateFound: true, existing: await client.request(path) };
                const opportunity = await client.request(path, { method: 'PATCH', body });
                return { duplicateFound: true, updated: true, opportunity };
            }
            const link = normalizedLink(body.link);
            const title = body.title.toLowerCase();
            const candidates: Opportunity[] = [];
            for await (const item of opportunities(client)) {
                const existingLink = normalizedLink(item.link);
                if (link && existingLink === link) {
                    if (!updateIfExists) return { duplicateFound: true, existing: item };
                    const opportunity = await client.request(`/opportunities/${item.id}`, { method: 'PATCH', body });
                    return { duplicateFound: true, updated: true, opportunity };
                }
                if ((!link || !existingLink) && item.title.toLowerCase() === title) {
                    candidates.push(item);
                }
            }
            if (candidates.length) {
                if (!updateIfExists && candidates.length === 1) return { duplicateFound: true, existing: candidates[0] };
                return {
                    duplicateFound: true, action: 'ambiguous_title_match', candidates,
                    message: 'A matching title is not enough to identify a posting. Verify a candidate and supply its opportunityId to update it.',
                };
            }
            const opportunity = await client.request('/opportunities', { method: 'POST', body });
            return { duplicateFound: false, created: true, opportunity };
        }, 'POST');
}
