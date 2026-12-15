import { z } from 'zod';
import { date, id, isoDate, note, patch, route, type ToolContext } from './shared.js';

const fields = z.object({
    round_type: z.enum(['resume_shortlisted', 'oa', 'assignment', 'technical_assignment', 'technical', 'hr',
        'group_discussion', 'managerial', 'final', 'other']),
    scheduled_date: isoDate.nullish(),
    scheduled_time: z.string().regex(/^(?:([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?)?$/).nullish(),
    result: z.enum(['pending', 'cleared', 'rejected', 'skipped']).optional(),
    notes: note(5000),
});
const parent = z.object({ opportunityId: id });
const child = parent.extend({ roundId: id });
const collection = ({ opportunityId }: { opportunityId: string }) => `/opportunities/${opportunityId}/rounds`;
const item = (input: z.infer<typeof child>) => `${collection(input)}/${input.roundId}`;

export function registerRounds(ctx: ToolContext) {
    route(ctx, 'list_rounds', 'List all interview rounds for an internship.', parent, 'GET', collection);
    route(ctx, 'create_round', 'Add an interview round; omit round_number to use the next number.',
        parent.extend({ round_number: z.number().int().min(1).optional(), ...fields.shape }),
        'POST', collection, ({ opportunityId, ...body }) => ({ body }));
    route(ctx, 'update_round', 'Update a round’s schedule, result, type, or notes.',
        child.extend({ changes: patch(fields) }), 'PATCH', item, ({ changes }) => ({ body: changes }));
    route(ctx, 'delete_round', 'Delete an interview round.', child, 'DELETE', item);
    route(ctx, 'list_upcoming_rounds', 'List pending scheduled internship rounds in an inclusive date range.',
        z.object({ from: date, to: date }).refine(({ from, to }) =>
            to >= from && Date.parse(to) - Date.parse(from) <= 366 * 86_400_000,
        'Date range must be ordered and at most 366 days.'),
        'GET', '/opportunities/rounds/upcoming', (query) => ({ query }));
}
