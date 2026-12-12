import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseHTML } from 'linkedom';
import {
  applyExtractedJob,
  cleanupTitle,
  classifyDuplicate,
  composeTitle,
  detectSite,
  extractJob,
  findDuplicateOpportunity,
  getPageMetadata,
  htmlToText,
  isWeakParse,
  joinBlocks,
  listingKey,
} from '../src/lib/extractJob.js';
import { normalizeText } from '../src/lib/htmlToText.js';

const fixturesDir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures');

function loadJob(fileName, url) {
  const html = readFileSync(path.join(fixturesDir, fileName), 'utf8');
  const { document } = parseHTML(html);
  return extractJob(document, new URL(url));
}

describe('detectSite', () => {
  test('recognizes LinkedIn, Greenhouse, and Lever hosts', () => {
    expect(detectSite('https://www.linkedin.com/jobs/view/123')).toBe('linkedin');
    expect(detectSite('https://boards.greenhouse.io/stripe/jobs/1')).toBe('greenhouse');
    expect(detectSite('https://job-boards.greenhouse.io/acme/jobs/1')).toBe('greenhouse');
    expect(detectSite('https://jobs.lever.co/notion/abc')).toBe('lever');
    expect(detectSite('https://internshala.com/internship/detail/x')).toBe('internshala');
  });
});

describe('additional listing sites', () => {
  const body = 'Build a working prototype alongside an interdisciplinary team. See the full eligibility requirements and application steps.';
  test.each([
    ['workday', 'https://acme.wd5.myworkdayjobs.com/en-US/careers/job/Engineer', '<h2 data-automation-id="jobPostingHeader">Entry-level engineer</h2>', 'data-automation-id="jobPostingDescription"', 'internship'],
    ['ashby', 'https://jobs.ashbyhq.com/acme/job', '<h2 class="ashby-job-posting-heading">Entry-level engineer</h2>', 'class="ashby-job-posting-description"', 'internship'],
    ['indeed', 'https://www.indeed.com/viewjob?jk=one', '<h2 data-testid="jobsearch-JobInfoHeader-title">Entry-level engineer</h2>', 'id="jobDescriptionText"', 'internship'],
    ['wellfound', 'https://wellfound.com/jobs/123-engineer', '<h2 data-test="JobPageTitle">Entry-level engineer</h2>', 'data-test="JobDescription"', 'internship'],
    ['internshala', 'https://internshala.com/internship/detail/engineer', '<div class="profile"><h1>Entry-level engineer</h1></div>', 'class="internship_details"', 'internship'],
    ['unstop', 'https://unstop.com/hackathons/build-together-123', '<h2 class="opportunity-title">Build Together</h2>', 'id="details"', 'hackathon'],
    ['devpost', 'https://build-together.devpost.com/', '<h2 id="challenge-title">Build Together</h2>', 'id="challenge-description"', 'hackathon'],
    ['devfolio', 'https://build-together.devfolio.co/', '<h2 data-testid="hackathon-title">Build Together</h2>', 'id="about"', 'hackathon'],
  ])('extracts %s title and body from listing-specific DOM', (site, url, heading, attributes, category) => {
    const { document } = parseHTML(`<html><head><title>Board</title></head><body>
      ${heading}<section ${attributes}><p>${body}</p></section></body></html>`);
    expect(extractJob(document, new URL(url))).toMatchObject({
      site, source: site, title: category === 'hackathon' ? 'Build Together' : expect.stringContaining('Entry-level engineer'),
      description: body, category, deadline: '',
    });
  });

  test('recognizes Ashby and AngelList aliases but not suffix lookalikes', () => {
    expect(detectSite('https://careers.ashbyhq.com/acme')).toBe('ashby');
    expect(detectSite('https://angel.co/jobs/123')).toBe('wellfound');
    expect(detectSite('https://notdevpost.com')).toBe('generic');
    expect(detectSite('not a URL')).toBe('generic');
  });

  test.each([
    ['https://unstop.com/competitions/build', 'Build Together Hackathon', 'hackathon'],
    ['https://unstop.com/internships/build', 'Research Intern', 'internship'],
    ['https://example.com/events/summer-hackathon', 'Build Together', 'hackathon'],
    ['https://example.com/jobs/1?utm_campaign=hackathons', 'Software Intern', 'internship'],
  ])('uses listing signals to categorize %s', (url, title, category) => {
    const { document } = parseHTML(`<html><body><h1>${title}</h1></body></html>`);
    expect(extractJob(document, new URL(url)).category).toBe(category);
  });

  test('uses the calendar date from JSON-LD validThrough, before a DOM fallback', () => {
    const { document } = parseHTML(`<html><head><script type="application/ld+json">
      {"@type":"JobPosting","title":"Engineer","validThrough":"2028-03-01T00:01:00+05:30"}
      </script><meta name="deadline" content="2028-03-03"></head></html>`);
    const job = extractJob(document, new URL('https://acme.wd5.myworkdayjobs.com/job/1'));
    expect(job.deadline).toBe('2028-03-01');
    expect(applyExtractedJob({}, job)).toMatchObject({ deadline: '2028-03-01', category: 'internship' });
    expect(applyExtractedJob({ deadline: '', category: 'hackathon' }, job, { deadline: true, category: true }))
      .toMatchObject({ deadline: '', category: 'hackathon' });
  });

  test.each([
    ['<time data-deadline datetime="2028-02-29">February 29</time>', '2028-02-29'],
    ['<p class="submission-deadline">Submit by 19 Aug 2028, 5pm</p>', '2028-08-19'],
    ['<meta name="submissionDeadline" content="2028-08-19">', '2028-08-19'],
    ['<p class="submission-deadline">February 31, 2028</p>', ''],
    ['<p class="submission-deadline">Aug 14 – Aug 19, 2028</p>', '2028-08-19'],
    ['<p class="submission-deadline">2028-02-14 to 2028-02-19</p>', ''],
    ['<p class="registration-deadline">Apply by 19 Aug 2028, 5pm</p>', ''],
    ['<p data-deadline="2028-08-19">Registration due August 19, 2028</p>', ''],
    ['<div class="deadline">Registration <time datetime="2028-08-19">Due August 19, 2028</time></div>', ''],
    ['<div class="deadline">Registration closed <time datetime="2028-09-08">Submission due September 8, 2028</time></div>', '2028-09-08'],
    ['<time data-deadline="2028-08-19">Registration: submit by August 19, 2028</time>', ''],
    ['<div class="registration-deadline"><time data-deadline datetime="2028-08-19"></time></div>', ''],
    ['<meta name="applicationDeadline" content="2028-08-19">', ''],
    ['<meta name="applicationDeadline" content="2028-08-19"><meta name="submissionDeadline" content="2028-09-08">', '2028-09-08'],
    ['<meta name="deadline" content="2028-08-19"><p class="submission-deadline">Submit by 8 Sep 2028</p>', '2028-09-08'],
  ])('extracts only a date from a deadline field: %s', (html, deadline) => {
    const { document } = parseHTML(`<html><body>${html}</body></html>`);
    expect(extractJob(document, new URL('https://unstop.com/hackathons/build')).deadline).toBe(deadline);
  });

  test('still reads application-deadline metadata on internship listings', () => {
    const { document } = parseHTML('<meta name="applicationDeadline" content="2028-08-19">');
    expect(extractJob(document, new URL('https://unstop.com/internships/build')).deadline).toBe('2028-08-19');
  });
});

