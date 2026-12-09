import { PLACEMENT_COMPANIES, PLACEMENT_SUMMARY, highestCtc, selectionCount } from './placements';

describe('supplied SRM AP community snapshot', () => {
  it('preserves company coverage and reported selection totals without inventing unique students', () => {
    expect(PLACEMENT_SUMMARY).toEqual({ companies: 69, selections: 681, highestLpa: 48 });
    expect(new Set(PLACEMENT_COMPANIES.map((company) => company.name)).size).toBe(69);
    const totals = Object.fromEntries(['Higher packages', 'Other companies', 'CTC undisclosed', 'Mass recruitment'].map((group) => [
      group, PLACEMENT_COMPANIES.filter((company) => company.group === group).reduce((sum, company) => sum + selectionCount(company), 0),
    ]));
    expect(totals).toEqual({ 'Higher packages': 109, 'Other companies': 88, 'CTC undisclosed': 17, 'Mass recruitment': 467 });
  });

  it('retains each mass-recruitment package band and the separate Infosys campaign', () => {
    const tcs = PLACEMENT_COMPANIES.find((company) => company.name === 'TCS')!;
    expect(tcs.offers.map(({ label, count }) => ({ label, count }))).toEqual([
      { label: '3.46 LPA', count: 45 }, { label: '7.09 LPA', count: 106 }, { label: '9.09 LPA', count: 75 },
    ]);
    const infosys = PLACEMENT_COMPANIES.find((company) => company.name === 'Infosys')!;
    expect(infosys.offers.filter((offer) => offer.label.includes('HackWithInfy')).map((offer) => offer.count)).toEqual([4, 6]);
  });

  it('does not convert monthly stipends, pending PPOs or unknown CTC to annual packages', () => {
    const autodesk = PLACEMENT_COMPANIES.find((company) => company.name === 'Autodesk')!;
    expect(autodesk.offers[1]).toEqual({ label: '₹55,000/month · CTC unconfirmed', count: 2, kind: 'undisclosed' });
    expect(highestCtc(autodesk)).toBe(40);
    const bny = PLACEMENT_COMPANIES.find((company) => company.name === 'BNY Mellon')!;
    expect(bny.offers[0].label).toBe('PPO not received');
    expect(highestCtc(bny)).toBe(0);
    expect(PLACEMENT_COMPANIES.find((company) => company.name === 'Flipkart')?.offers[0].kind).toBe('internship');
  });
});
