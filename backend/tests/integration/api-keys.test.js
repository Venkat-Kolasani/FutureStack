const { generateKeyPairSync } = require('crypto');
const jwt = require('jsonwebtoken');
const request = require('supertest');
const { createChain } = require('../mocks/supabase');
const { TEST_AUTH } = require('../mocks/auth');

const mockFrom = jest.fn();
jest.mock('../../src/lib/supabase', () => ({
    supabase: { from: (...args) => mockFrom(...args) },
}));

const { generateApiKey, hashApiKey } = require('../../src/lib/apiKeys');

const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const previousPublicKey = process.env.CLERK_JWT_PUBLIC_KEY;
process.env.CLERK_JWT_PUBLIC_KEY = publicKey.export({ type: 'spki', format: 'pem' });
const app = require('../../src/app');
if (previousPublicKey === undefined) delete process.env.CLERK_JWT_PUBLIC_KEY;
else process.env.CLERK_JWT_PUBLIC_KEY = previousPublicKey;

const clerkToken = jwt.sign({ sub: TEST_AUTH.userId, email: TEST_AUTH.email }, privateKey, {
    algorithm: 'RS256',
    expiresIn: '1h',
});

const mePath = '/api/v1/me';
const keysPath = '/api/v1/api-keys';
const keyId = '00000000-0000-4000-8000-000000000002';
const record = { id: keyId, name: 'MCP', key_prefix: 'ft_live_12345678', scopes: ['all'] };
const { rawKey } = generateApiKey();
const lookupKey = { id: keyId, user_id: TEST_AUTH.internalUserId, scopes: ['all'] };
const owner = { id: TEST_AUTH.internalUserId, clerk_id: TEST_AUTH.userId, email: TEST_AUTH.email };

function usePat(key = lookupKey) {
    const lookup = createChain({ data: key, error: null });
    mockFrom.mockReturnValueOnce(lookup)
        .mockReturnValueOnce(createChain({ data: owner, error: null }))
        .mockReturnValueOnce(createChain());
    return lookup;
}

beforeAll(async () => {
    mockFrom.mockReturnValueOnce(createChain({ data: owner, error: null }));
    const res = await request(app).get(mePath).set('Authorization', `Bearer ${clerkToken}`);
    expect(res.status).toBe(200);
});

beforeEach(() => mockFrom.mockReset());

it.each([['Authorization', `Bearer ${rawKey}`], ['X-API-Key', rawKey]])('authenticates with %s', async (header, token) => {
    const lookup = usePat();
    const res = await request(app).get(mePath).set(header, token);
    expect(res.status).toBe(200);
    expect(res.body).toEqual(TEST_AUTH);
    expect(lookup.eq).toHaveBeenCalledWith('key_hash', hashApiKey(rawKey));
    expect(lookup.is).toHaveBeenCalledWith('revoked_at', null);
});

it.each([null, { ...lookupKey, expires_at: '2000-01-01T00:00:00Z' }])('rejects a missing or expired PAT', async (key) => {
    usePat(key);
    const res = await request(app).get(mePath).set('X-API-Key', rawKey);
    expect(res.status).toBe(401);
    expect(mockFrom).toHaveBeenCalledTimes(1);
});

it('limits PAT attempts per IP across credential headers and API versions before database lookup', async () => {
    const ip = '192.0.2.10';
    for (let attempt = 0; attempt < 60; attempt++) {
        mockFrom.mockReturnValueOnce(createChain({ data: null, error: null }));
        const res = attempt % 2
            ? await request(app).get(mePath).set('X-API-Key', rawKey).set('X-Forwarded-For', ip)
            : await request(app).get('/api/me').set('Authorization', `Bearer ${rawKey}`).set('X-Forwarded-For', ip);
        expect(res.status).toBe(401);
    }
    expect(mockFrom).toHaveBeenCalledTimes(60);
    const blocked = await request(app).get(mePath).set('X-API-Key', rawKey).set('X-Forwarded-For', ip);
    expect(blocked.status).toBe(429);
    expect(blocked.body.code).toBe('PAT_AUTH_RATE_LIMIT');
    expect(Number(blocked.headers['retry-after'])).toBeGreaterThan(0);
    expect(mockFrom).toHaveBeenCalledTimes(60);

    usePat();
    const otherIp = await request(app).get(mePath).set('X-API-Key', rawKey).set('X-Forwarded-For', '192.0.2.11');
    expect(otherIp.status).toBe(200);
    const clerk = await request(app).get(mePath).set('Authorization', `Bearer ${clerkToken}`).set('X-Forwarded-For', ip);
    expect(clerk.status).toBe(200);
});

