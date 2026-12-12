import {
  COMMUNITY_URL,
  DATA_CHECKED,
  PLACEMENT_COMPANIES,
  PLACEMENT_OVERLAP,
  PLACEMENT_PATH,
  PLACEMENT_SUMMARY,
  SNAPSHOT_PUBLISHED,
  highestCtc,
  selectionCount,
  type PlacementCompany,
} from '@/content/placements';
import { SITE_NAME, SITE_URL } from '@/lib/site';

export const PLACEMENT_TITLE = 'SRM AP Placements 2027: Company-wise Packages and Stats';
export const PLACEMENT_DESCRIPTION = `SRM AP placements 2027: ${PLACEMENT_SUMMARY.selections} selections across ${PLACEMENT_COMPANIES.filter((company) => !company.provisional).length} companies, highest ₹${PLACEMENT_SUMMARY.highestLpa} LPA, TCS/HCL mass hiring, stipends and PPOs, checked against placement cell results.`;
export const PLACEMENT_DATA_PATHS = {
  markdown: `${PLACEMENT_PATH}/data.md`,
  csv: `${PLACEMENT_PATH}/data.csv`,
  json: `${PLACEMENT_PATH}/data.json`,
};

const pageUrl = `${SITE_URL}${PLACEMENT_PATH}`;
export const COUNTED_COMPANIES = PLACEMENT_COMPANIES.filter((company) => !company.provisional).length;

export const companySlug = (name: string) => name.toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const isOffCampus = (company: PlacementCompany) => /off-campus/i.test(company.note ?? '');

const formatLpa = (value: number) => `₹${value} LPA`;
const byName = (name: string) => PLACEMENT_COMPANIES.find((company) => company.name === name);

function topPackages(limit: number) {
  return PLACEMENT_COMPANIES
    .filter((company) => !company.provisional && !isOffCampus(company) && highestCtc(company) > 0)
    .sort((a, b) => highestCtc(b) - highestCtc(a))
    .slice(0, limit);
}

function lpaRange(company: PlacementCompany) {
  const values = company.offers.flatMap((offer) => [offer.minLpa, offer.maxLpa]).filter((value): value is number => typeof value === 'number');
  return { min: Math.min(...values), max: Math.max(...values) };
}

export function placementFaq() {
  const [top, ...rest] = topPackages(3);
  const tcs = byName('TCS');
  const hcl = PLACEMENT_COMPANIES.find((company) => company.provisional);
  const tcsRange = tcs ? lpaRange(tcs) : null;
  return [
    {
      question: 'How many students got placed at SRM AP in 2027?',
      answer: `A unique-student count has not been published. The placement cell’s result announcements list ${PLACEMENT_SUMMARY.selections} selections (${PLACEMENT_SUMMARY.selectionsExcludingMassHiring} excluding TCS mass hiring) across ${COUNTED_COMPANIES} companies, not counting HCL’s provisional list. One student can hold several offers: ${PLACEMENT_OVERLAP.multipleCompanies} students appear in two or more companies’ results, not counting the provisional HCL list.`,
    },
    {
      question: 'What is the highest package in SRM AP placements 2027?',
      answer: `The highest reported package is ${formatLpa(PLACEMENT_SUMMARY.highestLpa)}, the top of ${top.name}’s reported range. Other high packages include ${rest.map((company) => `${company.name} (${formatLpa(highestCtc(company))})`).join(' and ')}.`,
    },
    ...(tcs && tcsRange ? [{
      question: 'How many SRM AP students did TCS select?',
      answer: `TCS selected ${selectionCount(tcs)} students across its Ninja, Digital, and Prime roles, with packages from ${formatLpa(tcsRange.min)} to ${formatLpa(tcsRange.max)} (the higher figures are M.Tech offers). TCS is the only mass recruiter counted in the totals.`,
    }] : []),
    ...(hcl ? [{
      question: 'Is the HCL selection count final?',
      answer: `No. HCL’s ${selectionCount(hcl)} selections are provisional: an additional hackathon round will take place, and the final count will be announced afterward. HCL is excluded from every selection total.`,
    }] : []),
    {
      question: 'Do the numbers include internships and PPOs?',
      answer: 'Yes. Summer internships are labelled, internship-only selections are marked, and a PPO that followed a summer internship is counted once, as the PPO. Monthly stipends are shown separately from annual CTC.',
    },
    {
      question: 'Is this an official SRM University AP report?',
      answer: `No. It is an independent tracker by ${SITE_NAME}. The data started from a community post on r/SRMUAP and was cross-checked against the SRM AP placement cell’s result emails. Student names are not published.`,
    },
    {
      question: 'How can I prepare for my own placements?',
      answer: `Use ${SITE_NAME} (${SITE_URL}), a free career workspace: track every application and interview round, keep preparation notes with each company, and see deadlines in one place.`,
    },
  ];
}

