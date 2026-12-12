import { companyBand, packageBand, placementAnalytics } from './placement-analytics';
import { PLACEMENT_COMPANIES } from './placements';

test.each([
  [4.99, 4.99, 'regular'], [5, 5, 'dream'], [9.99, 9.99, 'dream'],
  [10, 10, 'superDream'], [19.99, 19.99, 'superDream'], [20, 20, 'marquee'],
  [42, 48, 'marquee'], [15, 20, 'superDream'], [8, 12, 'superDream'], [7, 10, 'dream'], [4.5, 6, 'dream'],
])('classifies the %s–%s LPA range by its average', (minLpa, maxLpa, expected) => {
  expect(packageBand({ label: 'source range', count: 1, minLpa, maxLpa })).toBe(expected);
});

test('does not annualise monthly stipends or invent annual CTC for internships', () => {
  expect(packageBand({ label: '₹55,000/month', count: 2, kind: 'undisclosed' })).toBe('undisclosed');
  expect(packageBand({ label: 'Internship', count: 1, kind: 'internship' })).toBe('undisclosed');
  expect(companyBand(PLACEMENT_COMPANIES.find((company) => company.name === 'Autodesk')!)).toBe('marquee');
});

test.each([false, true])('reconciles all breakdowns with the selected total (include TCS: %s)', (includeMassHiring) => {
  const data = placementAnalytics(includeMassHiring);
  expect(data.selections).toBe(includeMassHiring ? 446 : 220);
  expect(data.companies).toBe(includeMassHiring ? 70 : 69);
  expect(data.bands.reduce((sum, band) => sum + band.selections, 0)).toBe(data.selections);
  expect(data.companyBands.reduce((sum, band) => sum + band.companies, data.massCompanies)).toBe(data.companies);
  expect(data.sourceGroups.reduce((sum, group) => sum + group.selections, 0)).toBe(data.selections);
  expect(data.sourceGroups.reduce((sum, group) => sum + group.companies, 0)).toBe(data.companies);
  expect(data.annualCtcSelections + data.undisclosedSelections).toBe(data.selections);
  expect(data.undisclosedSelections).toBe(23);
  expect(data.explicitInternships).toBe(5);
  expect(data.topRecruiters.some((company) => company.name === 'HCL Technologies')).toBe(false);
});

test('separates company tiers from individual package tiers and keeps TCS in mass hiring', () => {
  const without = placementAnalytics(false);
  const withTcs = placementAnalytics(true);
  expect(without.companyBands.map((band) => band.companies)).toEqual([8, 26, 25, 2, 8]);
  expect(without.bands.map((band) => band.selections)).toEqual([17, 64, 103, 13, 23]);
  expect(withTcs.bands.map((band) => band.selections)).toEqual([17, 66, 282, 58, 23]);
  expect(withTcs.massCompanies).toBe(1);
  expect(without.topRecruiters[0]).toEqual({ name: 'Infosys', selections: 45 });
  expect(withTcs.topRecruiters[0]).toEqual({ name: 'TCS', selections: 226 });
});
