import { createInterface } from 'node:readline';
import { PassThrough } from 'node:stream';
import { Client, InMemoryTransport, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { StdioServerTransport, serveStdio } from '@modelcontextprotocol/server/stdio';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { FutureTrackerClient } from '../src/client.js';
import { createHttpServer } from '../src/http.js';
import { createFutureTrackerMcpServer } from '../src/server.js';
import { close, listen, mockApi } from './mock-api.js';

const key = `ft_live_${'a'.repeat(43)}`;
const otherKey = `ft_live_${'b'.repeat(43)}`;
const id = '00000000-0000-4000-8000-000000000001';
const revision = '2026-07-28';
const modernRequest = (method: string, params = {}, id = 1) => ({
    jsonrpc: '2.0', id, method, params: { ...params, _meta: {
        'io.modelcontextprotocol/protocolVersion': revision,
        'io.modelcontextprotocol/clientCapabilities': {},
    } },
});
const tools = `
list_opportunities get_opportunity create_opportunity update_opportunity delete_opportunity
list_rounds create_round update_round delete_round list_upcoming_rounds
get_hackathon_team create_hackathon_team update_hackathon_team
create_hackathon_member update_hackathon_member delete_hackathon_member
list_hackathon_ideas create_hackathon_idea update_hackathon_idea delete_hackathon_idea vote_hackathon_idea unvote_hackathon_idea
list_hackathon_tasks create_hackathon_task update_hackathon_task delete_hackathon_task
list_hackathon_checklist create_hackathon_checklist_item update_hackathon_checklist_item delete_hackathon_checklist_item
create_hackathon_invite accept_hackathon_invite
get_interview_prep upsert_interview_prep create_interview_question update_interview_question delete_interview_question
create_interview_topic update_interview_topic delete_interview_topic create_behavioral_story update_behavioral_story delete_behavioral_story
list_progress_tracks create_progress_track update_progress_track delete_progress_track get_progress_heatmap
get_progress_logs_by_date get_progress_logs_by_track create_progress_log update_progress_log delete_progress_log
list_documents get_document list_documents_by_opportunity create_document update_document delete_document assign_document unassign_document
get_ai_resume_check run_ai_resume_check get_me get_analytics list_share_links create_share_link revoke_share_link
list_notifications mark_notification_read get_notification_preferences update_notification_preferences
get_ai_settings update_ai_settings delete_ai_settings
get_workspace_snapshot find_opportunities track_application
`.trim().split(/\s+/);

const apiError = { error: 'Validation Error', details: [{ field: 'cursor', message: 'Invalid cursor' }] };
const first = { id, title: 'Engineer', description: 'Cloud', notes: 'Platform team', link: 'https://example.com/first' };
const second = { id: '00000000-0000-4000-8000-000000000002', title: 'Developer', link: 'https://example.com/second' };
const companyA = { id: '00000000-0000-4000-8000-000000000003', title: 'Software Engineer Intern', link: 'https://company-a.example/jobs/1' };
const analytics = { total: 2, statusCounts: { applied: 2 }, categoryCounts: { internship: 2 }, metrics: { inProgress: 2 } };
const upstream = vi.fn();
const api = await mockApi(({ auth, url, method, body }) => {
    const query = Object.fromEntries(url.searchParams);
    upstream({ path: url.pathname, method, query, body });
    if (query.cursor === 'bad') return { status: 400, data: apiError };
    if (method === 'DELETE') return { status: 204 };
    if (method === 'GET' && url.pathname === '/api/v1/opportunities') {
        if (query.category === 'hackathon') return { status: 503, data: { error: 'Unavailable' } };
        if (query.limit === '100') return { data: query.cursor ? { items: [second, companyA], nextCursor: null } : { items: [first], nextCursor: 'page-2' } };
        if (query.limit === '5' && !query.status) return { data: { items: [first, second], nextCursor: null } };
    }
    if (url.pathname === '/api/v1/analytics') return { data: { ...analytics, weeklyBreakdown: [1, 2, 3] } };
    if (url.pathname === '/api/v1/opportunities/rounds/upcoming'
        && Date.parse(query.to) - Date.parse(query.from) === 14 * 86_400_000) return { data: [] };
    if (method === 'GET' && url.pathname.startsWith('/api/v1/interview-prep/')) return { data: { prep: null } };
    return { data: { auth, path: url.pathname, query, method, body } };
});
const server = createFutureTrackerMcpServer(new FutureTrackerClient({ baseUrl: `${api.url}/api/v1`, apiKey: key }));
const client = new Client({ name: 'protocol-test', version: '1.0.0' });

function textData(result: Awaited<ReturnType<Client['callTool']>>) {
    expect(result.content).toEqual([{ type: 'text', text: expect.any(String) }]);
    return JSON.parse((result.content as [{ text: string }])[0].text);
}

beforeAll(async () => {
    const [serverTransport, clientTransport] = InMemoryTransport.createLinkedPair();
    await server.connect(serverTransport);
    await client.connect(clientTransport);
});

afterAll(async () => {
    await client.close();
    await server.close();
    await api.close();
});

it('advertises every tool with an input schema, all resources, and all prompts', async () => {
    const result = await client.listTools();
    expect(result.tools.map(({ name }) => name).sort()).toEqual(tools.sort());
    expect(result.tools.every(({ inputSchema }) => inputSchema.type === 'object')).toBe(true);
    expect(result.tools.every(({ name, annotations }) => annotations?.openWorldHint === (name === 'run_ai_resume_check'))).toBe(true);
    const annotations = Object.fromEntries(result.tools.map(({ name, annotations }) => [name, annotations]));
    expect(annotations.get_workspace_snapshot).toEqual({ readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false });
    expect(annotations.create_opportunity).toEqual({ readOnlyHint: false, destructiveHint: false, openWorldHint: false });
    expect(annotations.mark_notification_read).toEqual({ readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false });
    expect(annotations.upsert_interview_prep).toEqual({ ...annotations.mark_notification_read, idempotentHint: true });
    for (const { name, inputSchema } of result.tools.filter(({ name }) => name.startsWith('delete_') || ['revoke_share_link', 'unassign_document'].includes(name))) {
        expect(annotations[name]).toEqual({ readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: false });
        expect(inputSchema.properties?.confirm).toMatchObject({ type: 'boolean' });
    }
    expect((await client.listResources()).resources.map(({ uri }) => uri).sort()).toEqual([
        'futuretracker://analytics', 'futuretracker://me', 'futuretracker://opportunities', 'futuretracker://upcoming-rounds',
    ]);
    expect((await client.listPrompts()).prompts.map(({ name }) => name).sort()).toEqual([
        'prepare_for_interview', 'track_job_application', 'weekly_career_review',
    ]);
});

it('executes tools over the protocol and returns JSON, including an empty response', async () => {
    const list = await client.callTool({ name: 'list_opportunities', arguments: { limit: 5, status: 'applied' } });
    expect(textData(list)).toEqual({
        path: '/api/v1/opportunities', method: 'GET', query: { limit: '5', status: 'applied' }, auth: `Bearer ${key}`,
    });
    expect(textData(await client.callTool({ name: 'create_opportunity', arguments: { title: 'Engineer', link: 'https://example.com/job' } })))
        .toMatchObject({ path: '/api/v1/opportunities', method: 'POST', body: { title: 'Engineer', link: 'https://example.com/job' } });
    expect(textData(await client.callTool({ name: 'update_opportunity', arguments: { id, changes: { link: '', notes: null } } })))
        .toMatchObject({ path: `/api/v1/opportunities/${id}`, method: 'PATCH', body: { link: '', notes: null } });
    expect(textData(await client.callTool({ name: 'create_round', arguments: { opportunityId: id, round_type: 'technical', scheduled_time: '13:05' } })))
        .toMatchObject({ path: `/api/v1/opportunities/${id}/rounds`, body: { round_type: 'technical', scheduled_time: '13:05' } });
    expect(textData(await client.callTool({ name: 'upsert_interview_prep', arguments: { opportunityId: id, company_research: 'Research' } })))
        .toMatchObject({ path: `/api/v1/interview-prep/${id}`, method: 'POST', body: { company_research: 'Research' } });
    expect(textData(await client.callTool({ name: 'delete_opportunity', arguments: { id, confirm: true } }))).toBeNull();
});

it('requires explicit confirmation to delete or revoke, without calling the API', async () => {
    upstream.mockClear();
    for (const name of ['delete_opportunity', 'revoke_share_link']) {
        for (const args of [{ id }, { id, confirm: false }]) {
            const result = await client.callTool({ name, arguments: args });
            expect(result.isError).toBe(true);
            expect(textData(result)).toMatchObject({ guardrail: 'confirmation_required', action: name, target: { id } });
        }
    }
    expect(upstream).not.toHaveBeenCalled();
    expect(textData(await client.callTool({ name: 'revoke_share_link', arguments: { id, confirm: true } }))).toBeNull();
    expect(upstream).toHaveBeenCalledWith(expect.objectContaining({ method: 'DELETE', path: `/api/v1/share-links/${id}` }));
});

it('requires confirmation before removing a document assignment', async () => {
    upstream.mockClear();
    const args = { id, opportunityId: second.id };
    for (const input of [args, { ...args, confirm: false }]) {
        const result = await client.callTool({ name: 'unassign_document', arguments: input });
        expect(result.isError).toBe(true);
        expect(textData(result)).toMatchObject({
            guardrail: 'confirmation_required', action: 'unassign_document', target: args,
        });
    }
    expect(upstream).not.toHaveBeenCalled();
    expect(textData(await client.callTool({ name: 'unassign_document', arguments: { ...args, confirm: true } }))).toBeNull();
    expect(upstream).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
        method: 'DELETE', path: `/api/v1/documents/${id}/unassign/${second.id}`,
    }));
});

