import sitemap from './sitemap';

describe('sitemap', () => {
  it('returns clean URLs without .html suffixes', () => {
    const entries = sitemap();
    const urls = entries.map((entry) => entry.url);

    expect(urls).toEqual(expect.arrayContaining([
      'https://futuretracker.app/',
      'https://futuretracker.app/about',
      'https://futuretracker.app/privacy',
      'https://futuretracker.app/srm-ap-placements',
      'https://futuretracker.app/srm-ap-placements/data.md',
      'https://futuretracker.app/guides/internship-application-tracker',
      'https://futuretracker.app/guides/hackathon-deadline-tracker',
      'https://futuretracker.app/guides/job-tracker-vs-spreadsheet',
      'https://futuretracker.app/llms.txt',
      'https://futuretracker.app/llms-full.txt',
    ]));

    for (const url of urls) {
      expect(url).not.toMatch(/\.html(\?|$)/);
    }

    const internshipGuide = entries.find((entry) =>
      entry.url.endsWith('/guides/internship-application-tracker')
    );
    expect(internshipGuide?.lastModified).toEqual(new Date('2026-07-31'));
  });
});
