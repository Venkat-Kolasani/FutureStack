import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { FutureTrackerClient } from '../src/client.js';
import { createHttpServer } from '../src/http.js';
import { createFutureTrackerMcpServer } from '../src/server.js';
import { close, listen, mockApi } from './mock-api.js';

const key = `ft_live_${'a'.repeat(43)}`;
const otherKey = `ft_live_${'b'.repeat(43)}`;
const id = '00000000-0000-4000-8000-000000000001';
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
`.trim().split(/\s+/);

const apiError = { error: 'Validation Error', details: [{ field: 'cursor', message: 'Invalid cursor' }] };
const api = await mockApi(({ auth, url, method, body }) => {
    const query = Object.fromEntries(url.searchParams);
    if (query.cursor === 'bad') return { status: 400, data: apiError };
    if (method === 'DELETE') return { status: 204 };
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
    expect(textData(await client.callTool({ name: 'delete_opportunity', arguments: { id } }))).toBeNull();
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

it('serves stateless HTTP requests with isolated credentials and an optional fallback', async () => {
    const http = createHttpServer({ baseUrl: `${api.url}/api/v1`, apiKey: key });
    const url = await listen(http);
    const clients: Client[] = [];
    try {
        expect(await fetch(`${url}/health`).then((res) => res.json())).toEqual({ status: 'ok' });
        expect((await fetch(`${url}/mcp`, { headers: { Origin: 'https://example.com' } })).status).toBe(403);
        expect((await fetch(`${url}/mcp`, { headers: { Authorization: 'Bearer invalid' } })).status).toBe(401);

        const requests = [{ Authorization: `Bearer ${otherKey}` }, { 'X-API-Key': otherKey }, {}] as Record<string, string>[];
        const credentials = await Promise.all(requests.map(async (headers) => {
            const client = new Client({ name: 'http-test', version: '1.0.0' });
            clients.push(client);
            await client.connect(new StreamableHTTPClientTransport(new URL(`${url}/mcp`), { requestInit: { headers } }));
            return textData(await client.callTool({ name: 'get_me', arguments: {} })).auth;
        }));
        expect(credentials).toEqual([`Bearer ${otherKey}`, `Bearer ${otherKey}`, `Bearer ${key}`]);
    } finally {
        await Promise.all(clients.map((client) => client.close()));
        await close(http);
    }
});