it('allows reads in read-only mode and blocks all mutation paths before API access', async () => {
    vi.stubEnv('FUTURESTACK_READ_ONLY', 'true');
    try {
        upstream.mockClear();
        for (const [name, args] of [
            ['create_opportunity', { title: 'Engineer' }],
            ['track_application', { title: 'Engineer' }],
            ['delete_opportunity', { id, confirm: true }],
            ['mark_notification_read', { id }],
        ] as const) {
            const result = await client.callTool({ name, arguments: args });
            expect(result.isError).toBe(true);
            expect(textData(result)).toEqual({ guardrail: 'read_only_mode', message: 'Server is running in FUTURESTACK_READ_ONLY=true mode.' });
        }
        expect(upstream).not.toHaveBeenCalled();
        expect(textData(await client.callTool({ name: 'get_me' }))).toMatchObject({ method: 'GET', path: '/api/v1/me' });
    } finally {
        vi.unstubAllEnvs();
    }
});

it('summarizes the workspace with recent opportunities and a 14-day round window', async () => {
    upstream.mockClear();
    vi.setSystemTime(new Date('2026-12-12T23:30:00Z'));
    try {
        expect(textData(await client.callTool({ name: 'get_workspace_snapshot' }))).toEqual({
            me: { method: 'GET', path: '/api/v1/me', auth: `Bearer ${key}`, query: {} },
            analytics, upcomingRounds: [],
            recentOpportunities: [first, second].map(({ id, title, link }) => ({ id, title, link })),
        });
        expect(upstream).toHaveBeenCalledTimes(4);
        expect(upstream).toHaveBeenCalledWith(expect.objectContaining({
            path: '/api/v1/opportunities/rounds/upcoming', query: { from: '2026-12-12', to: '2026-12-26' },
        }));
    } finally {
        vi.useRealTimers();
    }
});