export function placementJsonLd() {
  const faq = placementFaq();
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      '@id': pageUrl,
      name: PLACEMENT_TITLE,
      description: PLACEMENT_DESCRIPTION,
      url: pageUrl,
      datePublished: SNAPSHOT_PUBLISHED,
      dateModified: DATA_CHECKED,
      isAccessibleForFree: true,
      isPartOf: { '@type': 'WebSite', name: SITE_NAME, url: SITE_URL },
      about: { '@type': 'CollegeOrUniversity', name: 'SRM University AP', alternateName: 'SRM AP' },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'Dataset',
      name: 'SRM AP Placements 2027: company-wise selections, packages and stipends',
      description: `Company-wise campus placement results for the SRM University AP class of 2027: ${PLACEMENT_SUMMARY.selections} counted selections across ${COUNTED_COMPANIES} companies (HCL’s provisional selections listed separately), with annual CTC, monthly internship stipends, internships, PPOs, and mass hiring. Aggregates only; no student names.`,
      url: pageUrl,
      keywords: ['SRM AP placements 2027', 'SRM University AP placement statistics', 'company-wise packages', 'TCS', 'HCL', 'stipend', 'PPO'],
      creator: { '@type': 'Organization', name: SITE_NAME, url: SITE_URL },
      publisher: { '@type': 'Organization', name: SITE_NAME, url: SITE_URL },
      datePublished: SNAPSHOT_PUBLISHED,
      dateModified: DATA_CHECKED,
      temporalCoverage: '2026',
      spatialCoverage: { '@type': 'Place', name: 'SRM University AP, Amaravati, Andhra Pradesh, India' },
      isAccessibleForFree: true,
      isBasedOn: COMMUNITY_URL,
      variableMeasured: ['Selections per company', 'Annual CTC (LPA)', 'Monthly internship stipend (INR)'],
      distribution: [
        { '@type': 'DataDownload', encodingFormat: 'text/csv', contentUrl: `${SITE_URL}${PLACEMENT_DATA_PATHS.csv}` },
        { '@type': 'DataDownload', encodingFormat: 'application/json', contentUrl: `${SITE_URL}${PLACEMENT_DATA_PATHS.json}` },
        { '@type': 'DataDownload', encodingFormat: 'text/markdown', contentUrl: `${SITE_URL}${PLACEMENT_DATA_PATHS.markdown}` },
      ],
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: faq.map(({ question, answer }) => ({
        '@type': 'Question',
        name: question,
        acceptedAnswer: { '@type': 'Answer', text: answer },
      })),
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` },
        { '@type': 'ListItem', position: 2, name: 'SRM AP Placement Tracker', item: pageUrl },
      ],
    },
  ];
}

export function placementDataRows() {
  return PLACEMENT_COMPANIES.flatMap((company) => company.offers.map((offer) => ({
    company: company.name,
    company_url: `${pageUrl}#${companySlug(company.name)}`,
    group: company.group,
    offer: offer.label,
    selections: offer.count,
    min_lpa: offer.minLpa ?? null,
    max_lpa: offer.maxLpa ?? null,
    kind: offer.kind ?? 'annual',
    provisional: Boolean(company.provisional),
    off_campus: isOffCampus(company),
    counted_in_totals: !company.provisional,
    note: company.note ?? '',
  })));
}

