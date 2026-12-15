import { elementToText, htmlToText, normalizeText } from './htmlToText.js';
import { sanitizeDate, sanitizeLink } from './opportunityFields.js';

export { htmlToText, normalizeText };

const TITLE_SUFFIXES = [
  /\s*[|\-–—]\s*LinkedIn\s*$/i,
  /\s*[|\-–—]\s*Lever\s*$/i,
  /\s*[|\-–—]\s*Greenhouse\s*$/i,
  /\s*[|\-–—]\s*Job Application\s*$/i,
];

const TITLE_PREFIXES = [
  /^Job Application for\s+/i,
  /^Apply for\s+/i,
  /^Job:\s+/i,
];

const LINKEDIN_TITLE_SELECTORS = [
  '.job-details-jobs-unified-top-card__job-title h1',
  'h1.job-details-jobs-unified-top-card__job-title',
  '.job-details-jobs-unified-top-card__job-title',
  '.jobs-unified-top-card__job-title h1',
  '.jobs-unified-top-card__job-title',
  '.t-24.job-details-jobs-unified-top-card__job-title',
  'h1.topcard__title',
];

const LINKEDIN_COMPANY_SELECTORS = [
  '.job-details-jobs-unified-top-card__company-name a',
  '.job-details-jobs-unified-top-card__company-name',
  '.jobs-unified-top-card__company-name a',
  '.jobs-unified-top-card__company-name',
  'a.topcard__org-name-link',
];

const LINKEDIN_DESCRIPTION_SELECTORS = [
  '#job-details',
  '.jobs-description__content',
  '.jobs-box__html-content',
  '.jobs-description-content__text',
  '.jobs-description',
  'article.jobs-description__container',
  '.show-more-less-html__markup',
];

const GREENHOUSE_TITLE_SELECTORS = [
  'h1.app-title',
  '.app-title',
  'h1.section-header',
  '.job__title h1',
  '.job-header h1',
  '[data-testid="job-title"]',
];

const GREENHOUSE_COMPANY_SELECTORS = [
  '.company-name',
  '.logo-text',
  '.app-title + .company-name',
];

const GREENHOUSE_LOCATION_SELECTORS = [
  '.job__location',
  '.location',
];

const GREENHOUSE_DESCRIPTION_SELECTORS = [
  '#content',
  '#job_description',
  '.job__description',
  '.content',
  '[data-testid="job-description"]',
];

const LEVER_TITLE_SELECTORS = [
  '.posting-headline h2',
  '.posting-headline h1',
  'h2.posting-title',
  '.posting-page h2',
];

const LEVER_COMPANY_SELECTORS = [
  '.main-header-logo img[alt]',
  '.posting-headline .sort-by-team',
];

const LEVER_DESCRIPTION_SELECTORS = [
  '.section-wrapper.page-full-width',
  '.posting-page .section-wrapper',
  '.posting-page .content',
  '.content',
];

const SITE_DOM = {
  workday: {
    title: ['[data-automation-id="jobPostingHeader"]'],
    description: ['[data-automation-id="jobPostingDescription"]'],
    location: ['[data-automation-id="locations"] dd', '[data-automation-id="locations"]'],
    deadline: ['[data-automation-id="endDate"]'],
  },
  ashby: {
    title: ['.ashby-job-posting-heading'],
    description: ['.ashby-job-posting-description', '[class*="_description_"]'],
    location: ['.ashby-job-posting-location'],
  },
  indeed: {
    title: ['[data-testid="jobsearch-JobInfoHeader-title"]', '.jobsearch-JobInfoHeader-title'],
    description: ['#jobDescriptionText'],
    company: [
      '[data-testid="inlineHeader-companyName"]',
      '[data-testid="company-name"]',
      '.jobsearch-JobInfoHeader-subtitle > .jobsearch-InlineCompanyRating > div:first-child',
    ],
    location: [
      '[data-testid="inlineHeader-companyLocation"]',
      '[data-testid="job-location"]',
      '.jobsearch-JobInfoHeader-subtitle > .jobsearch-InlineCompanyRating + div',
    ],
  },
  wellfound: {
    title: ['[data-test="JobPageTitle"]', 'h1[data-test="StartupJobTitle"]'],
    description: ['[data-test="JobDescription"]', '[class*="JobDescription"]', '#job-description'],
    company: ['[data-test="StartupName"]'],
    location: ['[data-test="JobLocation"]'],
  },
  internshala: {
    title: ['.profile h1', '.profile'],
    description: ['.internship_details', '.internship_details_container .text-container'],
    company: ['.company_name', '.company-name'],
    location: ['#location_names'],
    deadline: ['.apply_by .item_body', '.apply_by'],
  },
  unstop: {
    title: ['.opportunity-title', '.opp-name'],
    description: ['#tab-detail .comp-detail', '#details', '.opp-description', '.opportunity-description'],
    company: ['.my_sect h2 a', '.organiser-name', '.organization-name'],
    location: ['.my_sect [apptranslate="location"] + span', '.venue'],
    deadline: ['.submission-deadline time', '.submission-deadline'],
  },
  devpost: {
    title: ['#challenge-title', 'h1.header-image img[alt]', 'h1.header-text'],
    description: ['#challenge-description', '#overview'],
    company: ['#challenge-host', '.challenge-host', '.host-label'],
    location: ['.challenge-location'],
    deadline: ['.submission-deadline', '.submission-period time:last-of-type', '#register-bar .deadline[data-iso-date]'],
  },
  devfolio: {
    title: ['[data-testid="hackathon-title"]'],
    description: ['#overview', '#about', '[data-testid="hackathon-description"]', '[class*="Overview__StyledDescriptionCard"]'],
    company: ['[data-testid="hackathon-organizer"]'],
    location: ['[data-testid="hackathon-location"]'],
    deadline: ['[data-testid="application-deadline"]'],
  },
};

