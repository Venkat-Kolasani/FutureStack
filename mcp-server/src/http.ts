import { createServer, type ServerResponse } from 'node:http';
import { toNodeHandler } from '@modelcontextprotocol/node';
import { createMcpHandler } from '@modelcontextprotocol/server';
import { FutureTrackerClient } from './client.js';
import { createFutureTrackerMcpServer } from './server.js';

function json(res: ServerResponse, status: number, body: object) {
    res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(body));
}

function credential(authorization: string | null, headerKey: string | null) {
    if (authorization !== null) return /^Bearer (ft_live_[A-Za-z0-9_-]{43})$/i.exec(authorization)?.[1];
    return headerKey && /^ft_live_[A-Za-z0-9_-]{43}$/.test(headerKey) ? headerKey : undefined;
}

export function createHttpServer({ baseUrl }: { baseUrl?: string } = {}) {
    const handler = createMcpHandler(({ requestInfo }) => {
        const token = credential(requestInfo?.headers.get('authorization') ?? null, requestInfo?.headers.get('x-api-key') ?? null);
        if (!token) throw new Error('Missing request credential.');
        return createFutureTrackerMcpServer(new FutureTrackerClient({ baseUrl, apiKey: token }));
    });
    const handleMcp = toNodeHandler(handler);
    const server = createServer(async (req, res) => {
        const host = req.headers.host;
        if (!host || !/^(?:localhost|127\.0\.0\.1)(?::\d+)?$/i.test(host) || req.headers.origin !== undefined) {
            return json(res, 403, { error: 'Only local, non-browser MCP clients are allowed.' });
        }
        if (req.method === 'GET' && req.url === '/health') return json(res, 200, { status: 'ok' });
        if (req.url !== '/mcp') return json(res, 404, { error: 'Not found' });

        const token = credential(req.headers.authorization ?? null, typeof req.headers['x-api-key'] === 'string' ? req.headers['x-api-key'] : null);
        if (!token) return json(res, 401, { error: 'Supply a valid FutureTracker API key in Authorization or X-API-Key.' });

        try {
            await handleMcp(req, res);
        } catch {
            if (!res.headersSent) json(res, 500, { error: 'MCP request failed.' });
            else res.end();
        }
    });
    server.once('close', () => { void handler.close(); });
    return server;
}
