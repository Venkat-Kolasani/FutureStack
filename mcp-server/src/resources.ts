import type { ApiRequest } from './client.js';
import type { ToolContext } from './tools/shared.js';

export function registerResources({ server, client }: ToolContext) {
    function register(name: string, description: string, path: string, options?: () => ApiRequest) {
        const uri = `futuretracker://${name}`;
        server.registerResource(name, uri, { description, mimeType: 'application/json' }, async () => ({
            contents: [{ uri, mimeType: 'application/json', text: JSON.stringify(await client.request(path, options?.())) }],
        }));
    }

    register('me', 'Identity associated with the current connection.', '/me');
    register('opportunities', 'First page of tracked opportunities; use list_opportunities to continue.',
        '/opportunities');
    register('analytics', 'Current workspace analytics.', '/analytics');
    register('upcoming-rounds', 'Pending interview rounds from today through the next 30 days (UTC).',
        '/opportunities/rounds/upcoming', () => {
            const today = new Date();
            const end = new Date(today);
            end.setUTCDate(end.getUTCDate() + 30);
            return { query: { from: today.toISOString().slice(0, 10), to: end.toISOString().slice(0, 10) } };
        });
}
