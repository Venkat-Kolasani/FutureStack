const { buildContentSecurityPolicy, buildSecurityHeaders, clerkFrontendApiOrigin, defaultApiUrl } = require('./securityHeaders');
const { getDefaultApiUrl } = require('../config/apiUrl');

const clerkKey = `pk_live_${Buffer.from('clerk.futuretracker.online$').toString('base64')}`;
const productionEnv = {
  NODE_ENV: 'production',
  NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: clerkKey,
  NEXT_PUBLIC_API_URL: 'https://api.example.com/api/v1',
  NEXT_PUBLIC_SUPABASE_URL: 'https://abc.supabase.co',
  NEXT_PUBLIC_POSTHOG_HOST: 'https://us.i.posthog.com',
};

const directive = (csp, name) => csp.split('; ').find((part) => part.startsWith(`${name} `));

describe('security headers', () => {
  it('reads the Clerk frontend API host from the publishable key', () => {
    expect(clerkFrontendApiOrigin(clerkKey)).toBe('https://clerk.futuretracker.online');
    expect(clerkFrontendApiOrigin('pk_test_ci_placeholder')).toBeNull();
    expect(clerkFrontendApiOrigin(undefined)).toBeNull();
  });

  it('allows only the configured services in production', () => {
    const csp = buildContentSecurityPolicy(productionEnv);

    expect(directive(csp, 'script-src')).toBe(
      "script-src 'self' 'unsafe-inline' https://clerk.futuretracker.online https://us-assets.i.posthog.com https://challenges.cloudflare.com https://va.vercel-scripts.com"
    );
    expect(directive(csp, 'connect-src')).toBe(
      "connect-src 'self' https://api.example.com https://abc.supabase.co wss://abc.supabase.co https://us.i.posthog.com https://us-assets.i.posthog.com https://clerk.futuretracker.online https://challenges.cloudflare.com"
    );
    expect(directive(csp, 'frame-ancestors')).toBe("frame-ancestors 'none'");
    expect(directive(csp, 'object-src')).toBe("object-src 'none'");
    expect(csp).not.toContain('unsafe-eval');
  });

  it('allows eval and websockets only in development', () => {
    const csp = buildContentSecurityPolicy({ ...productionEnv, NODE_ENV: 'development' });

    expect(directive(csp, 'script-src')).toContain("'unsafe-eval'");
    expect(directive(csp, 'connect-src')).toContain('ws:');
  });

  it('builds a policy without optional services configured', () => {
    const csp = buildContentSecurityPolicy({ NODE_ENV: 'production' });

    expect(directive(csp, 'connect-src')).toBe(
      "connect-src 'self' https://futurestack-aeyn.onrender.com https://us.i.posthog.com https://us-assets.i.posthog.com https://challenges.cloudflare.com"
    );
    expect(directive(csp, 'frame-src')).toBe('frame-src https://challenges.cloudflare.com');
  });

  it('allows the same default API the browser client falls back to', () => {
    for (const nodeEnv of ['production', 'development', 'test']) {
      expect(defaultApiUrl(nodeEnv)).toBe(getDefaultApiUrl(nodeEnv));
    }
    expect(directive(buildContentSecurityPolicy({ NODE_ENV: 'development' }), 'connect-src')).toContain('http://localhost:3001');
  });

  it('blocks framing and MIME sniffing', () => {
    const headers = Object.fromEntries(buildSecurityHeaders(productionEnv).map(({ key, value }) => [key, value]));

    expect(headers['X-Frame-Options']).toBe('DENY');
    expect(headers['X-Content-Type-Options']).toBe('nosniff');
    expect(headers['Referrer-Policy']).toBe('strict-origin-when-cross-origin');
    expect(headers['Permissions-Policy']).toContain('camera=()');
  });
});
