import { z } from 'zod';
import { id, isoDate, limit, note, optionalUrl, patch, route, title, type ToolContext } from './shared.js';

const status = z.enum(['applied', 'interviewed', 'shortlisted', 'selected', 'rejected', 'ghosted']);
const category = z.enum(['internship', 'hackathon']);
const fields = z.object({
    title, description: note(5000), link: optionalUrl(2048), deadline: isoDate.nullish(),
    applied_on: isoDate.nullish(), category: category.nullish(), status: status.optional(),
    notes: note(5000), campus_mode: z.enum(['on_campus', 'off_campus', '']).nullish(),
});
const key = z.object({ id });
const item = ({ id }: { id: string }) => `/opportunities/${id}`;

export function registerOpportunities(ctx: ToolContext) {
    route(ctx, 'list_opportunities', 'List tracked opportunities. Pass nextCursor back as cursor for the next page.',
        z.object({ limit, cursor: z.string().trim().min(1).max(512).optional(), status: status.optional(), category: category.optional() }),
        'GET', '/opportunities', (query) => ({ query }));
    route(ctx, 'get_opportunity', 'Get one tracked opportunity.', key, 'GET', item);
    route(ctx, 'create_opportunity', 'Add an internship or hackathon to the tracker; this does not submit an application.',
        fields, 'POST', '/opportunities', (body) => ({ body }));
    route(ctx, 'update_opportunity', 'Update specified fields of a tracked opportunity.',
        z.object({ id, changes: patch(fields) }), 'PATCH', item, ({ changes }) => ({ body: changes }));
    route(ctx, 'delete_opportunity', 'Permanently delete an opportunity and its related records.',
        key, 'DELETE', item);
}
