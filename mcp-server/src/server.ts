import { McpServer } from '@modelcontextprotocol/server';
import type { FutureTrackerClient } from './client.js';
import { registerPrompts } from './prompts.js';
import { registerResources } from './resources.js';
import { registerAgentHelpers } from './tools/agent-helpers.js';
import { registerDocuments } from './tools/documents.js';
import { registerHackathons } from './tools/hackathons.js';
import { registerInterviewPrep } from './tools/interview-prep.js';
import { registerOpportunities } from './tools/opportunities.js';
import { registerProgress } from './tools/progress.js';
import { registerRounds } from './tools/rounds.js';
import { registerWorkspace } from './tools/workspace.js';

export function createFutureTrackerMcpServer(client: FutureTrackerClient) {
    const server = new McpServer({ name: 'futuretracker-mcp', version: '0.1.0' });
    const ctx = { server, client };
    registerOpportunities(ctx);
    registerRounds(ctx);
    registerHackathons(ctx);
    registerInterviewPrep(ctx);
    registerProgress(ctx);
    registerDocuments(ctx);
    registerWorkspace(ctx);
    registerAgentHelpers(ctx);
    registerResources(ctx);
    registerPrompts(server);
    return server;
}
