import { afterEach, beforeEach, jest } from '@jest/globals';
import { listOpportunities, saveOpportunity, updateOpportunity } from '../src/lib/api.js';

const originalFetch = globalThis.fetch;
let fetchMock;

beforeEach(() => {
  fetchMock = jest.fn();
  globalThis.fetch = fetchMock;
});

afterEach(() => {
  globalThis.fetch = originalFetch;
});

function respond(body, status = 200) {
  fetchMock.mockResolvedValue(new Response(JSON.stringify(body), { status }));
}

test('creates an opportunity with date fields and notes, using the authenticated v1 endpoint', async () => {
  respond({ id: 'one' }, 201);
  const { signal } = new AbortController();
  expect(await saveOpportunity('token', {
    title: ' Engineer ', deadline: '2028-03-01', applied_on: '2028-02-29', notes: ' Remember this ',
  }, signal)).toEqual({ id: 'one' });
  const [[url, options]] = fetchMock.mock.calls;
  expect(new URL(url).pathname).toBe('/api/v1/opportunities');
  expect(options).toMatchObject({ method: 'POST', signal, headers: { Authorization: 'Bearer token' } });
  expect(JSON.parse(options.body)).toMatchObject({
    title: 'Engineer', status: 'applied', deadline: '2028-03-01', applied_on: '2028-02-29', notes: 'Remember this',
  });
});

test('omits untouched fields in a PATCH and keeps explicit clears', async () => {
  respond({ id: 'one', status: 'interviewed' });
  await updateOpportunity('token', 'one', { status: 'interviewed', notes: '', deadline: null });
  const [[url, options]] = fetchMock.mock.calls;
  expect(new URL(url).pathname).toBe('/api/v1/opportunities/one');
  expect(options.method).toBe('PATCH');
  expect(JSON.parse(options.body)).toEqual({ status: 'interviewed', notes: null, deadline: null });
});

test('lists empty results with pagination and optional filters', async () => {
  const empty = { items: [], nextCursor: null };
  respond(empty);
  await expect(listOpportunities('token', { status: 'applied', category: 'hackathon', cursor: 'cursor/v1' })).resolves.toEqual(empty);
  const [[url, options]] = fetchMock.mock.calls;
  expect(Object.fromEntries(new URL(url).searchParams)).toEqual({
    limit: '50', status: 'applied', category: 'hackathon', cursor: 'cursor/v1',
  });
  expect(options).toMatchObject({ method: 'GET', body: undefined });
});

test('rejects invalid create fields before issuing the request', async () => {
  await expect(saveOpportunity('token', { title: ' ' })).rejects.toThrow('Title is required');
  await expect(saveOpportunity('token', { title: 'Engineer', deadline: 'tomorrow' })).rejects.toThrow('valid deadline');
  expect(fetchMock).not.toHaveBeenCalled();
});

test('reports server validation details and non-JSON errors', async () => {
  respond({ details: [{ message: 'Status is invalid' }] }, 400);
  await expect(updateOpportunity('token', 'one', { status: 'invalid' })).rejects.toThrow('Status is invalid');
  fetchMock.mockResolvedValue(new Response('Bad gateway', { status: 502 }));
  await expect(listOpportunities('token')).rejects.toThrow('Load failed: 502');
});
