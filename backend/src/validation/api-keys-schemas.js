const Joi = require('joi');

const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_EXPIRY = Date.parse('9999-12-31T23:59:59.999Z');

const createApiKeySchema = Joi.object({
    name: Joi.string().trim().min(1).max(100).required(),
    expiresInDays: Joi.number().integer().positive().custom((days, helpers) =>
        Date.now() + days * DAY_MS <= MAX_EXPIRY
            ? days
            : helpers.message({ custom: 'Expiry date is out of range' })
    ),
}).required();

const apiKeyIdParamsSchema = Joi.object({
    id: Joi.string().uuid().required(),
});

module.exports = { DAY_MS, createApiKeySchema, apiKeyIdParamsSchema };
