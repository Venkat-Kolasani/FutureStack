import { z } from 'zod';
import { empty, id, limit, route, type ToolContext } from './shared.js';

const shares = '/share-links';
const preferences = '/notification-preferences';
const ai = '/ai-settings';
const shareFields = z.object({
    status: z.boolean(), rounds: z.boolean(), rejectedRound: z.boolean(), dateApplied: z.boolean(),
    description: z.boolean(), deadline: z.boolean(), applicationLink: z.boolean(),
}).partial();

export function registerWorkspace(ctx: ToolContext) {
    route(ctx, 'get_me', 'Get the identity associated with this connection.', empty, 'GET', '/me');
    route(ctx, 'get_analytics', 'Get application, hackathon, and interview pipeline analytics.', empty, 'GET', '/analytics');
    route(ctx, 'list_share_links', 'List active share links for your account.', empty, 'GET', shares);
    route(ctx, 'create_share_link', 'Create a public, read-only snapshot URL. Omit opportunityIds to share all opportunities.',
        z.object({
            opportunityIds: z.array(id).min(1).max(100).refine((ids) => new Set(ids).size === ids.length, 'IDs must be unique.').optional(),
            fields: shareFields.optional(), expiry: z.enum(['24h', '7d', 'permanent']).optional(),
            passcode: z.string().regex(/^\d{4}$/).optional(),
        }), 'POST', shares, (body) => ({ body }));
    route(ctx, 'revoke_share_link', 'Revoke a share link immediately.',
        z.object({ id }), 'DELETE', ({ id }) => `${shares}/${id}`);
    route(ctx, 'list_notifications', 'List recent in-app notifications.',
        z.object({ limit }), 'GET', '/notifications', (query) => ({ query }));
    route(ctx, 'mark_notification_read', 'Mark an in-app notification as read.',
        z.object({ id }), 'PATCH', ({ id }) => `/notifications/${id}/read`, undefined, { idempotent: false });
    route(ctx, 'get_notification_preferences', 'Get reminder email preferences.', empty, 'GET', preferences);
    route(ctx, 'update_notification_preferences', 'Enable or disable deadline reminder emails.',
        z.object({ deadlineEmailEnabled: z.boolean() }), 'PUT', preferences, (body) => ({ body }), { idempotent: true });
    route(ctx, 'get_ai_settings', 'Get AI provider and model settings without revealing stored keys.', empty, 'GET', ai);
    route(ctx, 'update_ai_settings', 'Set both the AI provider and model; prefer the dashboard for entering secret provider keys.',
        z.object({
            provider: z.enum(['gemini', 'ollama']), model: z.string().trim().min(1).max(100),
            apiKey: z.union([z.literal(''), z.string().trim().min(10).max(500)]).optional(),
        }), 'PUT', ai, (body) => ({ body }), { idempotent: true });
    route(ctx, 'delete_ai_settings', 'Clear stored AI provider settings and credentials.', empty, 'DELETE', ai);
}
