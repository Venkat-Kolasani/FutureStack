import type { Metadata } from 'next';
import Link from 'next/link';
import Image from 'next/image';
import { FiArrowDown, FiArrowUpRight, FiBarChart2, FiBriefcase, FiCheck, FiLayers, FiTarget } from 'react-icons/fi';
import { JsonLd } from '@/components/seo/JsonLd';
import DomainMigrationNotice from '@/components/common/DomainMigrationNotice';
import PlacementDirectory from '@/components/placements/PlacementDirectory';
import PlacementAnalytics from '@/components/placements/PlacementAnalytics';
import PlacementCta from '@/components/placements/PlacementCta';
import PlacementShare from '@/components/placements/PlacementShare';
import { APPROX_STUDENTS_IN_PLACEMENTS, COMMUNITY_URL, PLACEMENT_COMPANIES, PLACEMENT_PATH, PLACEMENT_SUMMARY, selectionCount } from '@/content/placements';
import { PLACEMENT_DATA_PATHS, PLACEMENT_DESCRIPTION, PLACEMENT_TITLE, placementFaq, placementJsonLd } from '@/content/placement-seo';
import { GUIDES } from '@/content/guides';
import { indexMetadata } from '@/lib/seo';
import styles from '@/components/placements/placements.module.css';
import { placementAnalytics } from '@/content/placement-analytics';

const baseMetadata = indexMetadata({ title: PLACEMENT_TITLE, description: PLACEMENT_DESCRIPTION, path: PLACEMENT_PATH, keywords: ['SRM AP placements 2027', 'SRM AP placement statistics', 'SRMAP highest package', 'SRM University AP placements', 'SRM AP TCS HCL selections', 'company-wise packages', 'FutureTracker'] });
export const metadata: Metadata = {
  ...baseMetadata,
  alternates: { ...baseMetadata.alternates, types: { ...baseMetadata.alternates?.types, 'text/markdown': [{ url: PLACEMENT_DATA_PATHS.markdown, title: 'SRM AP Placement Tracker (Markdown)' }], 'text/csv': [{ url: PLACEMENT_DATA_PATHS.csv, title: 'SRM AP placement data (CSV)' }], 'application/json': [{ url: PLACEMENT_DATA_PATHS.json, title: 'SRM AP placement data (JSON)' }] } },
  openGraph: { ...baseMetadata.openGraph, images: [{ url: `${PLACEMENT_PATH}/share-image`, width: 1200, height: 630, alt: 'SRM AP Placement Tracker 2027 — company-wise results, by FutureTracker' }] },
  twitter: { ...baseMetadata.twitter, images: [`${PLACEMENT_PATH}/share-image`] },
};

const tierCounts = placementAnalytics(false).bands;
const faq = placementFaq();
const highlights = ['Amazon', 'PayPal', 'Autodesk', 'Visa'].map((name) => PLACEMENT_COMPANIES.find((company) => company.name === name)!);
const massCompanies = PLACEMENT_COMPANIES.filter((company) => company.group === 'Mass recruitment' && !company.provisional);
const provisionalCompanies = PLACEMENT_COMPANIES.filter((company) => company.provisional);