it('finds opportunities case-insensitively across pages, honoring filters and returning empty matches', async () => {
    upstream.mockClear();
    for (const [query, match] of [['CLOUD', first], ['PLATFORM', first], ['dEVEL', second], ['EXAMPLE.COM/SECOND', second]]) {
        const result = await client.callTool({ name: 'find_opportunities', arguments: { query, status: 'applied', category: 'internship' } });
        expect(textData(result)).toEqual({ items: [match] });
    }
    expect(upstream).toHaveBeenCalledWith(expect.objectContaining({
        query: { cursor: 'page-2', limit: '100', status: 'applied', category: 'internship' },
    }));
    expect(textData(await client.callTool({ name: 'find_opportunities', arguments: { query: 'missing' } }))).toEqual({ items: [] });
    const error = await client.callTool({ name: 'find_opportunities', arguments: { query: 'x', category: 'hackathon' } });
    expect(error.isError).toBe(true);
    expect(textData(error)).toMatchObject({ status: 503, response: { error: 'Unavailable' } });
});

it('tracks applications without duplicate writes and favors exact links over title matches', async () => {
    upstream.mockClear();
    expect(textData(await client.callTool({ name: 'track_application', arguments: { title: 'eNgInEeR' } })))
        .toEqual({ duplicateFound: true, existing: first });
    expect(textData(await client.callTool({ name: 'track_application', arguments: { title: 'Engineer', link: second.link, updateIfExists: false } })))
        .toEqual({ duplicateFound: true, existing: second });
    expect(upstream.mock.calls.every(([call]) => call.method === 'GET')).toBe(true);
    expect(textData(await client.callTool({ name: 'track_application', arguments: { title: 'Engineer', link: second.link, updateIfExists: true } })))
        .toMatchObject({ duplicateFound: true, updated: true, opportunity: {
            method: 'PATCH', path: `/api/v1/opportunities/${second.id}`, body: { title: 'Engineer', link: second.link },
        } });
    expect(textData(await client.callTool({ name: 'track_application', arguments: { title: 'New job' } })))
        .toMatchObject({ duplicateFound: false, created: true, opportunity: { method: 'POST', body: { title: 'New job' } } });
});

