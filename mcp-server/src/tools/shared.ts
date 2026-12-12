import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { FutureTrackerApiError, type FutureTrackerClient, type ApiRequest } from '../client.js';

export type ToolContext = { server: McpServer; client: FutureTrackerClient };
export const id = z.guid().describe('Record UUID');
export const date = z.iso.date().describe('Calendar date (YYYY-MM-DD)');
export const isoDate = z.union([date, z.iso.datetime({ offset: true, local: true })]);
export const title = z.string().trim().min(1).max(200);
export const priority = z.enum(['low', 'medium', 'high']);
export const limit = z.number().int().min(1).max(100).optional().describe('Maximum number of results (default 25)');
export const note = (max: number) => z.string().trim().max(max).nullish();
export const optionalUrl = (max: number) => z.union([
    z.string().trim().max(max).pipe(z.url({ protocol: /^https?$/ })),
    z.literal(''),
]).nullish();

export function patch<S extends z.ZodRawShape>(schema: z.ZodObject<S>) {
    return schema.partial().refine((data) => Object.keys(data).length > 0, 'Provide at least one field to update.');
}

export function tool<S extends z.ZodRawShape>(
    { server, client }: ToolContext,
    name: string,
    description: string,
    inputSchema: z.ZodObject<S>,
    run: (input: z.output<z.ZodObject<S>>, client: FutureTrackerClient) => Promise<unknown>,
    method: NonNullable<ApiRequest['method']> = 'GET',
) {
    server.registerTool<z.ZodRawShape, z.ZodObject<S>>(name, {
        description, inputSchema,
        annotations: { readOnlyHint: method === 'GET', destructiveHint: method === 'DELETE' || method === 'PUT' || method === 'PATCH' },
    }, async (input) => {
        try {
            return { content: [{ type: 'text', text: JSON.stringify(await run(input, client)) }] };
        } catch (error) {
            const message = error instanceof Error ? error.message : 'FutureTracker request failed.';
            const data = error instanceof FutureTrackerApiError
                ? { error: message, status: error.status, response: error.response }
                : { error: message };
            return { isError: true, content: [{ type: 'text', text: JSON.stringify(data) }] };
        }
    });
}

export const empty = z.object({});

export function route<S extends z.ZodRawShape>(
    ctx: ToolContext, name: string, description: string, schema: z.ZodObject<S>,
    method: NonNullable<ApiRequest['method']>,
    path: string | ((input: z.output<z.ZodObject<S>>) => string),
    payload?: (input: z.output<z.ZodObject<S>>) => Omit<ApiRequest, 'method'>,
) {
    tool(ctx, name, description, schema, (input, client) => client.request(
        typeof path === 'string' ? path : path(input),
        { method, ...payload?.(input) },
    ), method);
}
