import { afterEach, expect, it, vi } from 'vitest';
import { FutureTrackerClient } from '../src/client.js';
import { mockApi } from './mock-api.js';

afterEach(() => vi.unstubAllEnvs());

it('sends auth and JSON headers, encodes query parameters, and omits undefined values', async () => {
    const api = await mockApi(({ url, method, auth, contentType, body }) => ({ data: {
        path: url.pathname, query: Object.fromEntries(url.searchParams), method, auth, contentType, body,
    } }));
    try {
        vi.stubEnv('FUTURESTACK_API_URL', `${api.url}/api/v1/`);
        vi.stubEnv('FUTURESTACK_API_KEY', 'example-key');
        const client = new FutureTrackerClient();
        await expect(client.request('/opportunities', { query: { cursor: 'a+/ b', limit: 5, status: undefined } })).resolves.toEqual({
            path: '/api/v1/opportunities', query: { cursor: 'a+/ b', limit: '5' }, method: 'GET',
            auth: 'Bearer example-key', contentType: 'application/json',
        });
        await expect(client.request('/opportunities', { method: 'POST', body: { title: 'Example' } }))
            .resolves.toMatchObject({ method: 'POST', body: { title: 'Example' } });
    } finally {
        await api.close();
    }
});

it('reports status and backend validation details, including non-JSON responses', async () => {
    const response = { error: 'Validation Error', details: [{ field: 'title', message: 'Required' }] };
    const api = await mockApi(({ url }) => url.pathname === '/validation' ? { status: 400, data: response } : { status: 502, text: 'Unavailable' });
    try {
        const client = new FutureTrackerClient({ baseUrl: api.url, apiKey: 'example-key' });
        await expect(client.request('/validation')).rejects.toMatchObject({
            status: 400, response, message: expect.stringContaining('Required'),
        });
        await expect(client.request('/proxy')).rejects.toThrow('HTTP 502: Unavailable');
    } finally {
        await api.close();
    }
});

it('handles a missing key and an empty successful response', async () => {
    vi.stubEnv('FUTURESTACK_API_KEY', undefined);
    await expect(new FutureTrackerClient().request('/me')).rejects.toThrow('Missing FutureTracker API key');
    const api = await mockApi(() => ({ status: 204 }));
    try {
        const client = new FutureTrackerClient({ baseUrl: api.url, apiKey: 'example-key' });
        await expect(client.request('/opportunities/id', { method: 'DELETE' })).resolves.toBeNull();
    } finally {
        await api.close();
    }
});
