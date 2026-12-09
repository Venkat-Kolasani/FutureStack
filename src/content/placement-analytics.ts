import { PLACEMENT_COMPANIES, countedSelections, type PlacementCompany, type PlacementOffer } from './placements';

export const PLACEMENT_TIER_SOURCE = 'https://www.srmap.edu.in/news/first-private-university-to-achieve-twin-foreign-placement-in-maiden-batch/';

export const PACKAGE_BANDS = [
  { key: 'marquee', label: 'Marquee', range: '₹20 LPA and above' },
  { key: 'superDream', label: 'Super Dream', range: '₹10 to below ₹20 LPA' },
  { key: 'dream', label: 'Dream', range: '₹5 to below ₹10 LPA' },
  { key: 'regular', label: 'Regular / other', range: 'Below ₹5 LPA' },
  { key: 'crossBand', label: 'Ranges crossing tiers', range: 'Cannot assign one tier' },
  { key: 'undisclosed', label: 'Annual CTC undisclosed', range: 'Includes stipends and internships' },
] as const;

export type PackageBand = typeof PACKAGE_BANDS[number]['key'];

export function packageBand(offer: PlacementOffer): PackageBand {
  if (offer.minLpa === undefined || offer.maxLpa === undefined) return 'undisclosed';
  const tier = (lpa: number): PackageBand => lpa >= 20 ? 'marquee' : lpa >= 10 ? 'superDream' : lpa >= 5 ? 'dream' : 'regular';
  return tier(offer.minLpa) === tier(offer.maxLpa) ? tier(offer.minLpa) : 'crossBand';
}

export function companyBand(company: PlacementCompany): PackageBand {
  const highestOffer = [...company.offers].filter((offer) => offer.maxLpa !== undefined)
    .sort((a, b) => b.maxLpa! - a.maxLpa!)[0];
  return highestOffer ? packageBand(highestOffer) : 'undisclosed';
}

export function placementAnalytics(includeMassHiring: boolean) {
  const companies = PLACEMENT_COMPANIES.filter((company) => !company.provisional && (includeMassHiring || company.group !== 'Mass recruitment'));
  const offers = companies.flatMap((company) => company.offers);
  const selections = companies.reduce((sum, company) => sum + countedSelections(company), 0);
  const bands = PACKAGE_BANDS.map((band) => ({
    ...band,
    selections: offers.filter((offer) => packageBand(offer) === band.key).reduce((sum, offer) => sum + offer.count, 0),
  }));
  // Recruiter categories are exclusive; TCS stays in mass hiring, not a salary tier.
  const companyBands = PACKAGE_BANDS.map((band) => ({
    ...band,
    companies: companies.filter((company) => company.group !== 'Mass recruitment' && companyBand(company) === band.key).length,
  }));
  const massCompanies = companies.filter((company) => company.group === 'Mass recruitment').length;
  const sourceGroups = ['Higher packages', 'Other companies', 'CTC undisclosed', 'Mass recruitment'].map((group) => ({
    group,
    companies: companies.filter((company) => company.group === group).length,
    selections: companies.filter((company) => company.group === group).reduce((sum, company) => sum + countedSelections(company), 0),
  }));
  return {
    companies: companies.length, selections, bands, companyBands, massCompanies, sourceGroups,
    annualCtcSelections: offers.filter((offer) => offer.maxLpa !== undefined).reduce((sum, offer) => sum + offer.count, 0),
    undisclosedSelections: offers.filter((offer) => offer.maxLpa === undefined).reduce((sum, offer) => sum + offer.count, 0),
    explicitInternships: offers.filter((offer) => offer.kind === 'internship').reduce((sum, offer) => sum + offer.count, 0),
    topRecruiters: [...companies].sort((a, b) => countedSelections(b) - countedSelections(a)).slice(0, 8)
      .map((company) => ({ name: company.name, selections: countedSelections(company) })),
  };
}