describe('public listing markup', () => {
  const body = 'Build a working prototype alongside an interdisciplinary team. See the full eligibility requirements and application steps.';

  test.each([
    [`<div data-testid="inlineHeader-companyName"><span><style>.link { color: blue }</style>
      <a>Acme<svg><style>.icon { fill: blue }</style></svg></a></span></div>
      <div data-testid="inlineHeader-companyLocation"><div>Toronto, Canada</div></div>`, 'Acme', 'Toronto, Canada'],
    [`<div class="jobsearch-JobInfoHeader-subtitle"><div class="jobsearch-InlineCompanyRating">
      <div>Acme</div><div>42 reviews</div></div><div>Toronto, Canada</div><div>Temporarily remote</div></div>`,
    'Acme', 'Toronto, Canada'],
    ['<div data-testid="inlineHeader-companyName"><style>.link { color: blue }</style></div>', '', ''],
  ])('reads Indeed company and location without inline styles or ratings', (header, company, location) => {
    const { document } = parseHTML(`<html><body><h1 class="jobsearch-JobInfoHeader-title">Software Intern</h1>
      ${header}<div id="jobDescriptionText"><p>${body}</p></div></body></html>`);
    const job = extractJob(document, new URL('https://www.indeed.com/viewjob?jk=one'));
    expect(job).toMatchObject({
      title: company ? 'Software Intern at Acme' : 'Software Intern',
      company, location, description: body, source: 'indeed', category: 'internship', deadline: '',
    });
    expect(isWeakParse(job)).toBe(false);
  });

  test('uses the LinkedIn guest job body rather than escaped HTML from JSON-LD', () => {
    const { document } = parseHTML(`<html><head><script type="application/ld+json">
      {"@type":"JobPosting","description":"&lt;p&gt;${body}&lt;/p&gt;"}</script></head><body>
      <h1 class="topcard__title">Software Intern</h1><a class="topcard__org-name-link">Acme</a>
      <span class="topcard__flavor--bullet topcard__flavor--metadata">20 applicants</span>
      <span class="topcard__flavor--bullet">New York, NY</span>
      <div class="show-more-less-html__markup"><p>${body}</p><p>Bring a portfolio.</p></div></body></html>`);
    const job = extractJob(document, new URL('https://www.linkedin.com/jobs/view/123'));
    expect(job).toMatchObject({
      title: 'Software Intern at Acme', company: 'Acme', location: 'New York, NY',
      description: `${body}\n\nBring a portfolio.`, source: 'linkedin',
    });
    expect(isWeakParse(job)).toBe(false);
  });

  test('reads Unstop detail content, organizer and venue instead of promotional metadata', () => {
    const { document } = parseHTML(`<html><head><meta property="og:description" content="Find out more"></head><body>
      <div class="my_sect"><h1>Build Together</h1><h2><a>Acme University</a></h2>
        <div><strong apptranslate="location">Location</strong><span>Toronto, Canada</span></div></div>
      <div id="tab-detail"><div class="comp-detail"><p>${body}</p></div><button>Read More</button></div>
      </body></html>`);
    const job = extractJob(document, new URL('https://unstop.com/hackathons/build-123'));
    expect(job).toMatchObject({
      description: body, company: 'Acme University', location: 'Toronto, Canada',
      source: 'unstop', category: 'hackathon', deadline: '',
    });
    expect(isWeakParse(job)).toBe(false);
  });

  test.each([
    ['Deadline', '2028-08-19'],
    ['Registration due', ''],
  ])('reads the Devpost host and location, using only the submission deadline (%s)', (label, deadline) => {
    const { document } = parseHTML(`<html><head><script id="challenge-json-ld" type="application/ld+json">
      {"location":{"address":{"name":"Online"}},"endDate":"2028-08-20"}</script></head><body>
      <h1 class="header-image"><img alt="Build Together"></h1><span class="host-label">Acme</span>
      <article id="challenge-description"><p>${body}</p></article>
      <header id="register-bar"><div class="deadline" data-iso-date="2028-08-19T23:00:00-05:00">${label}</div></header>
      </body></html>`);
    const job = extractJob(document, new URL('https://build-together.devpost.com/'));
    expect(job).toMatchObject({
      title: 'Build Together at Acme', company: 'Acme', description: body, location: 'Online',
      source: 'devpost', category: 'hackathon', deadline,
    });
    expect(isWeakParse(job)).toBe(false);
  });

  test.each([
    ['{"city":"Chennai","country":"India","is_online":false}', 'Chennai, India'],
    ['{"is_online":true}', 'Online'],
    ['{}', ''],
    ['not json', ''],
  ])('reads Devfolio overview without mistaking event or registration dates for a deadline (%s)', (data, location) => {
    const payload = data === 'not json' ? data : JSON.stringify({
      props: { pageProps: { hackathon: { ...JSON.parse(data), ends_at: '2028-08-19' } } },
    });
    const { document } = parseHTML(`<html><head><script id="__NEXT_DATA__" type="application/json">${payload}</script>
      <meta name="applicationDeadline" content="2028-08-18"></head><body>
      <h1>Build Together</h1><div class="Overview__StyledDescriptionCard-sc-1"><p>${body}</p></div>
      </body></html>`);
    const job = extractJob(document, new URL('https://build-together.devfolio.co/'));
    expect(job).toMatchObject({ description: body, location, source: 'devfolio', category: 'hackathon', deadline: '' });
    expect(isWeakParse(job)).toBe(false);
  });
});