const SITE_DOMAINS = {
  linkedin: ['linkedin.com'],
  greenhouse: ['greenhouse.io'],
  lever: ['lever.co'],
  workday: ['myworkdayjobs.com'],
  ashby: ['ashbyhq.com'],
  indeed: ['indeed.com'],
  wellfound: ['wellfound.com', 'angel.co'],
  internshala: ['internshala.com'],
  unstop: ['unstop.com'],
  devpost: ['devpost.com'],
  devfolio: ['devfolio.co'],
};

function asArray(value) {
  if (value == null) return [];
  return Array.isArray(value) ? value : [value];
}

function isJobPosting(node) {
  if (!node || typeof node !== 'object') return false;
  return asArray(node['@type']).some((type) => String(type).toLowerCase() === 'jobposting');
}

function organizationName(org) {
  if (!org) return '';
  if (typeof org === 'string') return normalizeText(org);
  return normalizeText(org.name || org.legalName || '');
}

function locationFromJobPosting(posting) {
  const locations = asArray(posting?.jobLocation);
  for (const loc of locations) {
    if (typeof loc === 'string' && loc.trim()) return normalizeText(loc);
    const address = loc?.address;
    if (typeof address === 'string' && address.trim()) return normalizeText(address);
    const locality = address?.addressLocality || loc?.addressLocality;
    const region = address?.addressRegion;
    const country = address?.addressCountry?.name || address?.addressCountry;
    const parts = [locality, region, country].map((part) => normalizeText(part)).filter(Boolean);
    if (parts.length) return parts.join(', ');
  }
  if (posting?.jobLocationType) return normalizeText(posting.jobLocationType);
  return '';
}