export default function PlacementsPage() {
  return <div className={styles.page}>
    <JsonLd data={placementJsonLd()} />
    <header className={styles.header}><nav className={styles.nav} aria-label="Placement report navigation">
      <Link href="/" className={styles.brand}><span className={styles.brandMark}>F<span>↗</span></span><span>SRM AP Placement Tracker<small>by FutureTracker</small></span></Link>
      <div className={styles.navLinks}><a href="#analytics">The analytics</a><a href="#companies">Explore companies</a><Link href="/#features">The workspace <FiArrowUpRight aria-hidden="true" /></Link></div>
      <Link href="#your-next-chapter" className={styles.navCta}>Try FutureTracker <FiArrowUpRight aria-hidden="true" /></Link>
    </nav></header>
    <main id="main-content">
      <div className={`${styles.wrap} pt-4`}><DomainMigrationNotice surface="placement" /></div>
      <section className={styles.hero} aria-labelledby="placement-title"><div className={styles.heroInner}>
        <div className={styles.heroCopy}>
          <div className={styles.edition}><span /> PLACEMENT RESULTS <span className={styles.editionDivider}>/</span> CLASS OF 2027</div>
          <h1 id="placement-title">SRM AP<br />Placement Tracker</h1>
          <p className={styles.heroLead}>See what seniors have reported.<br />Plan your next step.</p>
          <p className={styles.heroDescription}>Explore companies, packages, stipends, and selections from the placement cell’s result announcements. A reference for juniors and students preparing for their final semester.</p>
          <div className={styles.heroActions}><a href="#analytics" className={styles.primary}>Explore the stats <FiArrowDown aria-hidden="true" /></a><PlacementShare /></div>
          <p className={styles.snapshotLabel}>7th semester completed · One semester left · Not final results</p>
        </div>
        <div className={styles.heroArt}><Image src="/placement-path.svg" alt="Illustration of a career path rising through application, interview, and offer milestones" width={600} height={570} priority /><span className={styles.artCaption}>TAKE YOUR PREPARATION ONE STEP AT A TIME.</span></div>
      </div></section>

      <div className={styles.wrap}>
        <section className={styles.stats} aria-label="Snapshot at a glance">
          <div><span className={styles.statIndex}>01 / THE OPPORTUNITIES</span><strong>{PLACEMENT_SUMMARY.companies}<span> companies</span></strong><p>Named in the results, including provisional HCL</p></div>
          <div><span className={styles.statIndex}>02 / THE SELECTIONS</span><strong>{PLACEMENT_SUMMARY.selections}<span> reported</span></strong><p>Excludes HCL. Includes internships and PPOs; not unique students.</p></div>
          <div><span className={styles.statIndex}>03 / THE UPPER RANGE</span><strong>₹{PLACEMENT_SUMMARY.highestLpa}<span> LPA</span></strong><p>Top end of Amazon’s reported 42–48 LPA</p></div>
          <div><span className={styles.statIndex}>04 / THE BATCH</span><strong>~{APPROX_STUDENTS_IN_PLACEMENTS.toLocaleString('en-IN')}<span> students</span></strong><p>Approximate number sitting for placements. One student can hold several selections, so this is not a placement rate.</p></div>
        </section>
        <aside className={styles.sourceNotice}><span className={styles.noticeMark}>i</span><p>Initial data came from a community post on <a href={COMMUNITY_URL} target="_blank" rel="noopener noreferrer">r/SRMUAP <FiArrowUpRight aria-hidden="true" /></a>, then every company, count, package, and stipend was cross-checked and updated against the SRM AP placement cell’s result emails. Counts include summer internships, PPO conversions, and four off-campus offers, and one student can appear under more than one company. Some final CTCs are still to be announced. This is not an official university report. <a href="#about-data">Read the data notes ↓</a></p></aside>

        <section className={styles.countBreakdown} aria-labelledby="count-breakdown-title">
          <div className={styles.sectionHeading}><div><p className={styles.eyebrow}>REPORTED SELECTIONS</p><h2 id="count-breakdown-title">With and without mass hiring</h2></div></div>
          <dl className={styles.totalGrid}>
            <div><dt>Excluding mass hiring</dt><dd>{PLACEMENT_SUMMARY.selectionsExcludingMassHiring}</dd><p>Reported selections outside mass recruitment.</p></div>
            <div><dt>Mass hiring included in totals</dt><dd>{PLACEMENT_SUMMARY.massHiringSelections}</dd><p>TCS only. HCL is not counted.</p></div>
            <div><dt>Including mass hiring</dt><dd>{PLACEMENT_SUMMARY.selections}</dd><p>{PLACEMENT_SUMMARY.selectionsExcludingMassHiring} + {PLACEMENT_SUMMARY.massHiringSelections} reported selections; HCL excluded.</p></div>
          </dl>
          <h3 className={styles.offerTierTitle}>Offers by tier</h3>
          <ul className={styles.offerTierGrid} aria-label="Offers by tier">
            {tierCounts.map((band) => <li key={band.key} className={band.key === 'undisclosed' ? styles.offerTierMuted : undefined}><span>{band.label}</span><strong>{band.selections}</strong><small>{band.range}</small></li>)}
            <li className={styles.offerTierMass}><span>Mass hiring</span><strong>{PLACEMENT_SUMMARY.massHiringSelections}</strong><small>TCS only; HCL excluded</small></li>
          </ul>
          <p className={styles.countFoot}>All six add up to {PLACEMENT_SUMMARY.selections}. Tiers follow SRM AP’s published thresholds; a salary range is placed in the tier of its average, so 10–22 LPA counts as Super Dream.</p>
          <p className={styles.countFoot}>These are selections, including summer internships and PPOs—not unique placed students. HCL’s {PLACEMENT_SUMMARY.provisionalSelections} provisional selections are separate and excluded from every total.</p>
        </section>

        <PlacementAnalytics />

        <section className={styles.highlights} aria-labelledby="highlights-title">
          <div className={styles.sectionHeading}><div><p className={styles.eyebrow}>FROM THE COMPANY LIST</p><h2 id="highlights-title">A few reported opportunities</h2></div><a href="#companies" className={styles.textLink}>See all companies <FiArrowUpRight aria-hidden="true" /></a></div>
          <div className={styles.highlightGrid}>{highlights.map((company, index) => <a key={company.name} href={company.website} target="_blank" rel="noopener noreferrer" className={styles.highlightCard}>
            <div className={styles.highlightTop}><span>0{index + 1}</span><FiArrowUpRight aria-hidden="true" /></div>
            <h3 className={styles.wordmark}>{company.name}<span className={styles.wordmarkLine} /></h3>
            <div className={styles.highlightPackage}>{company.offers[0].label}</div><p>{selectionCount(company)} reported selections</p>
            <span className={styles.highlightNote}>{company.name === 'Autodesk' ? '2 annual CTC + 2 monthly stipend entries' : company.name === 'PayPal' ? 'PPO after a summer internship' : company.name === 'Visa' ? 'Off-campus · ₹90,000/month stipend during the internship' : 'Two reported package bands'}</span>
            <span className={styles.srOnly}>Visit {company.name} website (opens in a new tab)</span>
          </a>)}</div>
        </section>

        <section className={styles.promo} id="your-next-chapter" aria-labelledby="promo-title">
          <div><p className={styles.eyebrow}>YOUR CAREER WORKSPACE · FUTURETRACKER</p><h2 id="promo-title">Seniors shared their results.<br />Now plan yours.</h2><p>FutureTracker is a free career workspace. Save the roles you want, keep interview preparation with each application, and see hackathon deadlines in one place.</p><div className={styles.promoChecks}><span><FiCheck aria-hidden="true" /> One application pipeline</span><span><FiCheck aria-hidden="true" /> Prep that stays with the role</span><span><FiCheck aria-hidden="true" /> Deadlines in one place</span></div><PlacementCta location="promo" /><Link href="/#features" className={styles.promoLearn}>See what’s inside <FiArrowUpRight aria-hidden="true" /></Link></div>
          <div className={styles.workspace} aria-label="Illustrative FutureTracker application workflow"><div className={styles.workspaceTop}><span className={styles.brandMark}>F↗</span><strong>Your next chapter</strong><span>WORKSPACE PREVIEW</span></div><div className={styles.workspaceColumns}>{[{ icon: FiBriefcase, title: 'Wishlist', company: 'Find your fit', detail: 'Save roles worth exploring', tag: 'A little ambition' }, { icon: FiLayers, title: 'In progress', company: 'Make your move', detail: 'Track every interview round', tag: 'A little preparation' }, { icon: FiTarget, title: 'Your goal', company: 'Own your journey', detail: 'See your progress clearly', tag: 'A lot of possibility' }].map((item) => <div key={item.title}><span className={styles.columnTitle}>{item.title}</span><div className={styles.workspaceCard}><item.icon aria-hidden="true" /><strong>{item.company}</strong><p>{item.detail}</p><small>{item.tag}</small></div></div>)}</div><p className={styles.workspaceFoot}><FiBarChart2 aria-hidden="true" /> Applications, preparation, and progress in one place.</p></div>
        </section>

        <PlacementDirectory />

        <section className={styles.massSection} aria-labelledby="mass-title">
          <div className={styles.massHeading}><div><p className={styles.eyebrow}>THE BIGGER PICTURE</p><h2 id="mass-title">Mass hiring</h2></div><p>TCS accounts for the {PLACEMENT_SUMMARY.massHiringSelections} mass-hiring selections included in the totals. HCL is shown separately as provisional, not added to the mass-hiring count or the overall total.</p></div>
          <div className={styles.massGrid}>
            {massCompanies.map((company) => <article key={company.name} className={styles.massCard}><div className={styles.massTitle}><h3>{company.name}</h3><span>{selectionCount(company)} selections</span></div>{company.offers.map((offer) => { const [pkg, ...track] = offer.label.split(' · '); return <div key={offer.label} className={styles.massRow}><span><strong>{pkg}</strong>{track.length > 0 && <small>{track.join(' · ')}</small>}</span><div><span style={{ width: `${offer.count / selectionCount(company) * 100}%` }} /></div><b>{offer.count}</b></div>; })}{company.note && <p>{company.note}</p>}</article>)}
            {provisionalCompanies.map((company) => <aside key={company.name} className={styles.pendingCount} aria-label={`${company.name} provisional count`}><p className={styles.eyebrow}>NOT FINAL · EXCLUDED FROM TOTALS</p><h3>{company.name}</h3><strong>{selectionCount(company)} <span>provisional selections</span></strong><p>Reported package: {company.offers[0].label}.</p><p>{company.note}</p></aside>)}
          </div>
        </section>

        <section className={styles.dataNotes} id="about-data" aria-labelledby="data-title"><div><p className={styles.eyebrow}>ABOUT THE DATA</p><h2 id="data-title">How to read<br />these numbers</h2></div><div>
          <h3>Where this comes from</h3><p>Initial data came from a community post on r/SRMUAP. Every company, count, package, and stipend was then cross-checked and updated against the SRM AP placement cell’s result emails for the 2027 batch, including additional results, PPO results, and the TCS and HCL result sheets. Only final results are counted, not shortlists. Student names are not published. First published on 9 December 2026 and last checked on 29 December 2026.</p>
          <h3>What the totals mean</h3><p>HCL’s provisional figure is excluded from every selection total and mass-hiring count. The remaining entries add up to {PLACEMENT_SUMMARY.selectionsExcludingMassHiring} selections excluding mass hiring, or {PLACEMENT_SUMMARY.selections} including TCS’s {PLACEMENT_SUMMARY.massHiringSelections}. They include summer internships and PPO conversions, and one student may have several selections. Infosys includes the separate HackWithInfy results; 2 students appear in both. No unique-student placement rate, average, or median can be established from this data.</p>
          <h3>What’s still uncertain</h3><p>Visa, Atlan, TechLadder.ai, and Hadron Global Business Solutions are off-campus opportunities: the placement cell announced them, but they were not offered through the placement portal. Some companies have not announced the final CTC yet; their stipend is shown instead. Summer internships without an announced PPO (Fidelity Investments, Moody’s, BNY Mellon, Flipkart) are labelled. HealthEdge’s two selections are internship-only. HCL’s count is not final: an additional hackathon round will take place, and the final count will be announced afterward.</p>
          <h3>Independent from the university</h3><p>FutureTracker is not affiliated with SRM University AP, Reddit, or the listed companies. Company names identify the reported employers; links do not imply partnerships. Verify details with the university placement cell or employer before making decisions.</p>
        </div></section>
        <section className={styles.faq} id="faq" aria-labelledby="faq-title"><div><p className={styles.eyebrow}>QUICK ANSWERS</p><h2 id="faq-title">Frequently asked questions</h2><p className={styles.faqLinks}>Get the data: <a href={PLACEMENT_DATA_PATHS.csv}>CSV</a> · <a href={PLACEMENT_DATA_PATHS.json}>JSON</a> · <a href={PLACEMENT_DATA_PATHS.markdown}>Markdown</a></p><p className={styles.faqLinks}>Guides: {GUIDES.map((guide, index) => <span key={guide.slug}>{index > 0 && ' · '}<Link href={`/guides/${guide.slug}`}>{guide.headline}</Link></span>)}</p></div><div>
          {faq.map(({ question, answer }) => <div key={question}><h3>{question}</h3><p>{answer}</p></div>)}
        </div></section>
        <section className={styles.finalCta}><p className={styles.eyebrow}>YOUR PLACEMENT PREPARATION</p><h2>Keep applying.<br />Keep getting ready.</h2><p>Use FutureTracker to organise applications, interview preparation, and deadlines in one place.</p><PlacementCta location="final" /></section>
      </div>
    </main>
    <footer className={styles.footer}><Link href="/" className={styles.brand}>SRM AP Placement Tracker <span>by FutureTracker</span></Link><p>A reference for your placement preparation.</p><div><Link href="/about">About</Link><Link href="/privacy">Privacy</Link><a href="#placement-title">Back to top ↑</a></div></footer>
  </div>;
}
