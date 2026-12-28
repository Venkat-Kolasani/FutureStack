import { createServer } from 'node:http';
import { once } from 'node:events';

export async function mockApi(handle: (request: { method: string; url: URL; auth?: string; contentType?: string; body: unknown }) =>
    { status?: number; data?: unknown; text?: string }) {
    const server = createServer(async (req, res) => {
        const chunks: Buffer[] = [];
        for await (const chunk of req) chunks.push(chunk);
        const raw = Buffer.concat(chunks).toString();
        const result = handle({
            method: req.method ?? '',
            url: new URL(req.url ?? '/', 'http://localhost'),
            auth: req.headers.authorization,
            contentType: req.headers['content-type'],
            body: raw ? JSON.parse(raw) : undefined,
        });
        res.writeHead(result.status ?? 200, { 'Content-Type': result.text === undefined ? 'application/json' : 'text/plain' });
        res.end(result.text ?? JSON.stringify(result.data));
    });
    const url = await listen(server);
    return { url, close: () => close(server) };
}

export async function listen(server: ReturnType<typeof createServer>) {
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('Missing local address');
    return `http://127.0.0.1:${address.port}`;
}

export function close(server: ReturnType<typeof createServer>) {
    return new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
}
