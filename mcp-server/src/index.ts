#!/usr/bin/env node
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { FutureTrackerClient } from './client.js';
import { createHttpServer } from './http.js';
import { createFutureTrackerMcpServer } from './server.js';

async function main() {
    if (process.argv.includes('--http') || process.env.MCP_TRANSPORT === 'http') {
        const port = Number(process.env.MCP_PORT || 3002);
        if (!Number.isInteger(port) || port < 1 || port > 65535) {
            throw new Error('MCP_PORT must be an integer between 1 and 65535.');
        }
        const http = createHttpServer();
        http.on('error', (error) => {
            console.error(error.message);
            process.exitCode = 1;
        });
        http.listen(port, '127.0.0.1', () => console.error(`FutureTracker MCP listening at http://127.0.0.1:${port}/mcp`));
        return;
    }

    if (!process.env.FUTURESTACK_API_KEY) throw new Error('Set FUTURESTACK_API_KEY to start FutureTracker MCP over stdio.');
    await createFutureTrackerMcpServer(new FutureTrackerClient()).connect(new StdioServerTransport());
}

main().catch((error: Error) => {
    console.error(error.message);
    process.exitCode = 1;
});
