import fs from 'fs';
import path from 'path';
import { PLACEMENT_COMPANIES, PLACEMENT_SUMMARY, selectionCount } from './placements';
import { COUNTED_COMPANIES, PLACEMENT_DESCRIPTION, companySlug, placementCsv, placementFaq, placementJson, placementJsonLd, placementMarkdown } from './placement-seo';

const REG_NO = /AP\d{11}/;
const byNote = (name: string) => PLACEMENT_COMPANIES.find((company) => company.name === name)?.note ?? 'missing note';

test('gives every company a unique anchor slug', () => {
  const slugs = PLACEMENT_COMPANIES.map((company) => companySlug(company.name));
  expect(new Set(slugs).size).toBe(slugs.length);
  expect(companySlug('Moody’s')).toBe('moodys');
  expect(companySlug('TechLadder.ai')).toBe('techladder-ai');
});

test('keeps the search description short and derived from the data', () => {
  expect(PLACEMENT_DESCRIPTION.length).toBeLessThanOrEqual(160);
  expect(PLACEMENT_DESCRIPTION).toContain(`${PLACEMENT_SUMMARY.selections} selections across ${COUNTED_COMPANIES} companies`);
  expect(COUNTED_COMPANIES).toBe(PLACEMENT_SUMMARY.companies - 1);
});

test('answers FAQs with the current figures and ends with FutureTracker', () => {
  const faq = placementFaq();
  const text = faq.map((item) => item.answer).join(' ');
  expect(text).toContain(`${PLACEMENT_SUMMARY.selections} selections`);
  expect(text).toContain(`₹${PLACEMENT_SUMMARY.highestLpa} LPA, the top of Amazon’s`);
  expect(text).toContain('TCS selected 226 students');
  expect(text).toContain('HCL’s 241 selections are provisional');
  expect(text).not.toContain('Visa (');
  expect(faq[faq.length - 1].answer).toContain('https://futuretracker.online');
});

test('publishes Dataset, FAQPage and breadcrumb structured data', () => {
  const blocks = placementJsonLd();
  expect(blocks.map((block) => block['@type'])).toEqual(['WebPage', 'Dataset', 'FAQPage', 'BreadcrumbList']);
  const faqBlock = blocks[2] as { mainEntity: unknown[] };
  expect(faqBlock.mainEntity).toHaveLength(placementFaq().length);
});

test('exports one CSV and JSON row per offer without student identifiers', () => {
  const offerCount = PLACEMENT_COMPANIES.reduce((sum, company) => sum + company.offers.length, 0);
  const csv = placementCsv();
  expect(csv.trim().split('\n')).toHaveLength(offerCount + 1);
  expect(csv.startsWith('company,company_url,group,offer,selections')).toBe(true);
  const json = placementJson();
  expect(json.offers).toHaveLength(offerCount);
  expect(json.summary.selections_including_mass_hiring).toBe(PLACEMENT_SUMMARY.selections);
  expect(json.offers.filter((row) => row.counted_in_totals).reduce((sum, row) => sum + row.selections, 0)).toBe(PLACEMENT_SUMMARY.selections);
  expect(REG_NO.test(csv) || REG_NO.test(JSON.stringify(json))).toBe(false);
});

test('lists every company in the Markdown copy with a deep link', () => {
  const markdown = placementMarkdown();
  for (const company of PLACEMENT_COMPANIES) {
    expect(markdown).toContain(`#${companySlug(company.name)}) | `);
    expect(markdown).toContain(`| ${selectionCount(company)} |`);
  }
  expect(markdown).toContain(byNote('Mozark.ai'));
  expect(REG_NO.test(markdown)).toBe(false);
});

test('keeps the figures quoted in llms.txt in sync with the data', () => {
  const llms = fs.readFileSync(path.join(process.cwd(), 'public/llms.txt'), 'utf8');
  expect(llms).toContain(`${PLACEMENT_SUMMARY.selections} counted selections (${PLACEMENT_SUMMARY.selectionsExcludingMassHiring} excluding TCS mass hiring) across ${COUNTED_COMPANIES} companies;`);
  expect(llms).toContain(`highest reported package ₹${PLACEMENT_SUMMARY.highestLpa} LPA`);
  expect(llms).toContain(`TCS ${PLACEMENT_SUMMARY.massHiringSelections} selections`);
  expect(llms).toContain(`HCL ${PLACEMENT_SUMMARY.provisionalSelections} provisional selections`);
});
