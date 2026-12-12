const { createChain } = require('../mocks/supabase');

const mockFrom = jest.fn();
jest.mock('../../src/lib/supabase', () => ({
    supabase: { from: (...args) => mockFrom(...args) },
}));

const { API_KEY_PREFIX, isApiKeyToken, hashApiKey, generateApiKey, resolveApiKeyUser } = require('../../src/lib/apiKeys');

const { rawKey, keyHash } = generateApiKey();
const key = { id: 'key-id', user_id: 'user-id', expires_at: null, scopes: ['all'] };
const user = { clerk_id: 'clerk-id', email: 'user@example.com' };

beforeEach(() => mockFrom.mockReset());

it('generates distinct 32-byte keys with a display prefix and SHA-256 digest', () => {
    const generated = generateApiKey();
    expect(API_KEY_PREFIX).toBe('ft_live_');
    expect(generated.rawKey).toMatch(/^ft_live_[A-Za-z0-9_-]{43}$/);
    expect(Buffer.from(generated.rawKey.slice(API_KEY_PREFIX.length), 'base64url')).toHaveLength(32);
    expect(generated.rawKey).not.toBe(rawKey);
    expect(generated.keyPrefix).toBe(generated.rawKey.slice(0, 16));
    expect(generated.keyHash).toBe(hashApiKey(generated.rawKey));
    expect(hashApiKey('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
    expect(isApiKeyToken(generated.rawKey)).toBe(true);
});

it.each([undefined, 'clerk-jwt'])('skips lookup for a non-key credential (%s)', async (token) => {
    expect(isApiKeyToken(token)).toBe(false);
    await expect(resolveApiKeyUser(token)).resolves.toBeNull();
    expect(mockFrom).not.toHaveBeenCalled();
});

it.each(['ft_live_', 'ft_live_short', rawKey + 'a', rawKey.slice(0, -1) + '!'])(
    'rejects malformed prefixed credentials before lookup (%s)',
    async (token) => {
        expect(isApiKeyToken(token)).toBe(true);
        await expect(resolveApiKeyUser(token)).resolves.toBeNull();
        expect(mockFrom).not.toHaveBeenCalled();
    },
);

it('resolves the owning user and starts a best-effort usage update', async () => {
    const lookup = createChain({ data: key, error: null });
    const owner = createChain({ data: user, error: null });
    const usage = createChain();
    usage.then = jest.fn((_resolve, reject) => reject(new Error('usage update failed')));
    mockFrom.mockReturnValueOnce(lookup).mockReturnValueOnce(owner).mockReturnValueOnce(usage);

    await expect(resolveApiKeyUser(rawKey)).resolves.toEqual({
        internalUserId: key.user_id,
        userId: user.clerk_id,
        email: user.email,
        apiKeyId: key.id,
        scopes: ['all'],
    });
    expect(mockFrom.mock.calls).toEqual([['user_api_keys'], ['users'], ['user_api_keys']]);
    expect(lookup.eq).toHaveBeenCalledWith('key_hash', keyHash);
    expect(lookup.is).toHaveBeenCalledWith('revoked_at', null);
    expect(owner.eq).toHaveBeenCalledWith('id', key.user_id);
    expect(usage.update).toHaveBeenCalledWith({ last_used_at: expect.any(String) });
    expect(usage.eq).toHaveBeenCalledWith('id', key.id);
    expect(usage.then).toHaveBeenCalledTimes(1);
});

it.each([null, { ...key, expires_at: '2000-01-01T00:00:00Z' }])('rejects a missing or expired key', async (data) => {
    mockFrom.mockReturnValueOnce(createChain({ data, error: null }));
    await expect(resolveApiKeyUser(rawKey)).resolves.toBeNull();
    expect(mockFrom).toHaveBeenCalledTimes(1);
});

it('rejects a key whose owner is missing', async () => {
    mockFrom.mockReturnValueOnce(createChain({ data: key, error: null })).mockReturnValueOnce(createChain());
    await expect(resolveApiKeyUser(rawKey)).resolves.toBeNull();
    expect(mockFrom).toHaveBeenCalledTimes(2);
});

it('distinguishes a failed lookup from an invalid credential', async () => {
    const error = new Error('database unavailable');
    mockFrom.mockReturnValueOnce(createChain({ data: null, error }));
    await expect(resolveApiKeyUser(rawKey)).rejects.toBe(error);
});
