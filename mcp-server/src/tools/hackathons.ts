import { z } from 'zod';
import { id, isoDate, note, patch, priority, route, title, type ToolContext } from './shared.js';

const parent = z.object({ opportunityId: id });
const member = z.object({
    name: z.string().trim().min(1).max(100), role: note(50),
    email: z.union([z.string().trim().max(200).pipe(z.email()), z.literal('')]).nullish(),
});
const team = z.object({ name: member.shape.name, description: note(500) });
const ideas = z.object({ title, description: note(2000), category: z.enum(['feature', 'design', 'tech', 'other']).optional() });
const tasks = z.object({
    title, description: note(2000), assigned_to: note(100), status: z.enum(['todo', 'in_progress', 'done']).optional(),
    priority: priority.optional(), due_date: isoDate.nullish(),
});
const checklist = z.object({ title, sort_order: z.number().int().min(0).optional() });
const base = ({ opportunityId }: { opportunityId: string }) => `/hackathons/${opportunityId}`;
const teamPath = (input: z.infer<typeof parent>) => `${base(input)}/team`;

function children<S extends z.ZodRawShape, U extends z.ZodRawShape>(
    ctx: ToolContext, singular: string, label: string, suffix: string, create: z.ZodObject<S>, update: z.ZodObject<U>,
    list?: string,
) {
    const collection = (input: z.infer<typeof parent>) => `${base(input)}/${suffix}`;
    const child = parent.extend({ id });
    const item = (input: z.infer<typeof child>) => `${collection(input)}/${input.id}`;
    if (list) route(ctx, list, `List ${label} records for a hackathon.`, parent, 'GET', collection);
    route(ctx, `create_${singular}`, `Add a ${label} record to a hackathon.`,
        parent.extend({ data: create }), 'POST', collection, ({ data }) => ({ body: data }));
    route(ctx, `update_${singular}`, `Update a hackathon ${label} record.`,
        child.extend({ changes: patch(update) }), 'PUT', item, ({ changes }) => ({ body: changes }));
    route(ctx, `delete_${singular}`, `Delete a hackathon ${label} record.`, child, 'DELETE', item);
}

export function registerHackathons(ctx: ToolContext) {
    route(ctx, 'get_hackathon_team', 'Get a hackathon team, its members, and your role.', parent, 'GET', teamPath);
    route(ctx, 'create_hackathon_team', 'Create a team for a hackathon.',
        parent.extend({ data: team }), 'POST', teamPath, ({ data }) => ({ body: data }));
    route(ctx, 'update_hackathon_team', 'Update a hackathon team’s name or description.',
        parent.extend({ changes: patch(team) }), 'PUT', teamPath, ({ changes }) => ({ body: changes }));

    children(ctx, 'hackathon_member', 'team member', 'team/members', member, member);
    children(ctx, 'hackathon_idea', 'idea', 'ideas', ideas, ideas.extend({ is_selected: z.boolean().optional() }), 'list_hackathon_ideas');
    children(ctx, 'hackathon_task', 'task', 'tasks', tasks, tasks, 'list_hackathon_tasks');
    children(ctx, 'hackathon_checklist_item', 'checklist item', 'checklist', checklist,
        checklist.extend({ is_completed: z.boolean().optional() }), 'list_hackathon_checklist');

    const vote = parent.extend({ ideaId: id });
    const votePath = (input: z.infer<typeof vote>) => `${base(input)}/ideas/${input.ideaId}/vote`;
    route(ctx, 'vote_hackathon_idea', 'Cast your vote for an idea.', vote, 'PUT', votePath);
    route(ctx, 'unvote_hackathon_idea', 'Remove your vote from an idea.', vote, 'DELETE', votePath);
    route(ctx, 'create_hackathon_invite', 'Create a link allowing another user to join a hackathon team.',
        parent.extend({ role: z.enum(['editor', 'viewer']).optional(), expiresInHours: z.number().int().min(1).max(720).optional() }),
        'POST', (input) => `${base(input)}/invites`, ({ opportunityId, ...body }) => ({ body }));
    route(ctx, 'accept_hackathon_invite', 'Join a hackathon team using its invitation token.',
        z.object({ token: z.string().regex(/^[A-Za-z0-9_-]{43}$/) }), 'POST', ({ token }) => `/hackathons/invites/${token}/accept`);
}