it('creates a distinct application when two companies share the same job title', async () => {
    upstream.mockClear();
    const body = { title: companyA.title, link: 'https://company-b.example/jobs/1' };
    const result = await client.callTool({ name: 'track_application', arguments: { ...body, updateIfExists: true } });
    expect(textData(result)).toMatchObject({ created: true, duplicateFound: false, opportunity: { method: 'POST', body } });
    expect(upstream.mock.calls.map(([call]) => call.method)).toEqual(['GET', 'GET', 'POST']);
});

it('requires a verified URL or explicit ID to update a title match', async () => {
    upstream.mockClear();
    const title = companyA.title;
    const args = { title, updateIfExists: true };
    expect(textData(await client.callTool({ name: 'track_application', arguments: args }))).toMatchObject({
        action: 'ambiguous_title_match', candidates: [companyA],
    });
    expect(upstream.mock.calls.every(([call]) => call.method === 'GET')).toBe(true);
    const link = 'https://COMPANY-A.example:443/jobs/1';
    for (const target of [{ link }, { opportunityId: companyA.id }]) {
        const result = await client.callTool({ name: 'track_application', arguments: { ...args, ...target } });
        expect(textData(result)).toMatchObject({ updated: true, opportunity: {
            method: 'PATCH', path: `/api/v1/opportunities/${companyA.id}`, body: { title, ...('link' in target ? { link } : {}) },
        } });
    }
});

it('returns backend error details and rejects invalid inputs', async () => {
    const failed = await client.callTool({ name: 'list_opportunities', arguments: { cursor: 'bad' } });
    expect(failed.isError).toBe(true);
    expect(textData(failed)).toMatchObject({ status: 400, response: apiError });
    const invalid = await client.callTool({ name: 'update_opportunity', arguments: { id, changes: {} } });
    expect(invalid.isError).toBe(true);
    const invalidDate = await client.callTool({ name: 'list_upcoming_rounds', arguments: { from: '2026-01-01', to: '2027-06-15' } });
    expect(invalidDate.isError).toBe(true);
});

it('requires both provider and model before updating AI settings', async () => {
    for (const args of [{}, { provider: 'ollama' }, { model: 'llama3' }]) {
        expect((await client.callTool({ name: 'update_ai_settings', arguments: args })).isError).toBe(true);
    }
    const settings = { provider: 'ollama', model: 'llama3' };
    const result = await client.callTool({ name: 'update_ai_settings', arguments: settings });
    expect(textData(result)).toMatchObject({ path: '/api/v1/ai-settings', method: 'PUT', body: settings });
});

