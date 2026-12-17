'use strict';

const TURNSTILE_ORIGIN = 'https://challenges.cloudflare.com';
const VERCEL_SCRIPTS_ORIGIN = 'https://va.vercel-scripts.com';

function toOrigin(value) {
  try {
    return value ? new URL(value).origin : null;
  } catch {
    return null;
  }
}

// Clerk publishable keys are "pk_<env>_" + base64("<frontend-api-host>$").
function clerkFrontendApiOrigin(publishableKey) {
  const encoded = (publishableKey || '').split('_')[2];
  if (!encoded) return null;
  const host = Buffer.from(encoded, 'base64').toString('utf8').replace(/\$$/, '');
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(host) ? `https://${host}` : null;
}

// PostHog's us.i.posthog.com API loads its scripts from us-assets.i.posthog.com.
function posthogAssetsOrigin(apiOrigin) {
  const match = apiOrigin && /^https:\/\/([a-z]+)\.i\.posthog\.com$/.exec(apiOrigin);
  return match ? `https://${match[1]}-assets.i.posthog.com` : null;
}

// Same fallback as getDefaultApiUrl in src/config/apiUrl.ts, which next.config.mjs cannot import.
function defaultApiUrl(nodeEnv) {
  return nodeEnv === 'production' ? 'https://futurestack-aeyn.onrender.com/api/v1' : 'http://localhost:3001/api/v1';
}

const sources = (...items) => [...new Set(items.filter(Boolean))].join(' ');

function buildContentSecurityPolicy(env = process.env) {
  const dev = env.NODE_ENV !== 'production';
  const clerk = clerkFrontendApiOrigin(env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY);
  const api = toOrigin(env.NEXT_PUBLIC_API_URL || defaultApiUrl(env.NODE_ENV));
  const supabase = toOrigin(env.NEXT_PUBLIC_SUPABASE_URL);
  const posthog = toOrigin(env.NEXT_PUBLIC_POSTHOG_HOST || 'https://us.i.posthog.com');
  const posthogAssets = posthogAssetsOrigin(posthog);

  const directives = {
    'default-src': "'self'",
    'script-src': sources("'self'", "'unsafe-inline'", dev && "'unsafe-eval'", clerk, posthogAssets, TURNSTILE_ORIGIN, VERCEL_SCRIPTS_ORIGIN),
    'style-src': "'self' 'unsafe-inline'",
    'img-src': "'self' data: blob: https:",
    'font-src': "'self' data:",
    'connect-src': sources(
      "'self'",
      api,
      supabase,
      supabase && supabase.replace(/^https:/, 'wss:'),
      posthog,
      posthogAssets,
      clerk,
      TURNSTILE_ORIGIN,
      dev && 'ws:'
    ),
    'frame-src': sources(clerk, TURNSTILE_ORIGIN),
    'worker-src': "'self' blob:",
    'media-src': "'self'",
    'object-src': "'none'",
    'base-uri': "'self'",
    'form-action': "'self'",
    'frame-ancestors': "'none'",
  };

  return Object.entries(directives)
    .map(([name, value]) => `${name} ${value}`)
    .join('; ');
}

function buildSecurityHeaders(env = process.env) {
  return [
    { key: 'Content-Security-Policy', value: buildContentSecurityPolicy(env) },
    { key: 'X-Frame-Options', value: 'DENY' },
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), browsing-topics=()' },
  ];
}

module.exports = { buildContentSecurityPolicy, buildSecurityHeaders, clerkFrontendApiOrigin, defaultApiUrl };
