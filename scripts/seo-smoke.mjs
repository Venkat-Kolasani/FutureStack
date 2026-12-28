#!/usr/bin/env node
/**
 * Fetch public Next.js routes and assert SEO markers on the raw HTML.
 * Does not execute JavaScript in a browser.
 */
import { spawn } from 'child_process';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = process.env.SEO_SMOKE_PORT || '4310';
const BASE = `http://127.0.0.1:${PORT}`;

function fail(message) {
  console.error(`FAIL: ${message}`);
  process.exitCode = 1;
}

function countMatches(html, pattern) {
  const matches = html.match(pattern);
  return matches ? matches.length : 0;
}

function attr(html, regex) {
  const match = html.match(regex);
  return match ? match[1] : null;
}

async function fetchUrl(urlPath, { redirect = 'manual' } = {}) {
  const response = await fetch(`${BASE}${urlPath}`, { redirect });
  const body = await response.text();
  return { status: response.status, headers: response.headers, body };
}

function assertPublicPage(name, html, { canonical, h1, copy }) {
  if (countMatches(html, /<h1[\s>]/gi) !== 1) {
    fail(`${name}: expected exactly one <h1>, found ${countMatches(html, /<h1[\s>]/gi)}`);
  }
  const title = attr(html, /<title>([^<]+)<\/title>/i);
  if (!title) fail(`${name}: missing <title>`);
  const description = attr(html, /<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i)
    || attr(html, /<meta[^>]+content=["']([^"']+)["'][^>]+name=["']description["']/i);
  if (!description) fail(`${name}: missing meta description`);
  const canonicalHref = attr(html, /<link[^>]+rel=["']canonical["'][^>]+href=["']([^"']+)["']/i)
    || attr(html, /<link[^>]+href=["']([^"']+)["'][^>]+rel=["']canonical["']/i);
  if (!canonicalHref || !canonicalHref.includes(canonical)) {
    fail(`${name}: expected canonical containing ${canonical}, got ${canonicalHref}`);
  }
  for (const property of ['og:title', 'og:description', 'og:image', 'og:url']) {
    const hasOg = html.includes(`property="${property}"`) || html.includes(`property='${property}'`);
    if (!hasOg) fail(`${name}: missing ${property}`);
  }
  const jsonBlocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
  if (jsonBlocks.length === 0) {
    fail(`${name}: missing JSON-LD`);
  }
  for (const [, raw] of jsonBlocks) {
    try {
      JSON.parse(raw);
    } catch (error) {
      fail(`${name}: invalid JSON-LD (${error.message})`);
    }
  }
  if (h1 && !html.includes(h1)) fail(`${name}: missing h1 text ${h1}`);
  if (copy && !html.includes(copy)) fail(`${name}: missing feature copy ${copy}`);
}

function landingStructuredData(html) {
  const jsonBlocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
  return jsonBlocks.map(([, raw]) => JSON.parse(raw));
}

function waitForServer() {
  return new Promise((resolve, reject) => {
    const started = Date.now();
    const tryOnce = () => {
      const req = http.get(`${BASE}/`, (res) => {
        res.resume();
        resolve();
      });
      req.on('error', () => {
        if (Date.now() - started > 60000) {
          reject(new Error('Timed out waiting for next start'));
          return;
        }
        setTimeout(tryOnce, 500);
      });
    };
    tryOnce();
  });
}

async function main() {
  console.log('Building Next.js app for SEO smoke…');
  await new Promise((resolve, reject) => {
    const child = spawn('npm', ['run', 'build'], {
      cwd: ROOT,
      stdio: 'inherit',
      env: {
        ...process.env,
        CI: process.env.CI || 'true',
        NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY:
          process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY || 'pk_test_ci_placeholder',
        CLERK_SECRET_KEY: process.env.CLERK_SECRET_KEY || 'sk_test_ci_placeholder',
        NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api/v1',
      },
    });
    child.on('exit', (code) => (code === 0 ? resolve() : reject(new Error(`build exited ${code}`))));
  });

  // Spawn Next directly so shutdown terminates the server, not just an npx wrapper.
  const server = spawn(process.execPath, [path.join(ROOT, 'node_modules/next/dist/bin/next'), 'start', '-p', PORT, '-H', '127.0.0.1'], {
    cwd: ROOT,
    stdio: 'inherit',
    env: {
      ...process.env,
      PORT,
      CI: process.env.CI || 'true',
      NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY:
        process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY || 'pk_test_ci_placeholder',
      CLERK_SECRET_KEY: process.env.CLERK_SECRET_KEY || 'sk_test_ci_placeholder',
      NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api/v1',
    },
  });

  const shutdown = () => {
    if (!server.killed) {
      server.kill('SIGTERM');
    }
  };
  process.on('exit', shutdown);

  try {
    await waitForServer();

    const landing = await fetchUrl('/');
    if (landing.status !== 200) fail(`landing status ${landing.status}`);
    if (!landing.headers.get('content-security-policy')?.includes("frame-ancestors 'none'")) {
      fail('landing should send a Content-Security-Policy with frame-ancestors');
    }
    if (landing.headers.get('x-frame-options') !== 'DENY') fail('landing should send X-Frame-Options: DENY');
    if (landing.headers.get('x-content-type-options') !== 'nosniff') fail('landing should send nosniff');
    assertPublicPage('landing', landing.body, {
      canonical: 'futuretracker.app',
      h1: 'Build Your Future',
      copy: 'Application Tracker',
    });
    if (!landing.body.includes('/llms.txt')) {
      fail('landing HTML should link /llms.txt for agents');
    }
    if (!landing.body.includes('replaces scattered spreadsheets')) {
      fail('landing HTML should include FAQ answers without JavaScript');
    }
    const landingLd = landingStructuredData(landing.body);
    const faqPage = landingLd.find((block) => block['@type'] === 'FAQPage');
    if (!faqPage || !Array.isArray(faqPage.mainEntity) || faqPage.mainEntity.length !== 5) {
      fail(`landing FAQ JSON-LD should have 5 questions, got ${faqPage?.mainEntity?.length ?? 0}`);
    }
    const website = landingLd.find((block) => block['@type'] === 'WebSite');
    if (!website?.disambiguatingDescription) {
      fail('landing JSON-LD should include a WebSite disambiguatingDescription');
    }
    const webApp = landingLd.find((block) => block['@type'] === 'WebApplication');
    if (webApp?.isAccessibleForFree !== true) {
      fail('landing WebApplication JSON-LD should set isAccessibleForFree');
    }

    const about = await fetchUrl('/about');
    const placements = await fetchUrl('/srm-ap-placements');
    if (placements.status !== 200) fail(`placement report should be public, got ${placements.status}`);
    assertPublicPage('placement report', placements.body, {
      canonical: '/srm-ap-placements', h1: 'Placement', copy: 'HCL Technologies',
    });
    const placementOgImage = attr(placements.body, /<meta[^>]+property="og:image"[^>]+content="([^"]+)"/i);
    if (placementOgImage !== 'https://futuretracker.app/srm-ap-placements/share-image') {
      fail(`placement report has incorrect social image: ${placementOgImage}`);
    }
    if (!placements.body.includes('not an official university report')) fail('placement report missing source context');
    if (!placements.body.includes('href="https://www.reddit.com/r/SRMUAP/s/E5J7ofHW9H"')) fail('placement report missing original Reddit source');
    if (!/02 \/ THE SELECTIONS<\/span><strong>481/.test(placements.body)) fail('placement total must exclude provisional HCL');
    if (!placements.body.includes('NOT FINAL · EXCLUDED FROM TOTALS')) fail('placement report missing provisional-count warning');
    const placementTypes = landingStructuredData(placements.body).flat().map((block) => block['@type']);
    for (const type of ['WebPage', 'Dataset', 'FAQPage', 'BreadcrumbList']) {
      if (!placementTypes.includes(type)) fail(`placement report missing ${type} JSON-LD`);
    }
    if (!placements.body.includes('id="amazon"')) fail('placement report missing per-company anchors');
    if (!placements.body.includes('type="text/markdown"')) fail('placement report missing Markdown alternate link');
    const placementMd = await fetchUrl('/srm-ap-placements/data.md');
    if (placementMd.status !== 200 || !(placementMd.headers.get('content-type') || '').includes('text/markdown')) fail(`placement Markdown status ${placementMd.status}`);
    if (!placementMd.body.includes('| Company |') || !placementMd.body.includes('https://futuretracker.app')) fail('placement Markdown missing company table or FutureTracker link');
    const placementCsv = await fetchUrl('/srm-ap-placements/data.csv');
    if (placementCsv.status !== 200 || !placementCsv.body.startsWith('company,')) fail('placement CSV missing header');
    const placementJson = JSON.parse((await fetchUrl('/srm-ap-placements/data.json')).body);
    if (placementJson.summary?.selections_including_mass_hiring !== 481) fail('placement JSON total must exclude provisional HCL');
    for (const [name, body] of Object.entries({ placementHtml: placements.body, placementMd: placementMd.body, placementCsv: placementCsv.body, placementJson: JSON.stringify(placementJson) })) {
      if (/AP\d{11}/i.test(body)) fail(`${name} must not contain registration numbers`);
      if (/\b(?:placement_private|reg_no|name_as_announced|student_offers)\b/i.test(body)) fail(`${name} must not expose private placement fields`);
    }
    if (!landing.body.includes('/srm-ap-placements')) fail('homepage missing placement report link');
    if (/<a\b[^>]*href="[^"]*github\.com/i.test(landing.body)) fail('homepage should not show GitHub links');
    const socialImage = await fetch(`${BASE}/srm-ap-placements/share-image`);
    if (socialImage.status !== 200 || !socialImage.headers.get('content-type')?.includes('image/png')) {
      fail(`placement social image should be a public PNG, got ${socialImage.status}`);
    }
    const imageBuffer = Buffer.from(await socialImage.arrayBuffer());
    if (imageBuffer.length < 24 || imageBuffer.readUInt32BE(16) !== 1200 || imageBuffer.readUInt32BE(20) !== 630) {
      fail('placement social image should have 1200×630 dimensions');
    }
    if (about.status !== 200) fail(`about status ${about.status}`);
    assertPublicPage('about', about.body, {
      canonical: '/about',
      h1: 'Built for the messy middle',
    });

    const privacy = await fetchUrl('/privacy');
    if (privacy.status !== 200) fail(`privacy status ${privacy.status}`);
    assertPublicPage('privacy', privacy.body, {
      canonical: '/privacy',
      h1: 'How FutureTracker handles your data',
    });

    const guide = await fetchUrl('/guides/internship-application-tracker');
    if (guide.status !== 200) fail(`guide status ${guide.status}`);
    assertPublicPage('guide', guide.body, {
      canonical: '/guides/internship-application-tracker',
      h1: 'Internship application tracker',
    });
    if (guide.body.includes('logo512.png')) {
      fail('guide JSON-LD should not reference missing /logo512.png');
    }
    if (!guide.body.includes('/og-image.png')) {
      fail('guide JSON-LD should use /og-image.png as the publisher logo');
    }

    const sitemap = await fetchUrl('/sitemap.xml');
    if (sitemap.status !== 200) fail(`sitemap status ${sitemap.status}`);
    if (!sitemap.body.includes('/srm-ap-placements')) fail('sitemap missing public placement report');
    const sitemapType = sitemap.headers.get('content-type') || '';
    if (!sitemapType.includes('xml') && !sitemap.body.includes('<urlset')) {
      fail(`sitemap content-type ${sitemapType}`);
    }

    const robots = await fetchUrl('/robots.txt');
    if (robots.status !== 200) fail(`robots status ${robots.status}`);
    const requiredCrawlers = [
      'GPTBot',
      'OAI-SearchBot',
      'Claude-SearchBot',
      'Applebot-Extended',
      'Amazonbot',
      'CCBot',
      'meta-externalagent',
    ];
    for (const crawler of requiredCrawlers) {
      if (!robots.body.includes(crawler)) {
        fail(`robots.txt missing crawler ${crawler}`);
      }
    }
    if (!robots.body.includes('sitemap.xml')) {
      fail('robots.txt missing sitemap');
    }
    if (!robots.body.includes('Disallow: /dashboard') || !robots.body.includes('Disallow: /progress')) {
      fail('robots.txt should disallow authenticated workspace paths');
    }
    if (!robots.body.includes('Disallow: /share')) {
      fail('robots.txt should disallow share token URLs');
    }

    const llms = await fetchUrl('/llms.txt');
    if (llms.status !== 200) fail(`llms.txt status ${llms.status}`);
    if (/\.html(\/|"|'|\s|$)/.test(llms.body) || llms.body.includes('.html')) {
      fail('llms.txt should use clean URLs, not .html paths');
    }
    if (!llms.body.includes('https://futuretracker.app/about')) {
      fail('llms.txt should cite /about without .html');
    }
    if (!llms.body.includes('https://futuretracker.app/srm-ap-placements/data.md')) {
      fail('llms.txt should point agents to the placement data');
    }

    const llmsFull = await fetchUrl('/llms-full.txt');
    if (llmsFull.status !== 200) fail(`llms-full.txt status ${llmsFull.status}`);
    if (llmsFull.body.includes('.html')) {
      fail('llms-full.txt should use clean URLs, not .html paths');
    }
    if (!llmsFull.body.includes('Next.js') || !llmsFull.body.includes('src/services/api.ts')) {
      fail('llms-full.txt should describe Next.js App Router and src/services/api.ts');
    }

    const dashboard = await fetchUrl('/dashboard', { redirect: 'manual' });
    const dashboardBody = dashboard.body || '';
    const dashboardNoindex =
      /noindex/i.test(dashboardBody) || dashboard.status === 307 || dashboard.status === 302;
    if (!dashboardNoindex) {
      fail(`dashboard should be noindex or auth-redirected, got ${dashboard.status}`);
    }

    for (const [name, page] of Object.entries({ landing, about, privacy, placements, llms, llmsFull })) {
      if (/kolasani|github\.com/i.test(page.body)) fail(`${name} should not reveal the owner or source repository`);
    }

    const legacy = await fetchUrl('/about.html', { redirect: 'manual' });
    if (legacy.status !== 308 && legacy.status !== 307 && legacy.status !== 301) {
      fail(`about.html should redirect, got ${legacy.status}`);
    }
    const location = legacy.headers.get('location') || '';
    if (!location.endsWith('/about')) {
      fail(`about.html redirect location ${location}`);
    }
  } finally {
    shutdown();
  }

  if (process.exitCode) {
    console.error('SEO smoke failed.');
    process.exit(process.exitCode);
  }
  console.log('SEO smoke passed.');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