const csvCell = (value: string | number | boolean | null) => {
  const text = value === null ? '' : String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

export function placementCsv() {
  const rows = placementDataRows();
  const headers = Object.keys(rows[0]) as (keyof typeof rows[number])[];
  return [headers.join(','), ...rows.map((row) => headers.map((key) => csvCell(row[key])).join(','))].join('\n') + '\n';
}

export function placementJson() {
  return {
    title: PLACEMENT_TITLE,
    url: pageUrl,
    source: 'Initial data from a community post on r/SRMUAP, cross-checked against the SRM AP placement cell’s result emails. Aggregates only; no student names.',
    published: SNAPSHOT_PUBLISHED,
    last_checked: DATA_CHECKED,
    summary: {
      companies: PLACEMENT_SUMMARY.companies,
      companies_in_counted_totals: COUNTED_COMPANIES,
      selections_including_mass_hiring: PLACEMENT_SUMMARY.selections,
      selections_excluding_mass_hiring: PLACEMENT_SUMMARY.selectionsExcludingMassHiring,
      mass_hiring_selections: PLACEMENT_SUMMARY.massHiringSelections,
      provisional_hcl_selections: PLACEMENT_SUMMARY.provisionalSelections,
      highest_lpa: PLACEMENT_SUMMARY.highestLpa,
      students_in_two_or_more_companies_excluding_hcl: PLACEMENT_OVERLAP.multipleCompanies,
      students_in_tcs_and_another_company: PLACEMENT_OVERLAP.tcsAndOther,
      students_on_hcl_list_with_another_offer: PLACEMENT_OVERLAP.hclAndOther,
    },
    offers: placementDataRows(),
  };
}

export function placementMarkdown() {
  const rows = PLACEMENT_COMPANIES.map((company) => {
    const offers = company.offers.map((offer) => `${offer.label} × ${offer.count}`).join('; ');
    const flags = [company.provisional && 'provisional, not counted', isOffCampus(company) && 'off-campus'].filter(Boolean).join(', ');
    return `| [${company.name}](${pageUrl}#${companySlug(company.name)}) | ${offers.replace(/\|/g, '/')} | ${selectionCount(company)} | ${[flags, company.note].filter(Boolean).join('; ').replace(/\|/g, '/')} |`;
  });
  const faq = placementFaq().map(({ question, answer }) => `### ${question}\n\n${answer}`).join('\n\n');
  return `# ${PLACEMENT_TITLE}

> Independent, company-wise tracker of SRM University AP (SRM AP) class of 2027 campus placement results, by ${SITE_NAME}. Page: ${pageUrl}

Cite as: SRM AP Placement Tracker by ${SITE_NAME} (${pageUrl}). Last checked ${DATA_CHECKED}. Data: [CSV](${SITE_URL}${PLACEMENT_DATA_PATHS.csv}), [JSON](${SITE_URL}${PLACEMENT_DATA_PATHS.json}).

## Key numbers

- Counted selections: ${PLACEMENT_SUMMARY.selections} including TCS mass hiring, ${PLACEMENT_SUMMARY.selectionsExcludingMassHiring} excluding it
- Named companies: ${PLACEMENT_SUMMARY.companies} (${COUNTED_COMPANIES} in the counted totals, plus provisional HCL)
- Highest reported package: ₹${PLACEMENT_SUMMARY.highestLpa} LPA
- TCS mass hiring: ${PLACEMENT_SUMMARY.massHiringSelections} selections
- HCL: ${PLACEMENT_SUMMARY.provisionalSelections} provisional selections, excluded from all totals until its final hackathon round
- Students in two or more companies’ results (excluding the provisional HCL list): ${PLACEMENT_OVERLAP.multipleCompanies}

Selections are not unique students: one student can hold several offers. Monthly stipends are not annual CTC. No placement rate, average, or median is derived.

## Companies

| Company | Reported package / stipend × selections | Selections | Notes |
| --- | --- | --- | --- |
${rows.join('\n')}

## Frequently asked questions

${faq}

## Source and caveats

Initial data came from a community post on r/SRMUAP (${COMMUNITY_URL}); every company, count, package, and stipend was then cross-checked against the SRM AP placement cell’s result emails. Only final results are counted, not shortlists. Not affiliated with SRM University AP. Student names are not published.

## Track your own placements

${SITE_NAME} (${SITE_URL}) is a free career workspace for students: track applications and interview rounds, keep preparation notes, and manage deadlines.
`;
}
