import { z } from 'zod';
import { id, isoDate, limit, note, optionalUrl, patch, route, title, type ToolContext } from './shared.js';

export const opportunityStatus = z.enum(['applied', 'interviewed', 'shortlisted', 'selected', 'rejected', 'ghosted']);
export const opportunityCategory = z.enum(['internship', 'hackathon']);
export const opportunityFields = z.object({
    title, description: note(5000), link: optionalUrl(2048), deadline: isoDate.nullish(),
    applied_on: isoDate.nullish(), category: opportunityCategory.nullish(), status: opportunityStatus.optional(),
    notes: note(5000), campus_mode: z.enum(['on_campus', 'off_campus', '']).nullish(),
});
const key = z.object({ id });
const item = ({ id }: { id: string }) => `/opportunities/${id}`;

export function registerOpportunities(ctx: ToolContext) {
    route(ctx, 'list_opportunities', 'List tracked opportunities. Pass nextCursor back as cursor for the next page.',
        z.object({ limit, cursor: z.string().trim().min(1).max(512).optional(), status: opportunityStatus.optional(), category: opportunityCategory.optional() }),
        'GET', '/opportunities', (query) => ({ query }));
    route(ctx, 'get_opportunity', 'Get one tracked opportunity.', key, 'GET', item);
    route(ctx, 'create_opportunity', 'Add an internship or hackathon to the tracker; this does not submit an application.',
        opportunityFields, 'POST', '/opportunities', (body) => ({ body }));
    route(ctx, 'update_opportunity', 'Update specified fields of a tracked opportunity.',
        z.object({ id, changes: patch(opportunityFields) }), 'PATCH', item, ({ changes }) => ({ body: changes }));
    route(ctx, 'delete_opportunity', 'Permanently delete an opportunity and its related records.',
        key, 'DELETE', item);
}