function parseJsonLdText(text) {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function collectJsonLdNodes(value, bucket) {
  if (!value) return;
  if (Array.isArray(value)) {
    value.forEach((item) => collectJsonLdNodes(item, bucket));
    return;
  }
  if (typeof value !== 'object') return;
  bucket.push(value);
  if (value['@graph']) collectJsonLdNodes(value['@graph'], bucket);
}

export function readJsonLdJobPosting(documentObject) {
  const scripts = documentObject?.querySelectorAll?.('script[type="application/ld+json"]');
  if (!scripts?.length) return null;

  const nodes = [];
  for (const script of scripts) {
    const parsed = parseJsonLdText(script.textContent);
    collectJsonLdNodes(parsed, nodes);
  }

  const posting = nodes.find(isJobPosting);
  if (!posting) return null;

  const doc = documentObject;
  return {
    title: normalizeText(posting.title || posting.name || ''),
    description: htmlToText(posting.description || '', doc),
    company: organizationName(posting.hiringOrganization),
    location: locationFromJobPosting(posting),
    deadline: normalizeDeadline(posting.validThrough),
    source: 'jsonld',
  };
}

export function cleanupTitle(title) {
  let next = normalizeText(title);
  TITLE_SUFFIXES.forEach((pattern) => {
    next = next.replace(pattern, '');
  });
  TITLE_PREFIXES.forEach((pattern) => {
    next = next.replace(pattern, '');
  });
  return normalizeText(next);
}

export function composeTitle(title, company) {
  const clean = cleanupTitle(title);
  const firm = normalizeText(company);
  if (!clean) return firm;
  if (!firm) return clean;
  if (clean.toLowerCase().includes(firm.toLowerCase())) return clean;
  const combined = `${clean} at ${firm}`;
  return combined.length <= 200 ? combined : clean;
}

export function detectSite(href) {
  try {
    const host = new URL(href).hostname;
    return Object.keys(SITE_DOMAINS).find((site) =>
      SITE_DOMAINS[site].some((domain) => host === domain || host.endsWith(`.${domain}`)),
    ) || 'generic';
  } catch {
    return 'generic';
  }
}

function readMeta(documentObject, name) {
  const element = documentObject?.querySelector?.(
    `meta[property="${name}"], meta[name="${name}"]`,
  );
  return element?.content ? normalizeText(element.content) : '';
}

function firstMatching(root, selectors) {
  if (!root?.querySelector) return null;
  for (const selector of selectors) {
    const element = root.querySelector(selector);
    if (element) return element;
  }
  return null;
}

function firstText(root, selectors) {
  const element = firstMatching(root, selectors);
  if (!element) return '';
  if (element.tagName === 'IMG') return normalizeText(element.getAttribute('alt'));
  if (element.tagName === 'TITLE') return cleanupTitle(element.textContent);
  return normalizeText(element.textContent);
}

function firstDescription(root, selectors) {
  const element = firstMatching(root, selectors);
  return element ? elementToText(element) : '';
}

function companyFromPath(href, index) {
  try {
    const parts = new URL(href).pathname.split('/').filter(Boolean);
    const slug = parts[index] || '';
    if (!slug || slug === 'jobs') return '';
    return slug.replace(/[-_]+/g, ' ').replace(/\b\w/g, (char) => char.toUpperCase());
  } catch {
    return '';
  }
}

function companyFromDocumentTitle(documentObject) {
  const cleaned = cleanupTitle(documentObject?.title || '');
  const match = cleaned.match(/\sat\s+(.+)$/i);
  return match ? normalizeText(match[1]) : '';
}

export function isWeakTitle(text) {
  const value = normalizeText(text);
  if (!value || value.length < 3) return true;
  return /^(linkedin|greenhouse|lever|indeed|jobs?|careers?|job application)$/i.test(value);
}

export function isWeakDescription(text) {
  const value = normalizeText(text);
  if (!value || value.length < 80) return true;
  if (/see who (you know|was hired)/i.test(value)) return true;
  if (/^apply (on|for)/i.test(value)) return true;
  if (/sign in to see/i.test(value)) return true;
  if (/linkedin/i.test(value) && value.length < 180) return true;
  return false;
}

function emptyJob(link, site) {
  return {
    title: '',
    description: '',
    link,
    company: '',
    location: '',
    site,
    source: '',
  };
}

function coalesceField(candidates, isWeak = () => false) {
  const values = candidates.map((value) => (value == null ? '' : String(value)));
  const strong = values.find((value) => value && !isWeak(value));
  if (strong) return strong;
  return values.find(Boolean) || '';
}

function extractOpenGraph(documentObject, locationObject) {
  const link = locationObject?.href || '';
  return {
    title: cleanupTitle(readMeta(documentObject, 'og:title') || documentObject?.title || ''),
    description: readMeta(documentObject, 'og:description'),
    company: readMeta(documentObject, 'og:site_name'),
    location: '',
    link,
    source: 'opengraph',
  };
}

function extractLinkedIn(documentObject, locationObject, jsonLd) {
  const root = documentObject;
  const og = extractOpenGraph(documentObject, locationObject);
  const title = coalesceField(
    [firstText(root, LINKEDIN_TITLE_SELECTORS), jsonLd?.title, og.title],
    isWeakTitle,
  );
  const domDescription = firstDescription(root, LINKEDIN_DESCRIPTION_SELECTORS);
  const description = coalesceField(
    [
      domDescription,
      jsonLd?.description,
      isWeakDescription(og.description) ? '' : og.description,
    ],
    isWeakDescription,
  );
  const company = coalesceField([
    firstText(root, LINKEDIN_COMPANY_SELECTORS),
    jsonLd?.company,
  ]);
  return {
    title,
    description,
    company,
    location: jsonLd?.location || firstText(root, ['.topcard__flavor--bullet:not(.topcard__flavor--metadata)']),
    link: locationObject?.href || '',
    source: description === domDescription && !isWeakDescription(description)
      ? 'linkedin'
      : jsonLd?.source || (isWeakDescription(description) ? 'opengraph' : 'linkedin'),
  };
}

function extractGreenhouse(documentObject, locationObject, jsonLd) {
  const og = extractOpenGraph(documentObject, locationObject);
  const title = coalesceField(
    [jsonLd?.title, firstText(documentObject, GREENHOUSE_TITLE_SELECTORS), og.title],
    isWeakTitle,
  );
  const description = coalesceField(
    [jsonLd?.description, firstDescription(documentObject, GREENHOUSE_DESCRIPTION_SELECTORS), og.description],
    isWeakDescription,
  );
  const company = coalesceField([
    jsonLd?.company,
    firstText(documentObject, GREENHOUSE_COMPANY_SELECTORS),
    companyFromDocumentTitle(documentObject),
    companyFromPath(locationObject?.href, 0),
  ]);
  return {
    title,
    description,
    company,
    location: jsonLd?.location || firstText(documentObject, GREENHOUSE_LOCATION_SELECTORS),
    link: locationObject?.href || '',
    source: jsonLd?.description ? 'jsonld' : 'greenhouse',
  };
}

function extractLever(documentObject, locationObject, jsonLd) {
  const og = extractOpenGraph(documentObject, locationObject);
  const title = coalesceField(
    [jsonLd?.title, firstText(documentObject, LEVER_TITLE_SELECTORS), og.title],
    isWeakTitle,
  );
  const description = coalesceField(
    [jsonLd?.description, firstDescription(documentObject, LEVER_DESCRIPTION_SELECTORS), og.description],
    isWeakDescription,
  );
  const company = coalesceField([
    jsonLd?.company,
    firstText(documentObject, LEVER_COMPANY_SELECTORS),
    companyFromPath(locationObject?.href, 0),
  ]);
  return {
    title,
    description,
    company,
    location: jsonLd?.location || '',
    link: locationObject?.href || '',
    source: jsonLd?.description ? 'jsonld' : 'lever',
  };
}

function extractGeneric(documentObject, locationObject, jsonLd) {
  const og = extractOpenGraph(documentObject, locationObject);
  const heading = firstText(documentObject, ['h1']);
  const title = coalesceField([jsonLd?.title, heading, og.title], isWeakTitle);
  const description = coalesceField([jsonLd?.description, og.description], isWeakDescription);
  return {
    title,
    description,
    company: jsonLd?.company || og.company || '',
    location: jsonLd?.location || '',
    link: locationObject?.href || '',
    source: jsonLd?.title || jsonLd?.description ? 'jsonld' : 'opengraph',
  };
}

function readDevfolioLocation(documentObject) {
  const script = documentObject?.querySelector?.('script#__NEXT_DATA__');
  const hackathon = parseJsonLdText(script?.textContent)?.props?.pageProps?.hackathon;
  if (hackathon?.is_online === true) return 'Online';
  return [hackathon?.city, hackathon?.country]
    .filter((value) => typeof value === 'string' && value.trim())
    .map(normalizeText)
    .join(', ');
}

function readDevpostLocation(documentObject) {
  const script = documentObject?.querySelector?.('script#challenge-json-ld');
  const address = parseJsonLdText(script?.textContent)?.location?.address;
  return locationFromJobPosting({ jobLocation: { address } }) || normalizeText(address?.name);
}

function extractBoard(documentObject, locationObject, jsonLd, site) {
  const selectors = SITE_DOM[site];
  const readMetadata = site === 'indeed' ? firstDescription : firstText;
  const og = extractOpenGraph(documentObject, locationObject);
  const domTitle = firstText(documentObject, [...selectors.title, 'h1']);
  const domDescription = firstDescription(documentObject, selectors.description);
  const description = coalesceField([jsonLd?.description, domDescription, og.description], isWeakDescription);
  return {
    title: coalesceField([jsonLd?.title, domTitle, og.title], isWeakTitle),
    description,
    company: jsonLd?.company
      || readMetadata(documentObject, selectors.company || [])
      || companyFromDocumentTitle(documentObject)
      || (site === 'ashby' ? companyFromPath(locationObject?.href, 0) : ''),
    location: jsonLd?.location || readMetadata(documentObject, selectors.location || [])
      || (site === 'devfolio' ? readDevfolioLocation(documentObject) : '')
      || (site === 'devpost' ? readDevpostLocation(documentObject) : ''),
    source: description === jsonLd?.description || (!description && jsonLd?.title)
      ? 'jsonld'
      : domDescription || domTitle ? site : 'opengraph',
  };
}

function normalizeDeadline(value) {
  const text = normalizeText(value);
  const iso = sanitizeDate(text);
  if (iso) return iso.slice(0, 10);
  const month = '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
  const dates = text.match(new RegExp(`\\b(?:\\d{4}-\\d{2}-\\d{2}|\\d{1,2}(?:st|nd|rd|th)?\\s+${month}[,\\s]+\\d{4}|${month}\\s+\\d{1,2}(?:st|nd|rd|th)?[,\\s]+\\d{4})\\b`, 'gi'));
  if (dates?.length !== 1) return '';
  const [date] = dates;
  if (/^\d{4}-/.test(date)) return sanitizeDate(date) || '';
  const timestamp = Date.parse(`${date.replace(/(\d)(st|nd|rd|th)\b/gi, '$1')} UTC`);
  if (!Number.isFinite(timestamp)) return '';
  const parsed = new Date(timestamp);
  return parsed.getUTCDate() === Number(date.match(/\b\d{1,2}(?!\d)/)?.[0])
    ? parsed.toISOString().slice(0, 10)
    : '';
}

function readDeadline(root, site, category) {
  const fields = [
    ['meta', 'validThrough'],
    ['node', '[itemprop="validThrough"]'],
    ['meta', 'submissionDeadline'],
    ['node', '.submission-deadline time'],
    ['node', '.submission-deadline'],
    ...(SITE_DOM[site]?.deadline || []).map((selector) => ['node', selector]),
    ...(category === 'hackathon' ? [] : [
      ['meta', 'applicationDeadline'],
      ['node', '.application-deadline time'],
      ['node', '.application-deadline'],
    ]),
    ['meta', 'deadline'],
    ['node', '[data-deadline]'],
    ['node', '.deadline time'],
  ];
  for (const [kind, name] of fields) {
    if (kind === 'meta') {
      const deadline = normalizeDeadline(readMeta(root, name));
      if (deadline) return deadline;
      continue;
    }
    const nodes = root?.querySelectorAll?.(name) || [root?.querySelector?.(name)];
    for (const node of nodes) {
      const nodeText = node?.textContent || '';
      const labelText = node?.closest?.('label, .deadline')?.textContent || nodeText;
      const registration = /\b(?:registration|register|sign[ -]up)\b/i;
      if (node?.closest?.('.registration-deadline, .register-deadline')
        || registration.test(nodeText)
        || (registration.test(labelText) && !/\b(?:submission|submit)\b/i.test(nodeText))) continue;
      const deadline = normalizeDeadline(node?.getAttribute?.('datetime') || node?.getAttribute?.('content')
        || node?.getAttribute?.('data-deadline') || node?.getAttribute?.('data-iso-date') || nodeText);
      if (deadline) return deadline;
    }
  }
  return '';
}

export function detectCategory(site, title, url) {
  if (site === 'devpost' || site === 'devfolio') return 'hackathon';
  let listing = '';
  try {
    const parsed = new URL(url);
    listing = `${decodeURIComponent(parsed.pathname)} ${parsed.searchParams.get('category') || ''}`;
  } catch {
    // Ignore malformed URLs.
  }
  return /\bhackathons?\b/i.test(`${title || ''} ${listing}`) ? 'hackathon' : 'internship';
}

export function isWeakParse(job) {
  if (!job) return true;
  if (isWeakTitle(job.title)) return true;
  if (isWeakDescription(job.description)) return true;
  return job.source === 'opengraph';
}

export function applyExtractedJob(prev, extracted, dirty = {}) {
  const next = { ...prev };
  if (!dirty.title && extracted?.title) next.title = extracted.title;
  if (!dirty.description && extracted?.description) next.description = extracted.description;
  if (!dirty.link && extracted?.link) next.link = extracted.link;
  if (!dirty.deadline && extracted?.deadline !== undefined) next.deadline = extracted.deadline;
  if (!dirty.category && extracted?.category) next.category = extracted.category;
  next.company = extracted?.company || prev.company || '';
  next.location = extracted?.location || prev.location || '';
  next.site = extracted?.site || prev.site || '';
  next.source = extracted?.source || prev.source || '';
  return next;
}

export function joinBlocks(existing, addition) {
  const current = String(existing || '').trimEnd();
  const extra = normalizeText(addition);
  if (!extra) return String(existing || '');
  if (!current) return extra;
  return `${current}\n\n${extra}`;
}

const TRACKING_QUERY_KEYS = new Set([
  'fbclid',
  'gclid',
  'gbraid',
  'wbraid',
  'mc_cid',
  'mc_eid',
  'li_fat_id',
  'trk',
  'trkinfo',
]);

export function listingKey(url) {
  try {
    const parsed = new URL(url);
    if (detectSite(parsed.href) === 'linkedin') {
      const viewId = parsed.pathname.match(/^\/jobs\/view\/(?:[^/]+-)?(\d+)\/?$/)?.[1];
      const currentId = parsed.pathname.startsWith('/jobs/') && parsed.searchParams.get('currentJobId');
      const jobId = viewId || currentId;
      if (jobId && /^\d+$/.test(jobId)) return `https://www.linkedin.com/jobs/view/${jobId}`;
    }

    const params = new URLSearchParams(parsed.search);
    for (const key of [...params.keys()]) {
      const normalized = key.toLowerCase();
      if (TRACKING_QUERY_KEYS.has(normalized) || normalized.startsWith('utm_')) {
        params.delete(key);
      }
    }
    params.sort();
    const query = params.toString();
    const path = parsed.pathname.replace(/\/+$/, '') || '/';
    return query
      ? `${parsed.origin}${path}?${query}`
      : `${parsed.origin}${path}`;
  } catch {
    return url || 'unknown';
  }
}

export function findDuplicateOpportunity(opportunities, link, title) {
  const key = sanitizeLink(link) ? listingKey(link) : null;
  const normalizedTitle = normalizeText(title).toLowerCase();
  const items = opportunities || [];
  return (key && items.find((item) => sanitizeLink(item?.link) && listingKey(item.link) === key))
    || (normalizedTitle && items.find((item) =>
      item && (!key || !sanitizeLink(item.link)) && normalizeText(item.title).toLowerCase() === normalizedTitle,
    ))
    || null;
}

export function classifyDuplicate(match, link) {
  if (!match) return { duplicate: null, suggestion: null };
  return findDuplicateOpportunity([match], link)
    ? { duplicate: match, suggestion: null }
    : { duplicate: null, suggestion: match };
}

export function extractJob(documentObject = document, locationObject = window.location) {
  const link = locationObject?.href || '';
  const site = detectSite(link);
  const jsonLd = readJsonLdJobPosting(documentObject);
  let parsed;

  if (site === 'linkedin') parsed = extractLinkedIn(documentObject, locationObject, jsonLd);
  else if (site === 'greenhouse') parsed = extractGreenhouse(documentObject, locationObject, jsonLd);
  else if (site === 'lever') parsed = extractLever(documentObject, locationObject, jsonLd);
  else if (SITE_DOM[site]) parsed = extractBoard(documentObject, locationObject, jsonLd, site);
  else parsed = extractGeneric(documentObject, locationObject, jsonLd);

  const title = composeTitle(parsed.title, parsed.company);
  const description = normalizeText(parsed.description);
  const category = detectCategory(site, parsed.title, link);

  return {
    ...emptyJob(link, site),
    ...parsed,
    title,
    description,
    deadline: jsonLd?.deadline || readDeadline(documentObject, site, category),
    category,
    link: parsed.link || link,
    site,
    source: parsed.source || site,
  };
}

export function getPageMetadata(documentObject = document, locationObject = window.location) {
  const job = extractJob(documentObject, locationObject);
  return {
    title: job.title,
    description: job.description,
    link: job.link,
  };
}

/**
 * Self-contained OG fallback for chrome.scripting.executeScript({ func }).
 * Must not close over imports — Chrome serializes only this function body.
 */
export function scrapePageInTab() {
  const read = (name) => {
    const element = document.querySelector(`meta[property="${name}"], meta[name="${name}"]`);
    return element ? element.content : null;
  };

  return {
    title: read('og:title') || document.title || '',
    description: read('og:description') || '',
    link: window.location.href,
    company: '',
    location: '',
    site: 'generic',
    source: 'opengraph',
  };
}

export const SITE_LABELS = {
  linkedin: 'LinkedIn',
  greenhouse: 'Greenhouse',
  lever: 'Lever',
  workday: 'Workday',
  ashby: 'Ashby',
  indeed: 'Indeed',
  wellfound: 'Wellfound',
  internshala: 'Internshala',
  unstop: 'Unstop',
  devpost: 'Devpost',
  devfolio: 'Devfolio',
  jsonld: 'Job posting',
  opengraph: 'This page',
  generic: 'This page',
};
