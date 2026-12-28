import type { CallToolResult, McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import { FutureTrackerApiError, type FutureTrackerClient, type ApiRequest } from '../client.js';

export type ToolContext = { server: McpServer; client: FutureTrackerClient };
type ToolHints = { destructive?: boolean; idempotent?: boolean; openWorld?: boolean };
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
    hints: ToolHints = {},
) {
    const readOnly = method === 'GET';
    const destructive = hints.destructive ?? (name.startsWith('delete_') || name === 'revoke_share_link');
    const idempotent = hints.idempotent ?? (readOnly ? true : undefined);
    const annotations = {
        readOnlyHint: readOnly, destructiveHint: destructive, openWorldHint: hints.openWorld ?? false,
        ...(destructive ? { idempotentHint: false } : idempotent !== undefined ? { idempotentHint: idempotent } : {}),
    };
    const result = (data: unknown, isError = false): CallToolResult => ({
        ...(isError ? { isError } : {}), content: [{ type: 'text', text: JSON.stringify(data) }],
    });
    const runTool = async (input: z.output<z.ZodObject<S>>, confirm?: boolean) => {
        if (!readOnly && process.env.FUTURESTACK_READ_ONLY === 'true') {
            return result({ guardrail: 'read_only_mode', message: 'Server is running in FUTURESTACK_READ_ONLY=true mode.' }, true);
        }
        if (destructive && confirm !== true) {
            return result({
                guardrail: 'confirmation_required', action: name, target: input,
                message: 'Destructive action blocked by guardrail. Re-call with confirm: true to proceed.',
            }, true);
        }
        try {
            return result(await run(input, client));
        } catch (error) {
            const message = error instanceof Error ? error.message : 'FutureTracker request failed.';
            const data = error instanceof FutureTrackerApiError
                ? { error: message, status: error.status, response: error.response }
                : { error: message };
            return result(data, true);
        }
    };
    if (destructive) {
        const guarded = inputSchema.extend({ confirm: z.boolean().optional().describe('Set true after confirming this destructive action.') });
        server.registerTool(name, { description, inputSchema: guarded, annotations },
            (input) => {
                const { confirm, ...target } = input as Record<string, unknown>;
                return runTool(target as z.output<z.ZodObject<S>>, confirm === true);
            });
    } else {
        server.registerTool(name, { description, inputSchema, annotations }, (input) => runTool(input));
    }
}

export const empty = z.object({});

export function route<S extends z.ZodRawShape>(
    ctx: ToolContext, name: string, description: string, schema: z.ZodObject<S>,
    method: NonNullable<ApiRequest['method']>,
    path: string | ((input: z.output<z.ZodObject<S>>) => string),
    payload?: (input: z.output<z.ZodObject<S>>) => Omit<ApiRequest, 'method'>,
    hints?: ToolHints,
) {
    tool(ctx, name, description, schema, (input, client) => client.request(
        typeof path === 'string' ? path : path(input),
        { method, ...payload?.(input) },
    ), method, hints);
}
