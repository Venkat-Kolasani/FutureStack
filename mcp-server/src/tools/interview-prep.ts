import { z } from 'zod';
import { FutureTrackerApiError } from '../client.js';
import { id, note, patch, priority, route, tool, type ToolContext } from './shared.js';

const parent = z.object({ opportunityId: id });
const child = parent.extend({ id });
const base = ({ opportunityId }: { opportunityId: string }) => `/interview-prep/${opportunityId}`;
const question = z.string().trim().min(1).max(500);

function children<S extends z.ZodRawShape>(
    ctx: ToolContext, singular: string, label: string, suffix: string, fields: z.ZodObject<S>,
) {
    const collection = (input: z.infer<typeof parent>) => `${base(input)}/${suffix}`;
    const item = (input: z.infer<typeof child>) => `${collection(input)}/${input.id}`;
    route(ctx, `create_${singular}`, `Add a ${label} to interview prep.`,
        parent.extend({ data: fields }), 'POST', collection, ({ data }) => ({ body: data }));
    route(ctx, `update_${singular}`, `Update a ${label} in interview prep.`,
        child.extend({ changes: patch(fields) }), 'PUT', item, ({ changes }) => ({ body: changes }));
    route(ctx, `delete_${singular}`, `Delete a ${label} from interview prep.`, child, 'DELETE', item);
}

export function registerInterviewPrep(ctx: ToolContext) {
    route(ctx, 'get_interview_prep', 'Get the prep workspace, including questions, topics, and behavioral stories.',
        parent, 'GET', base);
    tool(ctx, 'upsert_interview_prep', 'Create the prep workspace if missing or update its company research and reflection notes.',
        parent.extend({ company_research: note(10000), reflection_notes: note(10000) }),
        async ({ opportunityId, ...body }, client) => {
            const path = base({ opportunityId });
            const current = await client.request(path) as { prep: unknown };
            if (current.prep) {
                return Object.keys(body).length ? client.request(path, { method: 'PUT', body }) : current;
            }
            try {
                return await client.request(path, { method: 'POST', body });
            } catch (error) {
                if (!(error instanceof FutureTrackerApiError) || error.status !== 400
                    || (error.response as { error?: string } | null)?.error !== 'Interview prep already exists for this internship') throw error;
                return Object.keys(body).length ? client.request(path, { method: 'PUT', body }) : client.request(path);
            }
        }, 'PUT', { idempotent: true });
    children(ctx, 'interview_question', 'practice question', 'questions',
        z.object({ question, answer: note(5000), is_prepared: z.boolean().optional() }));
    children(ctx, 'interview_topic', 'technical topic', 'topics',
        z.object({ topic: z.string().trim().min(1).max(200), priority: priority.optional(), is_reviewed: z.boolean().optional() }));
    children(ctx, 'behavioral_story', 'behavioral story', 'behavioral',
        z.object({ question, situation: note(2000), task: note(2000), action: note(2000), result: note(2000) }));
}
