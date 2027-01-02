export type PlacementOffer = {
  label: string;
  count: number;
  minLpa?: number;
  maxLpa?: number;
  kind?: 'internship' | 'undisclosed';
};

export type PlacementCompany = {
  name: string;
  website?: string;
  group: 'Higher packages' | 'Other companies' | 'CTC undisclosed' | 'Mass recruitment';
  offers: PlacementOffer[];
  note?: string;
  provisional?: boolean;
};

export const PLACEMENT_PATH = '/srm-ap-placements';
export const SNAPSHOT_PUBLISHED = '2026-12-09';
export const DATA_CHECKED = '2026-12-31';
export const APPROX_STUDENTS_IN_PLACEMENTS = 1200;
export const COMMUNITY_URL = 'https://www.reddit.com/r/SRMUAP/s/E5J7ofHW9H';

const annual = (label: string, count: number, minLpa: number, maxLpa = minLpa): PlacementOffer => ({
  label, count, minLpa, maxLpa,
});
const undisclosed = (label: string, count: number, kind: 'internship' | 'undisclosed' = 'undisclosed'): PlacementOffer => ({
  label, count, kind,
});

// Checked against the SRM AP placement cell's 2027 result announcements, including additional and PPO
// results and the TCS/HCL result sheets. Counts are selections: a student with two offers counts twice.
export const PLACEMENT_COMPANIES: PlacementCompany[] = [
  { name: 'Amazon', website: 'https://www.amazon.jobs/', group: 'Higher packages', offers: [annual('42–48 LPA · ₹1,30,000/month stipend', 3, 42, 48), annual('46 LPA · ₹1,30,000/month stipend', 2, 46)] },
  { name: 'PayPal', website: 'https://www.paypal.com/', group: 'Higher packages', offers: [annual('44 LPA · PPO after summer internship (₹1,00,000/month stipend)', 1, 44)], note: 'PPO after a summer internship.' },
  { name: 'Visa', website: 'https://www.visa.com/', group: 'Higher packages', offers: [annual('35.58 LPA · ₹90,000/month stipend', 1, 35.58)], note: 'Off-campus opportunity: announced by the placement cell, but not offered through the placement portal.' },
  { name: 'Autodesk', website: 'https://www.autodesk.com/', group: 'Higher packages', offers: [annual('40 LPA · ₹65,000/month stipend', 2, 40), undisclosed('₹55,000/month stipend · CTC to be informed', 2)] },
  { name: 'Moneyview', website: 'https://moneyview.in/', group: 'Higher packages', offers: [annual('33.5 LPA · ₹40,000 stipend (period not stated)', 1, 33.5), annual('23.5 LPA · ₹40,000/month stipend', 3, 23.5)] },
  { name: 'Atlan', website: 'https://atlan.com/', group: 'Higher packages', offers: [annual('21 LPA · ₹50,000/month stipend', 1, 21)], note: 'Off-campus opportunity: announced by the placement cell, but not offered through the placement portal.' },
  { name: 'TechLadder.ai', group: 'Higher packages', offers: [annual('20 LPA · ₹60,000/month stipend', 1, 20)], note: 'Off-campus opportunity: announced by the placement cell, but not offered through the placement portal.' },
  { name: 'Scaler', website: 'https://www.scaler.com/', group: 'Higher packages', offers: [annual('15–20 LPA · ₹60,000/month stipend', 1, 15, 20)] },
  { name: 'HPE', website: 'https://www.hpe.com/', group: 'Higher packages', offers: [annual('17.5 LPA · ₹40,000/month stipend', 14, 17.5), annual('8 LPA · ₹30,000/month stipend', 1, 8)] },
  { name: 'Recrivio', group: 'Higher packages', offers: [annual('17.5 LPA · ₹20,000–30,000/month stipend', 1, 17.5)] },
  { name: 'Growth Jockey', website: 'https://www.growthjockey.com/', group: 'Higher packages', offers: [annual('17 LPA · ₹35,000/month stipend', 1, 17)] },
  { name: 'Tredence', website: 'https://www.tredence.com/', group: 'Higher packages', offers: [annual('14.5 LPA', 1, 14.5)] },
  { name: 'ZoomInfo Technologies India', website: 'https://www.zoominfo.com/', group: 'Higher packages', offers: [annual('12 LPA · ₹45,000/month stipend', 1, 12)] },
  { name: 'Toshiba', website: 'https://www.global.toshiba/', group: 'Higher packages', offers: [annual('10.5 LPA · ₹40,000/month stipend', 2, 10.5)] },
  { name: 'IBM India', website: 'https://www.ibm.com/in-en', group: 'Higher packages', offers: [annual('10.75 LPA · ₹30,000/month stipend', 4, 10.75), annual('4.5 LPA', 18, 4.5)], note: 'Earlier 10.75 LPA drive was women-only; separate 4.5 LPA result announced in December.' },
  { name: 'Seagate Technology', website: 'https://www.seagate.com/', group: 'Higher packages', offers: [annual('10.5–12 LPA · ₹30,000/month stipend', 1, 10.5, 12), annual('10–12 LPA · ₹30,000/month stipend', 1, 10, 12), annual('10–12 LPA', 1, 10, 12)] },
  { name: 'Infosys', website: 'https://www.infosys.com/', group: 'Higher packages', offers: [annual('11 LPA', 5, 11), annual('7 LPA', 30, 7), annual('11 LPA · HackWithInfy', 4, 11), annual('7 LPA · HackWithInfy', 6, 7)], note: 'Includes the separate HackWithInfy results; 2 students appear in both lists.' },
  { name: 'Algo University', website: 'https://www.algouniversity.com/', group: 'Higher packages', offers: [annual('10–22 LPA · ₹30,000/month stipend', 2, 10, 22), annual('10–20 LPA · ₹30,000/month stipend', 1, 10, 20)] },
  { name: 'Versa Networks', website: 'https://versa-networks.com/', group: 'Higher packages', offers: [annual('11.74 LPA · ₹30,000/month stipend', 4, 11.74)] },
  { name: 'Fidelity Investments', website: 'https://www.fidelity.com/', group: 'Higher packages', offers: [annual('12 LPA · PPO after summer internship (₹40,000/month stipend)', 1, 12), undisclosed('Summer internship · ₹40,000/month stipend · no PPO announced', 1, 'internship')], note: 'Two summer interns; one received a PPO.' },
  { name: 'PharmEasy', website: 'https://pharmeasy.in/', group: 'Higher packages', offers: [annual('10–12 LPA · ₹30,000/month stipend', 2, 10, 12)] },
  { name: 'Broadridge', website: 'https://www.broadridge.com/', group: 'Higher packages', offers: [annual('10 LPA · ₹30,000/month stipend', 4, 10)] },
  { name: 'Oogway Labs', website: 'https://oogwaylabs.com/', group: 'Higher packages', offers: [annual('12 LPA', 2, 12)] },
  { name: '7-Eleven GSC', website: 'https://www.7-eleven.com/', group: 'Higher packages', offers: [annual('12 LPA · ₹30,000/month stipend', 1, 12)] },
  { name: 'Bajaj Finserv Health', website: 'https://www.bajajfinservhealth.in/', group: 'Higher packages', offers: [annual('12 LPA · ₹35,000–44,000/month stipend', 1, 12)] },
  { name: 'Swym Corp', website: 'https://swym.it/', group: 'Higher packages', offers: [annual('15 LPA + ESOPs · ₹40,000/month stipend', 1, 15)], note: 'ESOP value is not specified.' },
  { name: 'RockEd', website: 'https://www.rocked.us/', group: 'Higher packages', offers: [annual('13 LPA · ₹50,000/month stipend', 1, 13), annual('8 LPA · ₹35,000/month stipend', 1, 8)] },
  { name: 'Wabtec Corporation', website: 'https://www.wabteccorp.com/', group: 'Higher packages', offers: [annual('9–12 LPA · ₹30,000/month stipend', 1, 9, 12)] },
  { name: 'Hadron Global Business Solutions', group: 'Higher packages', offers: [annual('10–12 LPA · ₹35,000/month stipend', 1, 10, 12)], note: 'Off-campus opportunity: announced by the placement cell, but not offered through the placement portal.' },
  { name: 'FLAM.AI', website: 'https://flamapp.ai/', group: 'Higher packages', offers: [annual('10–12 LPA · ₹35,000/month stipend', 1, 10, 12)] },
  { name: 'MUFG Global Services', website: 'https://www.mufg.com/', group: 'Higher packages', offers: [annual('20 LPA · ₹65,000/month stipend', 3, 20)] },
  { name: 'IDFC First Bank', website: 'https://www.idfcfirstbank.com/', group: 'Higher packages', offers: [annual('18 LPA · ₹40,000/month stipend', 2, 18)] },
  { name: 'Nasdaq', website: 'https://www.nasdaq.com/', group: 'Higher packages', offers: [annual('12 LPA · ₹50,000/month stipend', 1, 12)] },
  { name: 'Reachinbox.ai', website: 'https://reachinbox.ai/', group: 'Higher packages', offers: [annual('10 LPA · ₹30,000/month stipend', 1, 10)] },
  { name: 'AB InBev GCC India', website: 'https://www.ab-inbev.com/', group: 'Higher packages', offers: [annual('12.12 LPA · ₹40,000/month stipend', 8, 12.12)], note: 'GAC and Command Center roles.' },
  { name: 'Philips', website: 'https://www.philips.com/', group: 'Higher packages', offers: [annual('14.5 LPA · ₹45,000/month stipend', 1, 14.5)] },
  { name: 'KPIT Technologies', website: 'https://www.kpit.com/', group: 'Other companies', offers: [annual('4.5 LPA · ₹20,000/month stipend', 9, 4.5)] },
  { name: 'Zenus Group', group: 'Other companies', offers: [annual('5–7 LPA · ₹17,000/month stipend', 10, 5, 7)] },
  { name: 'Supervity.ai', website: 'https://www.supervity.ai/', group: 'Other companies', offers: [annual('6–9 LPA · ₹15,000/month stipend', 5, 6, 9)] },
  { name: 'HighRadius', website: 'https://www.highradius.com/', group: 'Other companies', offers: [annual('8 LPA · ₹22,000/month stipend', 9, 8)], note: 'Non-tech roles.' },
  { name: 'Hexaware Technologies', website: 'https://hexaware.com/', group: 'Other companies', offers: [annual('4 LPA', 3, 4)] },
  { name: 'Razorpay', website: 'https://razorpay.com/', group: 'Other companies', offers: [annual('7–9 LPA · ₹50,000/month stipend', 2, 7, 9)] },
  { name: 'Veda IIT', website: 'https://www.vedaiit.org/', group: 'Other companies', offers: [undisclosed('CTC to be informed', 9)], note: 'ECE selections.' },
  { name: 'Terminus Circuits Pvt Ltd', website: 'https://www.terminuscircuits.com/', group: 'Other companies', offers: [annual('6–8 LPA · ₹20,000/month stipend', 3, 6, 8)], note: 'ECE only.' },
  { name: 'Mozark.ai', website: 'https://mozark.ai/', group: 'Other companies', offers: [annual('7–10 LPA · ₹40,000/month stipend', 3, 7, 10)], note: 'Four students were announced; one did not take up the offer.' },
  { name: 'MathCo', website: 'https://mathco.com/', group: 'Other companies', offers: [annual('8 LPA · ₹15,000–20,000/month stipend', 1, 8)] },
  { name: 'Stratbeans Consulting', website: 'https://stratbeans.com/', group: 'Other companies', offers: [annual('6 LPA · ₹8,000/month stipend', 1, 6), annual('4.5 LPA · ₹6,000/month stipend', 1, 4.5)] },
  { name: 'Mu Sigma', website: 'https://www.mu-sigma.com/', group: 'Other companies', offers: [annual('5 LPA', 3, 5)] },
  { name: 'Navikenz', website: 'https://navikenz.com/', group: 'Other companies', offers: [annual('8 LPA · ₹25,000/month stipend', 2, 8)] },
  { name: 'Albertsons', website: 'https://www.albertsonscompanies.com/', group: 'Other companies', offers: [annual('8 LPA · ₹35,000/month stipend', 6, 8)] },
  { name: 'Frugal Testing', website: 'https://www.frugaltesting.com/', group: 'Other companies', offers: [annual('5–10 LPA · ₹15,000/month stipend', 1, 5, 10)] },
  { name: 'Pace Stock Broking', website: 'https://www.pace360.in/', group: 'Other companies', offers: [annual('6 LPA · ₹20,000/month stipend', 4, 6)] },
  { name: 'KPMG', website: 'https://kpmg.com/', group: 'Other companies', offers: [annual('5 LPA · ₹20,000/month stipend', 1, 5)] },
  { name: 'Acies Global', website: 'https://www.aciesglobal.com/', group: 'Other companies', offers: [annual('6 LPA · ₹23,800/month stipend', 1, 6)] },
  { name: 'Antbox', group: 'Other companies', offers: [annual('8.5 LPA · ₹25,000/month stipend', 1, 8.5)] },
  { name: 'Zuper', website: 'https://www.zuper.co/', group: 'Other companies', offers: [annual('5 LPA · ₹15,000/month stipend', 1, 5)] },
  { name: 'HP Inc', website: 'https://www.hp.com/', group: 'Other companies', offers: [annual('9 LPA · ₹40,000/month stipend', 3, 9)] },
  { name: 'ABB', website: 'https://global.abb/', group: 'Other companies', offers: [annual('8.8 LPA · ₹30,000/month stipend', 2, 8.8)] },
  { name: 'Atomberg', website: 'https://atomberg.com/', group: 'Other companies', offers: [annual('6 LPA · ₹20,000/month stipend', 1, 6)] },
  { name: 'Hitachi Energy', website: 'https://www.hitachienergy.com/', group: 'Other companies', offers: [annual('6.15 LPA · ₹20,000/month stipend', 1, 6.15)] },
  { name: 'Infineon Technologies', website: 'https://www.infineon.com/', group: 'Other companies', offers: [annual('8–10 LPA · ₹45,000/month stipend', 1, 8, 10)] },
  { name: 'Mycrobo', group: 'Other companies', offers: [annual('8–12 LPA · ₹15,000/month stipend', 2, 8, 12)] },
  { name: 'Mirafra Technologies', website: 'https://mirafra.com/', group: 'Other companies', offers: [annual('7 LPA · ₹15,000/month stipend', 1, 7)] },
  { name: 'Zerocode HR', group: 'Other companies', offers: [annual('9 LPA · ₹20,000–32,000/month stipend', 1, 9)] },
  { name: 'Evobi Automations', group: 'Other companies', offers: [annual('6 LPA · ₹25,000/month stipend', 1, 6)] },
  { name: 'GarudaEdge Technologies', group: 'Other companies', offers: [annual('6–12 LPA · ₹20,000–30,000/month stipend', 5, 6, 12)] },
  { name: 'Exactspace', website: 'https://exactspace.co/', group: 'Other companies', offers: [annual('7.05 LPA · ₹18,000 stipend (period not stated)', 1, 7.05)] },
  { name: 'Nyalazone Solutions', group: 'Other companies', offers: [annual('6 LPA · ₹20,000/month stipend', 1, 6)] },
  { name: 'Fidelity International', website: 'https://www.fidelityinternational.com/', group: 'CTC undisclosed', offers: [undisclosed('₹35,000/month stipend · CTC to be informed', 2)] },
  { name: "Moody’s", website: 'https://www.moodys.com/', group: 'CTC undisclosed', offers: [undisclosed('Summer internship · ₹33,000/month stipend · CTC to be informed', 2, 'internship')] },
  { name: 'BNY Mellon', website: 'https://www.bny.com/', group: 'CTC undisclosed', offers: [undisclosed('Summer internship · ₹75,000/month stipend · no PPO announced', 1, 'internship')], note: 'Summer internship; no PPO announced.' },
  { name: 'Analog Devices', website: 'https://www.analog.com/', group: 'CTC undisclosed', offers: [undisclosed('₹35,000/month stipend · CTC to be informed', 2)] },
  { name: 'HealthEdge', website: 'https://healthedge.com/', group: 'CTC undisclosed', offers: [undisclosed('Internship only · ₹35,000/month stipend', 2, 'internship')] },
  { name: 'Flipkart', website: 'https://www.flipkart.com/', group: 'CTC undisclosed', offers: [undisclosed('Summer internship · ₹75,000/month stipend · CTC to be informed', 1, 'internship')] },
  { name: 'Quantiphi', website: 'https://quantiphi.com/', group: 'CTC undisclosed', offers: [undisclosed('₹22,000/month stipend · CTC not mentioned', 1)] },
  { name: 'TCS', website: 'https://www.tcs.com/', group: 'Mass recruitment', offers: [annual('3.46 LPA · Ninja', 43, 3.46), annual('3.62 LPA · Ninja, M.Tech', 2, 3.62), annual('7.09 LPA · Digital', 102, 7.09), annual('7.39 LPA · Digital, M.Tech', 4, 7.39), annual('9.09 LPA · Prime', 73, 9.09), annual('11.59 LPA · Prime, M.Tech', 2, 11.59)] },
  { name: 'HCL Technologies', website: 'https://www.hcltech.com/', group: 'Mass recruitment', offers: [annual('3.75 LPA', 241, 3.75)], provisional: true, note: 'Provisional, not a final count. An additional hackathon round will take place; the final count will be announced afterward. Excluded from all selection totals and mass-hiring counts.' },
];