describe('findDuplicateOpportunity', () => {
  const first = { title: 'Engineer', link: 'https://example.com/jobs/?jk=one&lang=en&utm_source=list#menu' };
  const second = { title: 'Engineer', link: 'https://example.com/jobs?jk=two&lang=en' };
  const noLink = { title: 'Campus Drive', link: null };

  test('ignores tracking, fragments, and query ordering but keeps listing identifiers', () => {
    expect(findDuplicateOpportunity([second, first], 'https://example.com/jobs?lang=en&jk=one', 'New title')).toBe(first);
    expect(findDuplicateOpportunity([first, second], 'https://example.com/jobs?lang=en&jk=three', 'Engineer')).toBeNull();
  });

  test('falls back to title if a comparable link is absent', () => {
    expect(findDuplicateOpportunity([noLink], 'https://example.com/campus', ' campus  drive ')).toBe(noLink);
    expect(findDuplicateOpportunity([first], '', ' Engineer ')).toBe(first);
    expect(findDuplicateOpportunity([], '', '')).toBeNull();
  });

  test('only canonical URL matches are eligible for default updates', () => {
    expect(classifyDuplicate(noLink, 'https://example.com/campus')).toEqual({ duplicate: null, suggestion: noLink });
    expect(classifyDuplicate(first, '')).toEqual({ duplicate: null, suggestion: first });
    expect(classifyDuplicate(first, 'https://example.com/jobs?lang=en&jk=one')).toEqual({ duplicate: first, suggestion: null });
    expect(classifyDuplicate(null, '')).toEqual({ duplicate: null, suggestion: null });
  });
});

