const { createHash, randomBytes } = require('crypto');
const { supabase } = require('./supabase');

const API_KEY_PREFIX = 'ft_live_';

function isApiKeyToken(token) {
    return typeof token === 'string' && token.startsWith(API_KEY_PREFIX);
}

function hashApiKey(rawKey) {
    return createHash('sha256').update(rawKey).digest('hex');
}

function generateApiKey() {
    const rawKey = API_KEY_PREFIX + randomBytes(32).toString('base64url');
    return { rawKey, keyPrefix: rawKey.slice(0, 16), keyHash: hashApiKey(rawKey) };
}

async function resolveApiKeyUser(rawKey) {
    if (!isApiKeyToken(rawKey) || !/^ft_live_[A-Za-z0-9_-]{43}$/.test(rawKey)) return null;

    const { data: key, error: keyError } = await supabase
        .from('user_api_keys')
        .select('id, user_id, scopes, expires_at')
        .eq('key_hash', hashApiKey(rawKey))
        .is('revoked_at', null)
        .maybeSingle();

    if (keyError) throw keyError;
    if (!key || (key.expires_at && Date.parse(key.expires_at) <= Date.now())) return null;

    const { data: user, error: userError } = await supabase
        .from('users')
        .select('clerk_id, email')
        .eq('id', key.user_id)
        .maybeSingle();

    if (userError) throw userError;
    if (!user) return null;

    void Promise.resolve(supabase
        .from('user_api_keys')
        .update({ last_used_at: new Date().toISOString() })
        .eq('id', key.id)
        .is('revoked_at', null))
        .catch(() => {});

    return {
        internalUserId: key.user_id,
        userId: user.clerk_id,
        email: user.email,
        apiKeyId: key.id,
        scopes: key.scopes,
    };
}

module.exports = { API_KEY_PREFIX, isApiKeyToken, hashApiKey, generateApiKey, resolveApiKeyUser };