it('lets a Clerk job admin list dead jobs but denies a PAT belonging to the same admin', async () => {
    const previous = process.env.JOB_ADMIN_USER_IDS;
    process.env.JOB_ADMIN_USER_IDS = TEST_AUTH.internalUserId;
    try {
        usePat();
        const path = '/api/v1/admin/jobs/dead';
        const pat = await request(app).get(path).set('X-API-Key', rawKey);
        expect(pat.status).toBe(403);
        expect(mockFrom).not.toHaveBeenCalledWith('notification_jobs');
        mockFrom.mockReturnValueOnce(createChain({ data: [], error: null }));
        const clerk = await request(app).get(path).set('Authorization', `Bearer ${clerkToken}`);
        expect(clerk.status).toBe(200);
        expect(clerk.body).toEqual({ jobs: [] });
    } finally {
        if (previous === undefined) delete process.env.JOB_ADMIN_USER_IDS;
        else process.env.JOB_ADMIN_USER_IDS = previous;
    }
});

it('allows X-API-Key in CORS preflight', async () => {
    const res = await request(app).options(mePath)
        .set('Origin', 'chrome-extension://ocadhiiiainnijhhimhmpagfdmfcnfmj')
        .set('Access-Control-Request-Method', 'GET')
        .set('Access-Control-Request-Headers', 'X-API-Key');
    expect(res.status).toBe(204);
    expect(res.headers['access-control-allow-headers']).toContain('X-API-Key');
});

it('rejects unauthenticated key management', async () => {
    const res = await request(app).get(keysPath);
    expect(res.status).toBe(401);
    expect(mockFrom).not.toHaveBeenCalled();
});

it.each([['get', keysPath], ['post', keysPath], ['delete', `${keysPath}/${keyId}`]])(
    'rejects key management by PAT: %s %s',
    async (method, path) => {
        usePat();
        const res = await request(app)[method](path).set('Authorization', `Bearer ${rawKey}`);
        expect(res.status).toBe(403);
        expect(res.headers.ratelimit).toBeUndefined();
        expect(res.headers['ratelimit-limit']).toBeUndefined();
        expect(mockFrom).toHaveBeenCalledTimes(3);
    }
);

it('lists only metadata for the signed-in owner', async () => {
    const result = createChain({ data: [record], error: null });
    mockFrom.mockReturnValueOnce(result);
    const res = await request(app).get(keysPath).set('Authorization', `Bearer ${clerkToken}`);
    expect(res.status).toBe(200);
    expect(res.body).toEqual([record]);
    expect(result.select.mock.calls[0][0]).not.toMatch(/key_hash|\*/);
    expect(result.eq).toHaveBeenCalledWith('user_id', TEST_AUTH.internalUserId);
    expect(result.order).toHaveBeenCalledWith('created_at', { ascending: false });
});

it('returns an empty list when the owner has no keys', async () => {
    mockFrom.mockReturnValueOnce(createChain({ data: [], error: null }));
    const res = await request(app).get(keysPath).set('Authorization', `Bearer ${clerkToken}`);
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
});

