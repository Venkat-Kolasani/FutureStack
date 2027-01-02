import { PLACEMENT_COMPANIES, PLACEMENT_SUMMARY, countedSelections, highestCtc, selectionCount } from './placements';

describe('SRM AP placement results checked against result announcements', () => {
  it('preserves company coverage and reported selection totals without inventing unique students', () => {
    expect(PLACEMENT_SUMMARY).toEqual({ companies: 77, selections: 483, selectionsExcludingMassHiring: 257, massHiringSelections: 226, provisionalSelections: 241, highestLpa: 48 });
    expect(new Set(PLACEMENT_COMPANIES.map((company) => company.name)).size).toBe(77);
    const totals = Object.fromEntries(['Higher packages', 'Other companies', 'CTC undisclosed', 'Mass recruitment'].map((group) => [
      group, PLACEMENT_COMPANIES.filter((company) => company.group === group).reduce((sum, company) => sum + countedSelections(company), 0),
    ]));
    expect(totals).toEqual({ 'Higher packages': 150, 'Other companies': 96, 'CTC undisclosed': 11, 'Mass recruitment': 226 });
  });

  it('keeps both IBM drives under the existing company with distinct packages', () => {
    const ibm = PLACEMENT_COMPANIES.filter((company) => company.name === 'IBM India');
    expect(ibm).toHaveLength(1);
    expect(ibm[0].offers.map(({ count, minLpa }) => ({ count, minLpa }))).toEqual([
      { count: 4, minLpa: 10.75 }, { count: 18, minLpa: 4.5 },
    ]);
    expect(selectionCount(ibm[0])).toBe(22);
  });

  it('includes ZoomInfo as one confirmed annual offer with a separate stipend', () => {
    const zoominfo = PLACEMENT_COMPANIES.filter((company) => company.name === 'ZoomInfo Technologies India');
    expect(zoominfo).toHaveLength(1);
    expect(zoominfo[0].offers).toEqual([{ label: '12 LPA · ₹45,000/month stipend', count: 1, minLpa: 12, maxLpa: 12 }]);
    expect(countedSelections(zoominfo[0])).toBe(1);
  });

  it('counts the new Seagate offer separately without inferring a stipend', () => {
    const seagate = PLACEMENT_COMPANIES.filter((company) => company.name === 'Seagate Technology');
    expect(seagate).toHaveLength(1);
    expect(seagate[0].offers).toContainEqual({ label: '10–12 LPA', count: 1, minLpa: 10, maxLpa: 12 });
    expect(countedSelections(seagate[0])).toBe(3);
  });

  it('counts Exactspace with the announced stipend amount and no invented period', () => {
    const exactspace = PLACEMENT_COMPANIES.filter((company) => company.name === 'Exactspace');
    expect(exactspace).toHaveLength(1);
    expect(exactspace[0].offers).toEqual([{ label: '7.05 LPA · ₹18,000 stipend (period not stated)', count: 1, minLpa: 7.05, maxLpa: 7.05 }]);
    expect(countedSelections(exactspace[0])).toBe(1);
  });

  it('keeps both Moneyview packages under the existing company', () => {
    const moneyview = PLACEMENT_COMPANIES.filter((company) => company.name === 'Moneyview');
    expect(moneyview).toHaveLength(1);
    expect(moneyview[0].offers).toEqual([
      { label: '33.5 LPA · ₹40,000 stipend (period not stated)', count: 1, minLpa: 33.5, maxLpa: 33.5 },
      { label: '23.5 LPA · ₹40,000/month stipend', count: 3, minLpa: 23.5, maxLpa: 23.5 },
    ]);
  });

  it('keeps HCL visible as provisional without adding it to any selection total', () => {
    const hcl = PLACEMENT_COMPANIES.find((company) => company.name === 'HCL Technologies')!;
    expect(hcl.provisional).toBe(true);
    expect(selectionCount(hcl)).toBe(241);
    expect(countedSelections(hcl)).toBe(0);
    expect(hcl.note).toMatch(/hackathon round will take place/);
    expect(PLACEMENT_SUMMARY.selections).toBe(PLACEMENT_SUMMARY.selectionsExcludingMassHiring + PLACEMENT_SUMMARY.massHiringSelections);
  });

  it('retains each mass-recruitment package band and the separate Infosys campaign', () => {
    const tcs = PLACEMENT_COMPANIES.find((company) => company.name === 'TCS')!;
    expect(tcs.offers.map(({ label, count }) => ({ label, count }))).toEqual([
      { label: '3.46 LPA · Ninja', count: 43 }, { label: '3.62 LPA · Ninja, M.Tech', count: 2 },
      { label: '7.09 LPA · Digital', count: 102 }, { label: '7.39 LPA · Digital, M.Tech', count: 4 },
      { label: '9.09 LPA · Prime', count: 73 }, { label: '11.59 LPA · Prime, M.Tech', count: 2 },
    ]);
    const infosys = PLACEMENT_COMPANIES.find((company) => company.name === 'Infosys')!;
    expect(infosys.offers.filter((offer) => offer.label.includes('HackWithInfy')).map((offer) => offer.count)).toEqual([4, 6]);
  });

  it('does not convert monthly stipends, pending PPOs or unknown CTC to annual packages', () => {
    const autodesk = PLACEMENT_COMPANIES.find((company) => company.name === 'Autodesk')!;
    expect(autodesk.offers[1]).toEqual({ label: '₹55,000/month stipend · CTC to be informed', count: 2, kind: 'undisclosed' });
    expect(highestCtc(autodesk)).toBe(40);
    const bny = PLACEMENT_COMPANIES.find((company) => company.name === 'BNY Mellon')!;
    expect(bny.offers[0]).toMatchObject({ label: 'Summer internship · ₹75,000/month stipend · no PPO announced', kind: 'internship' });
    expect(highestCtc(bny)).toBe(0);
    expect(PLACEMENT_COMPANIES.find((company) => company.name === 'Flipkart')?.offers[0].kind).toBe('internship');
    const fidelity = PLACEMENT_COMPANIES.find((company) => company.name === 'Fidelity Investments')!;
    expect(fidelity.offers.map(({ count, minLpa, kind }) => ({ count, minLpa, kind }))).toEqual([{ count: 1, minLpa: 12, kind: undefined }, { count: 1, minLpa: undefined, kind: 'internship' }]);
    expect(fidelity.offers[0].label).toMatch(/PPO after summer internship/);
  });
});
