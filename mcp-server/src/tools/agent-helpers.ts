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

    tool(ctx, 'track_application', 'Record an application without submitting it. Checks exact link first, then case-insensitive title. Set updateIfExists to update a match instead of reporting it.',
        opportunityFields.extend({ updateIfExists: z.boolean().optional() }), async ({ updateIfExists, ...body }, client) => {
            let existing: Opportunity | undefined;
            for await (const item of opportunities(client)) {
                if (body.link && item.link === body.link) {
                    existing = item;
                    break;
                }
                if (!existing && item.title.toLowerCase() === body.title.toLowerCase()) {
                    existing = item;
                    if (!body.link) break;
                }
            }
            if (existing) {
                if (!updateIfExists) return { duplicateFound: true, existing };
                const opportunity = await client.request(`/opportunities/${existing.id}`, { method: 'PATCH', body });
                return { duplicateFound: true, updated: true, opportunity };
            }
            const opportunity = await client.request('/opportunities', { method: 'POST', body });
            return { duplicateFound: false, created: true, opportunity };
        }, 'POST');
}