it.each([{}, { expiresInDays: 7 }])('creates a key and only persists its digest (%j)', async (body) => {
    const result = createChain({ data: record, error: null });
    mockFrom.mockReturnValueOnce(result);
    const startedAt = Date.now();
    const res = await request(app).post(keysPath).set('Authorization', `Bearer ${clerkToken}`)
        .send({ name: ' MCP ', user_id: keyId, scopes: ['other'], ...body });
    expect(res.status).toBe(201);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.body).toEqual({ ...record, apiKey: expect.stringMatching(/^ft_live_/) });
    const [insert] = result.insert.mock.calls[0];
    expect(insert).toEqual({
        user_id: TEST_AUTH.internalUserId,
        name: record.name,
        key_hash: hashApiKey(res.body.apiKey),
        key_prefix: res.body.apiKey.slice(0, 16),
        expires_at: body.expiresInDays ? expect.any(String) : null,
    });
    if (body.expiresInDays) {
        const duration = body.expiresInDays * 86_400_000;
        expect(Date.parse(insert.expires_at)).toBeGreaterThanOrEqual(startedAt + duration);
        expect(Date.parse(insert.expires_at)).toBeLessThanOrEqual(Date.now() + duration);
    }
    expect(result.select.mock.calls[0][0]).not.toMatch(/key_hash|\*/);
});

it.each([{}, { name: '   ' }, { name: 'MCP', expiresInDays: 0 }, { name: 'MCP', expiresInDays: 1e10 }])(
    'validates creation before querying the database (%j)',
    async (body) => {
        const res = await request(app).post(keysPath).set('Authorization', `Bearer ${clerkToken}`).send(body);
        expect(res.status).toBe(400);
        expect(mockFrom).not.toHaveBeenCalled();
    }
);

it('revokes an active key belonging to the signed-in owner', async () => {
    const result = createChain({ data: { id: keyId }, error: null });
    mockFrom.mockReturnValueOnce(result);
    const res = await request(app).delete(`${keysPath}/${keyId}`).set('Authorization', `Bearer ${clerkToken}`);
    expect(res.status).toBe(204);
    expect(result.update).toHaveBeenCalledWith({ revoked_at: expect.any(String) });
    expect(result.eq).toHaveBeenCalledWith('user_id', TEST_AUTH.internalUserId);
    expect(result.eq).toHaveBeenCalledWith('id', keyId);
    expect(result.is).toHaveBeenCalledWith('revoked_at', null);
});

it('returns 404 when there is no matching active owned key to revoke', async () => {
    mockFrom.mockReturnValueOnce(createChain({ data: null, error: { code: 'PGRST116' } }));
    const res = await request(app).delete(`${keysPath}/${keyId}`).set('Authorization', `Bearer ${clerkToken}`);
    expect(res.status).toBe(404);
});

it('validates the revocation ID before querying the database', async () => {
    const res = await request(app).delete(`${keysPath}/invalid`).set('Authorization', `Bearer ${clerkToken}`);
    expect(res.status).toBe(400);
    expect(mockFrom).not.toHaveBeenCalled();
});

it('does not return database error details from a failed insert', async () => {
    mockFrom.mockReturnValueOnce(createChain({
        data: null,
        error: { code: 'XX000', message: 'database detail' },
    }));
    const res = await request(app).post(keysPath).set('Authorization', `Bearer ${clerkToken}`).send({ name: 'MCP' });
    expect(res.status).toBe(500);
    expect(res.body).toEqual({ error: 'Failed to create API key' });
});

it('allows Clerk revocation after a compromised PAT exhausts the shared write limit', async () => {
    for (let attempt = 0; attempt < 20; attempt++) {
        usePat();
        const res = await request(app).patch('/api/v1/opportunities/invalid')
            .set('X-API-Key', rawKey).send({ title: 'Example' });
        expect(res.status).toBe(400);
    }

    usePat();
    const limited = await request(app).patch('/api/v1/opportunities/invalid')
        .set('X-API-Key', rawKey).send({ title: 'Example' });
    expect(limited.status).toBe(429);

    usePat();
    const forbidden = await request(app).delete(`${keysPath}/${keyId}`).set('X-API-Key', rawKey);
    expect(forbidden.status).toBe(403);
    expect(forbidden.headers['ratelimit-limit']).toBeUndefined();

    const result = createChain({ data: { id: keyId }, error: null });
    mockFrom.mockReturnValueOnce(result);
    const revoked = await request(app).delete(`${keysPath}/${keyId}`).set('Authorization', `Bearer ${clerkToken}`);
    expect(revoked.status).toBe(204);
    expect(result.update).toHaveBeenCalledWith({ revoked_at: expect.any(String) });
});