it('reads the 30-day resource and renders a prompt', async () => {
    const resource = await client.readResource({ uri: 'futuretracker://upcoming-rounds' });
    const [content] = resource.contents;
    if (!content || !('text' in content)) throw new Error('Expected a text resource');
    const value = JSON.parse(content.text);
    expect(value.path).toBe('/api/v1/opportunities/rounds/upcoming');
    expect(Date.parse(value.query.to) - Date.parse(value.query.from)).toBe(30 * 86_400_000);
    const prompt = await client.getPrompt({ name: 'track_job_application', arguments: { title: 'Engineer' } });
    expect(prompt.messages[0].content).toMatchObject({ type: 'text', text: expect.stringContaining('Engineer') });
});

it('requires per-request credentials on stateless HTTP and isolates clients', async () => {
    vi.stubEnv('FUTURESTACK_API_KEY', key);
    const http = createHttpServer({ baseUrl: `${api.url}/api/v1` });
    const url = await listen(http);
    const clients: Client[] = [];
    try {
        expect(await fetch(`${url}/health`).then((res) => res.json())).toEqual({ status: 'ok' });
        expect((await fetch(`${url}/mcp`, { headers: { Origin: 'https://example.com' } })).status).toBe(403);
        expect((await fetch(`${url}/mcp`, { headers: { Authorization: 'Bearer invalid' } })).status).toBe(401);
        expect((await fetch(`${url}/mcp`)).status).toBe(401);
        expect((await fetch(`${url}/mcp`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })).status).toBe(401);

        const requests = [{ Authorization: `Bearer ${otherKey}` }, { 'X-API-Key': key }] as Record<string, string>[];
        const credentials = await Promise.all(requests.map(async (headers) => {
            const client = new Client({ name: 'http-test', version: '1.0.0' });
            clients.push(client);
            await client.connect(new StreamableHTTPClientTransport(new URL(`${url}/mcp`), { requestInit: { headers } }));
            return textData(await client.callTool({ name: 'get_me', arguments: {} })).auth;
        }));
        expect(credentials).toEqual([`Bearer ${otherKey}`, `Bearer ${key}`]);

        const modern = await fetch(`${url}/mcp`, {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${otherKey}`, 'Content-Type': 'application/json',
                Accept: 'application/json, text/event-stream', 'MCP-Protocol-Version': revision,
                'Mcp-Method': 'tools/call', 'Mcp-Name': 'get_me',
            },
            body: JSON.stringify(modernRequest('tools/call', { name: 'get_me', arguments: {} })),
        });
        const { result, error } = await modern.json();
        expect(modern.status, JSON.stringify(error)).toBe(200);
        expect(error).toBeUndefined();
        expect(textData(result)).toMatchObject({ auth: `Bearer ${otherKey}`, path: '/api/v1/me' });
    } finally {
        vi.unstubAllEnvs();
        await Promise.all(clients.map((client) => client.close()));
        await close(http);
    }
});

it('discovers and calls tools over 2026-07-28 stdio without a legacy handshake', async () => {
    const input = new PassThrough();
    const output = new PassThrough();
    const handle = serveStdio(() => createFutureTrackerMcpServer(new FutureTrackerClient({ baseUrl: `${api.url}/api/v1`, apiKey: key })), {
        transport: new StdioServerTransport(input, output),
    });
    const stdout = createInterface({ input: output });
    const lines = stdout[Symbol.asyncIterator]();
    try {
        input.write(JSON.stringify(modernRequest('server/discover')) + '\n');
        const discovery = JSON.parse((await lines.next()).value);
        expect(discovery.error).toBeUndefined();
        expect(discovery).toMatchObject({
            id: 1, result: { supportedVersions: expect.arrayContaining([revision]), capabilities: { tools: {} } },
        });
        input.write(JSON.stringify(modernRequest('tools/call', { name: 'get_me', arguments: {} }, 2)) + '\n');
        const response = JSON.parse((await lines.next()).value);
        expect(response.id).toBe(2);
        expect(textData(response.result)).toMatchObject({ auth: `Bearer ${key}`, path: '/api/v1/me' });
    } finally {
        stdout.close();
        await handle.close();
        input.destroy();
        output.destroy();
    }
});