describe('title cleanup', () => {
  test('strips LinkedIn suffixes and application prefixes', () => {
    expect(cleanupTitle('Software Engineer | LinkedIn')).toBe('Software Engineer');
    expect(cleanupTitle('Job Application for Product Designer at Notion')).toBe('Product Designer at Notion');
  });

  test('composes company when it is missing from the title', () => {
    expect(composeTitle('Software Engineer', 'Acme')).toBe('Software Engineer at Acme');
    expect(composeTitle('Software Engineer at Acme', 'Acme')).toBe('Software Engineer at Acme');
  });
});

describe('htmlToText', () => {
  test('keeps paragraphs and list items', () => {
    const text = htmlToText('<p>Hello</p><p>World</p><ul><li>One</li><li>Two</li></ul>');
    expect(text).toContain('Hello');
    expect(text).toContain('World');
    expect(text).toContain('One');
    expect(text).toContain('Two');
    expect(text).not.toMatch(/<p>/);
  });

  test('drops script tags and collapses extra whitespace', () => {
    expect(normalizeText('  a \n\n\n b  ')).toBe('a\n\nb');
    expect(htmlToText('<p>Safe</p><script>alert(1)</script>')).toBe('Safe');
  });
});

describe('LinkedIn extraction', () => {
  const job = loadJob('linkedin.html', 'https://www.linkedin.com/jobs/view/4415735571/');

  test('prefers the job heading over junk Open Graph tags', () => {
    expect(job.site).toBe('linkedin');
    expect(job.title).toBe('Software Engineer at Acme');
    expect(job.company).toBe('Acme');
    expect(job.description).toContain('Build APIs for the intern platform');
    expect(job.description).toContain('Requirements: JavaScript');
    expect(job.description).not.toMatch(/See who you know/i);
    expect(isWeakParse(job)).toBe(false);
  });
});

describe('Greenhouse extraction', () => {
  const jsonLdJob = loadJob('greenhouse.html', 'https://boards.greenhouse.io/stripe/jobs/123');

  test('reads JSON-LD JobPosting title, company, location, and full description', () => {
    expect(jsonLdJob.site).toBe('greenhouse');
    expect(jsonLdJob.title).toBe('Backend Intern at Stripe');
    expect(jsonLdJob.company).toBe('Stripe');
    expect(jsonLdJob.location).toBe('San Francisco, CA');
    expect(jsonLdJob.description).toContain('billing APIs');
    expect(jsonLdJob.description).toContain('Python and SQL');
    expect(jsonLdJob.source).toBe('jsonld');
  });

  test('uses job-boards DOM when JSON-LD is missing and ignores location OG copy', () => {
    const job = loadJob(
      'greenhouse-job-boards.html',
      'https://job-boards.greenhouse.io/gitlab/jobs/8503792002',
    );
    expect(job.site).toBe('greenhouse');
    expect(job.source).toBe('greenhouse');
    expect(job.title).toBe('Account Executive - Italy at GitLab');
    expect(job.company).toBe('GitLab');
    expect(job.location).toBe('Remote, Italy');
    expect(job.description).toContain('intelligent orchestration platform');
    expect(job.description).not.toBe('Remote, Italy');
    expect(isWeakParse(job)).toBe(false);
  });
});

describe('Lever extraction', () => {
  const job = loadJob('lever.html', 'https://jobs.lever.co/notion/abcd');

  test('uses JSON-LD graph JobPosting and strips application prefixes', () => {
    expect(job.site).toBe('lever');
    expect(job.title).toBe('Product Designer at Notion');
    expect(job.description).toContain("Design the next generation of Notion's editor");
    expect(job.description).toContain('Ship accessible interfaces');
    expect(job.title).not.toMatch(/Job Application for/i);
  });
});