export const selectionCount = (company: PlacementCompany) => company.offers.reduce((sum, offer) => sum + offer.count, 0);
export const countedSelections = (company: PlacementCompany) => company.provisional ? 0 : selectionCount(company);
export const highestCtc = (company: PlacementCompany) => Math.max(0, ...company.offers.map((offer) => offer.maxLpa ?? 0));
// Students named in more than one company's results, counted from the private result lists; names are not published.
export const PLACEMENT_OVERLAP = {
  multipleCompanies: 64,
  tcsAndOther: 50,
  hclAndOther: 26,
};

export const PLACEMENT_SUMMARY = {
  companies: PLACEMENT_COMPANIES.length,
  selections: PLACEMENT_COMPANIES.reduce((sum, company) => sum + countedSelections(company), 0),
  selectionsExcludingMassHiring: PLACEMENT_COMPANIES.filter((company) => company.group !== 'Mass recruitment').reduce((sum, company) => sum + countedSelections(company), 0),
  massHiringSelections: PLACEMENT_COMPANIES.filter((company) => company.group === 'Mass recruitment').reduce((sum, company) => sum + countedSelections(company), 0),
  provisionalSelections: PLACEMENT_COMPANIES.filter((company) => company.provisional).reduce((sum, company) => sum + selectionCount(company), 0),
  highestLpa: Math.max(...PLACEMENT_COMPANIES.map(highestCtc)),
};
