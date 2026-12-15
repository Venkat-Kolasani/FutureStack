import { z } from 'zod';
import { date, empty, id, note, patch, route, type ToolContext } from './shared.js';

const key = z.object({ id });
const track = z.object({ name: z.string().trim().min(1).max(80) });
const fields = z.object({
    logDate: date, didLog: z.boolean(), whatDidYouDo: note(4000), whatDidYouLearn: note(4000),
    metadata: z.record(z.string().min(1).max(40), z.union([z.string().max(2000), z.number(), z.boolean(), z.null()]))
        .refine((data) => Object.keys(data).length <= 20, 'At most 20 metadata entries.').optional(),
    mood: z.enum(['easy', 'moderate', 'hard']).nullish(),
});
const log = fields.extend({ trackId: id }).refine(
    ({ didLog, whatDidYouDo }) => !didLog || Boolean(whatDidYouDo),
    { path: ['whatDidYouDo'], message: 'Required when didLog is true.' },
);
const trackPath = ({ id }: { id: string }) => `/progress/tracks/${id}`;
const logPath = ({ id }: { id: string }) => `/progress/logs/${id}`;

export function registerProgress(ctx: ToolContext) {
    route(ctx, 'list_progress_tracks', 'List learning tracks.', empty, 'GET', '/progress/tracks');
    route(ctx, 'create_progress_track', 'Create a learning track.',
        track.extend({ templateType: z.enum(['leetcode', 'dev', 'system_design', 'mock', 'reading', 'custom']) }),
        'POST', '/progress/tracks', (body) => ({ body }));
    route(ctx, 'update_progress_track', 'Rename a track or set whether it is active.',
        key.extend({ changes: patch(track.extend({ isActive: z.boolean() })) }), 'PATCH', trackPath, ({ changes }) => ({ body: changes }));
    route(ctx, 'delete_progress_track', 'Delete a learning track.',
        key, 'DELETE', trackPath);
    route(ctx, 'get_progress_heatmap', 'Get the learning activity heatmap, optionally ending on a specific date.',
        z.object({ end: date.optional() }), 'GET', '/progress/heatmap', (query) => ({ query }));
    route(ctx, 'get_progress_logs_by_date', 'List logs across tracks for a calendar date.',
        z.object({ date }), 'GET', ({ date }) => `/progress/logs/date/${date}`);
    route(ctx, 'get_progress_logs_by_track', 'List logs for a learning track.',
        z.object({ trackId: id }), 'GET', ({ trackId }) => `/progress/logs/${trackId}`);
    route(ctx, 'create_progress_log', 'Record activity for a learning track on a given day.',
        log, 'POST', '/progress/logs', (body) => ({ body }));
    route(ctx, 'update_progress_log', 'Update fields in an existing learning log.',
        key.extend({ changes: patch(fields) }), 'PATCH', logPath, ({ changes }) => ({ body: changes }));
    route(ctx, 'delete_progress_log', 'Delete a learning log.', key, 'DELETE', logPath);
}