describe('generic Open Graph fallback', () => {
  const url = { href: 'https://example.com/jobs/detail/example' };

  test('returns og:title when present', () => {
    const job = loadJob('generic-og.html', url.href);
    expect(job.title).toBe('OG Title');
    expect(job.description).toMatch(/generic Open Graph summary/);
    expect(job.link).toBe(url.href);
    expect(job.site).toBe('generic');
  });

  test('falls back to document.title when og:title missing', () => {
    const documentObject = { title: 'Fallback Title', querySelector: () => null };
    const result = getPageMetadata(documentObject, url);
    expect(result.title).toBe('Fallback Title');
  });

  test('returns empty string when og:description missing', () => {
    const result = getPageMetadata({ title: '', querySelector: () => null }, url);
    expect(result.description).toBe('');
  });
});

describe('applyExtractedJob', () => {
  test('does not overwrite dirty title or description', () => {
    const prev = { title: 'Typed title', description: 'Typed notes', link: 'https://example.com/old' };
    const extracted = {
      title: 'Parsed title',
      description: 'Parsed description that is definitely long enough to look complete.',
      link: 'https://example.com/new',
      company: 'Acme',
      source: 'linkedin',
      site: 'linkedin',
    };
    const next = applyExtractedJob(prev, extracted, { title: true, description: true, link: false });
    expect(next.title).toBe('Typed title');
    expect(next.description).toBe('Typed notes');
    expect(next.link).toBe('https://example.com/new');
    expect(next.company).toBe('Acme');
  });

  test('fills empty fields from the extractor', () => {
    const next = applyExtractedJob(
      { title: '', description: '', link: '' },
      { title: 'Role', description: 'Body', link: 'https://example.com/job' },
      {},
    );
    expect(next.title).toBe('Role');
    expect(next.description).toBe('Body');
    expect(next.link).toBe('https://example.com/job');
  });
});

describe('joinBlocks and listingKey', () => {
  test('appends selected sections with a blank line', () => {
    expect(joinBlocks('Responsibilities', 'Requirements')).toBe('Responsibilities\n\nRequirements');
    expect(joinBlocks('', 'Only')).toBe('Only');
  });

  test('normalizes LinkedIn search and direct view URLs to the same listing key', () => {
    expect(listingKey('https://www.linkedin.com/jobs/search/?currentJobId=99&trk=flagship')).toBe(
      'https://www.linkedin.com/jobs/view/99',
    );
    expect(listingKey('https://uk.linkedin.com/jobs/view/99/?utm_source=jobs#details')).toBe(
      'https://www.linkedin.com/jobs/view/99',
    );
    const saved = { title: 'Engineer', link: 'https://www.linkedin.com/jobs/view/99/' };
    expect(findDuplicateOpportunity([saved], 'https://linkedin.com/jobs/search/?currentJobId=99')).toBe(saved);
    expect(findDuplicateOpportunity([saved], 'https://linkedin.com/jobs/search/?currentJobId=100')).toBeNull();
    expect(listingKey('https://jobs.lever.co/acme/uuid')).toBe('https://jobs.lever.co/acme/uuid');
  });

  test('keeps currentJobId intact on unrelated sites', () => {
    expect(listingKey('https://example.com/jobs?currentJobId=99')).toBe('https://example.com/jobs?currentJobId=99');
  });

  test('matches a LinkedIn slug URL to the search result with the same numeric ID', () => {
    const view = 'https://www.linkedin.com/jobs/view/software-engineer-intern-1234567890/';
    const search = 'https://www.linkedin.com/jobs/search/?currentJobId=1234567890';
    const opportunity = { link: view };
    expect(listingKey(view)).toBe(listingKey(search));
    expect(findDuplicateOpportunity([opportunity], search)).toBe(opportunity);
  });

  test('keeps query parameters that distinguish generic listings', () => {
    expect(listingKey('https://example.com/careers?jobId=1')).toBe(
      'https://example.com/careers?jobId=1',
    );
    expect(listingKey('https://example.com/careers?jobId=1')).not.toBe(
      listingKey('https://example.com/careers?jobId=2'),
    );
  });

  test('ignores tracking parameters when comparing listing keys', () => {
    expect(listingKey('https://example.com/careers?jobId=1&utm_source=li')).toBe(
      listingKey('https://example.com/careers?jobId=1'),
    );
  });
});
