const express = require('express');
const { supabase } = require('../lib/supabase');
const { generateApiKey } = require('../lib/apiKeys');
const { validate } = require('../middleware/validate');
const { DAY_MS, createApiKeySchema, apiKeyIdParamsSchema } = require('../validation/api-keys-schemas');

const router = express.Router();
const KEY_FIELDS = 'id, name, key_prefix, scopes, last_used_at, expires_at, revoked_at, created_at';

function requireClerkSession(req, res, next) {
    if (req.auth?.authMethod === 'api_key') {
        return res.status(403).json({ error: 'Forbidden', message: 'A Clerk session is required to manage API keys.' });
    }
    res.set('Cache-Control', 'no-store');
    return next();
}

router.get('/', async (req, res) => {
    try {
        const { data, error } = await supabase
            .from('user_api_keys')
            .select(KEY_FIELDS)
            .eq('user_id', req.auth.internalUserId)
            .order('created_at', { ascending: false });

        if (error) throw error;
        return res.json(data || []);
    } catch (error) {
        console.error('API key listing failed:', error.code || 'UNKNOWN');
        return res.status(500).json({ error: 'Failed to list API keys' });
    }
});

router.post('/', validate(createApiKeySchema), async (req, res) => {
    try {
        const { name, expiresInDays } = req.body;
        const { rawKey, keyPrefix, keyHash } = generateApiKey();
        const { data, error } = await supabase
            .from('user_api_keys')
            .insert({
                user_id: req.auth.internalUserId,
                name,
                key_prefix: keyPrefix,
                key_hash: keyHash,
                expires_at: expiresInDays ? new Date(Date.now() + expiresInDays * DAY_MS).toISOString() : null,
            })
            .select(KEY_FIELDS)
            .single();

        if (error) throw error;
        return res.status(201).json({ ...data, apiKey: rawKey });
    } catch (error) {
        console.error('API key creation failed:', error.code || 'UNKNOWN');
        return res.status(500).json({ error: 'Failed to create API key' });
    }
});

router.delete('/:id', validate(apiKeyIdParamsSchema, 'params'), async (req, res) => {
    try {
        const { error } = await supabase
            .from('user_api_keys')
            .update({ revoked_at: new Date().toISOString() })
            .eq('user_id', req.auth.internalUserId)
            .eq('id', req.params.id)
            .is('revoked_at', null)
            .select('id')
            .single();

        if (error?.code === 'PGRST116') return res.status(404).json({ error: 'API key not found' });
        if (error) throw error;
        return res.status(204).end();
    } catch (error) {
        console.error('API key revocation failed:', error.code || 'UNKNOWN');
        return res.status(500).json({ error: 'Failed to revoke API key' });
    }
});

module.exports = { apiKeysRoutes: router, requireClerkSession };
