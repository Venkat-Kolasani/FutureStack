import { createServer, type ServerResponse } from 'node:http';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { FutureTrackerClient } from './client.js';
import { createFutureTrackerMcpServer } from './server.js';

function json(res: ServerResponse, status: number, body: object) {
    res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(body));
}

export function createHttpServer({ baseUrl, apiKey }: { baseUrl?: string; apiKey?: string } = {}) {
    return createServer(async (req, res) => {
        const host = req.headers.host;
        if (!host || !/^(?:localhost|127\.0\.0\.1)(?::\d+)?$/i.test(host) || req.headers.origin !== undefined) {
            return json(res, 403, { error: 'Only local, non-browser MCP clients are allowed.' });
        }
        if (req.method === 'GET' && req.url === '/health') return json(res, 200, { status: 'ok' });
        if (req.url !== '/mcp') return json(res, 404, { error: 'Not found' });

        const authorization = req.headers.authorization;
        const headerKey = req.headers['x-api-key'];
        const token = authorization !== undefined
            ? /^Bearer (ft_live_[A-Za-z0-9_-]{43})$/i.exec(authorization)?.[1]
            : typeof headerKey === 'string' && /^ft_live_[A-Za-z0-9_-]{43}$/.test(headerKey)
                ? headerKey
                : undefined;
        if (!token && (authorization !== undefined || headerKey !== undefined)) {
            return json(res, 401, { error: 'Supply a valid FutureTracker API key.' });
        }
        const credential = token || apiKey || process.env.FUTURESTACK_API_KEY;
        if (!credential) return json(res, 401, { error: 'A FutureTracker API key is required.' });

        const mcp = createFutureTrackerMcpServer(new FutureTrackerClient({ baseUrl, apiKey: credential }));
        const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
        res.once('close', () => { void mcp.close(); });
        try {
            await mcp.connect(transport);
            await transport.handleRequest(req, res);
        } catch {
            if (!res.headersSent) json(res, 500, { error: 'MCP request failed.' });
            else res.end();
        }
    });
}
