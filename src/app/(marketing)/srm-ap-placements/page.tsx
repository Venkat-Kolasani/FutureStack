import type { Metadata } from 'next';
import Link from 'next/link';
import Image from 'next/image';
import { FiArrowDown, FiArrowUpRight, FiBarChart2, FiBriefcase, FiCheck, FiLayers, FiTarget } from 'react-icons/fi';
import { JsonLd } from '@/components/seo/JsonLd';
import PlacementDirectory from '@/components/placements/PlacementDirectory';
import PlacementCta from '@/components/placements/PlacementCta';
import PlacementShare from '@/components/placements/PlacementShare';
import { COMMUNITY_URL, PLACEMENT_COMPANIES, PLACEMENT_PATH, PLACEMENT_SUMMARY, SNAPSHOT_PUBLISHED, selectionCount } from '@/content/placements';
import { indexMetadata } from '@/lib/seo';
import { SITE_URL } from '@/lib/site';
import styles from '@/components/placements/placements.module.css';

const title = 'SRM AP Placement Stats 2027';
const description = 'Explore SRM AP 2027 community-reported placement packages, company-wise selections and internships. Find your next ambition with FutureStack.';
const baseMetadata = indexMetadata({ title, description, path: PLACEMENT_PATH, keywords: ['SRM AP placements 2027', 'SRMAP placement statistics', 'company-wise packages', 'FutureStack'] });
export const metadata: Metadata = {
  ...baseMetadata,
  openGraph: { ...baseMetadata.openGraph, images: [{ url: `${PLACEMENT_PATH}/share-image`, width: 1200, height: 630, alt: 'SRM AP Placement Stats 2027 — community snapshot, by FutureStack' }] },
  twitter: { ...baseMetadata.twitter, images: [`${PLACEMENT_PATH}/share-image`] },
};

const highlights = ['Amazon', 'PayPal', 'Autodesk', 'Visa'].map((name) => PLACEMENT_COMPANIES.find((company) => company.name === name)!);
const massCompanies = PLACEMENT_COMPANIES.filter((company) => company.group === 'Mass recruitment' && !company.provisional);
const provisionalCompanies = PLACEMENT_COMPANIES.filter((company) => company.provisional);

export default function PlacementsPage() {
  return <div className={styles.page}>
    <JsonLd data={{ '@context': 'https://schema.org', '@type': 'WebPage', name: title, description, url: `${SITE_URL}${PLACEMENT_PATH}`, datePublished: SNAPSHOT_PUBLISHED, isAccessibleForFree: true }} />
    <header className={styles.header}><nav className={styles.nav} aria-label="Placement report navigation">
      <Link href="/" className={styles.brand}><span className={styles.brandMark}>F<span>↗</span></span><span>FutureTracker<small>BY FUTURESTACK</small></span></Link>
      <div className={styles.navLinks}><a href="#companies">Explore companies</a><Link href="/#features">The workspace <FiArrowUpRight aria-hidden="true" /></Link></div>
      <Link href="#your-next-chapter" className={styles.navCta}>Start your journey <FiArrowUpRight aria-hidden="true" /></Link>
    </nav></header>
    <main id="main-content">
      <section className={styles.hero} aria-labelledby="placement-title"><div className={styles.heroInner}>
        <div className={styles.heroCopy}>
          <div className={styles.edition}><span /> THE CAMPUS EDIT <span className={styles.editionDivider}>/</span> CLASS OF 2027</div>
          <h1 id="placement-title">SRM AP<br />Placement <em>Stats.</em></h1>
          <p className={styles.heroLead}>Big ambitions.<br />A clearer picture of what’s next.</p>
          <p className={styles.heroDescription}>Explore the companies, packages, and possibilities in the SRM AP 2027 placement season. Your next chapter starts with a little perspective.</p>
          <div className={styles.heroActions}><a href="#companies" className={styles.primary}>Explore the stats <FiArrowDown aria-hidden="true" /></a><PlacementShare /></div>
          <p className={styles.snapshotLabel}>7th semester completed · Community-reported snapshot</p>
        </div>
        <div className={styles.heroArt}><Image src="/placement-path.svg" alt="Illustration of a career path rising through application, interview, and offer milestones" width={600} height={570} priority /><span className={styles.artCaption}>YOUR FUTURE ISN’T A SPREADSHEET.</span></div>
      </div></section>

      <div className={styles.wrap}>
        <section className={styles.stats} aria-label="Snapshot at a glance">
          <div><span className={styles.statIndex}>01 / THE OPPORTUNITIES</span><strong>{PLACEMENT_SUMMARY.companies}<span> companies</span></strong><p>Named in the snapshot, including provisional HCL</p></div>
          <div><span className={styles.statIndex}>02 / THE SELECTIONS</span><strong>{PLACEMENT_SUMMARY.selections}<span> reported</span></strong><p>Excludes HCL. Includes internships; not unique students.</p></div>
          <div><span className={styles.statIndex}>03 / THE UPPER RANGE</span><strong>₹{PLACEMENT_SUMMARY.highestLpa}<span> LPA</span></strong><p>Top end of Amazon’s reported 42–48 LPA</p></div>
        </section>
        <aside className={styles.sourceNotice}><span className={styles.noticeMark}>i</span><p><strong>A community snapshot, not an official placement report.</strong> Figures are supplied from a community list attributed to <a href={COMMUNITY_URL} target="_blank" rel="noopener noreferrer">r/SRMUAP <FiArrowUpRight aria-hidden="true" /></a> and have not been independently verified. Selections may overlap; internships, tentative PPOs, and possible off-campus offers are included. <a href="#about-data">Read the data notes ↓</a></p></aside>

        <section className={styles.countBreakdown} aria-labelledby="count-breakdown-title">
          <div className={styles.sectionHeading}><div><p className={styles.eyebrow}>THE COUNT, CLEARLY</p><h2 id="count-breakdown-title">With mass hiring. Without the guesswork.</h2></div></div>
          <dl className={styles.totalGrid}>
            <div><dt>Excluding mass hiring</dt><dd>{PLACEMENT_SUMMARY.selectionsExcludingMassHiring}</dd><p>Reported selections outside mass recruitment.</p></div>
            <div><dt>Mass hiring included in totals</dt><dd>{PLACEMENT_SUMMARY.massHiringSelections}</dd><p>TCS only. HCL is not counted.</p></div>
            <div><dt>Including mass hiring</dt><dd>{PLACEMENT_SUMMARY.selections}</dd><p>{PLACEMENT_SUMMARY.selectionsExcludingMassHiring} + {PLACEMENT_SUMMARY.massHiringSelections} reported selections; HCL excluded.</p></div>
          </dl>
          <p className={styles.countFoot}>These are reported selections, including internships—not unique placed students. HCL’s {PLACEMENT_SUMMARY.provisionalSelections} provisional selections are separate and excluded from every total.</p>
        </section>

        <section className={styles.highlights} aria-labelledby="highlights-title">
          <div className={styles.sectionHeading}><div><p className={styles.eyebrow}>A LITTLE INSPIRATION</p><h2 id="highlights-title">Big names. Bigger possibilities.</h2></div><a href="#companies" className={styles.textLink}>See all companies <FiArrowUpRight aria-hidden="true" /></a></div>
          <div className={styles.highlightGrid}>{highlights.map((company, index) => <a key={company.name} href={company.website} target="_blank" rel="noopener noreferrer" className={styles.highlightCard}>
            <div className={styles.highlightTop}><span>0{index + 1}</span><FiArrowUpRight aria-hidden="true" /></div>
            <h3 className={styles.wordmark}>{company.name}<span className={styles.wordmarkLine} /></h3>
            <div className={styles.highlightPackage}>{company.offers[0].label}</div><p>{selectionCount(company)} reported selections</p>
            <span className={styles.highlightNote}>{company.name === 'Autodesk' ? '2 annual CTC + 2 monthly stipend entries' : company.name === 'PayPal' ? 'PPO confirmed in source' : company.name === 'Visa' ? 'Possibly off-campus; unconfirmed' : 'Two reported package bands'}</span>
            <span className={styles.srOnly}>Visit {company.name} website (opens in a new tab)</span>
          </a>)}</div>
        </section>

        <section className={styles.promo} id="your-next-chapter" aria-labelledby="promo-title">
          <div><p className={styles.eyebrow}>MEET YOUR CAREER WORKSPACE · FUTURESTACK</p><h2 id="promo-title">Their stats are in.<br /><em>Your story is next.</em></h2><p>Meet FutureTracker, the free career workspace by FutureStack. Turn “I should apply” into a plan: track internships, prepare for each interview round, and keep hackathon deadlines in sight.</p><div className={styles.promoChecks}><span><FiCheck aria-hidden="true" /> One application pipeline</span><span><FiCheck aria-hidden="true" /> Prep that stays with the role</span><span><FiCheck aria-hidden="true" /> Less spreadsheet chaos</span></div><PlacementCta /><Link href="/#features" className={styles.promoLearn}>See what’s inside <FiArrowUpRight aria-hidden="true" /></Link></div>
          <div className={styles.workspace} aria-label="Illustrative FutureStack application workflow"><div className={styles.workspaceTop}><span className={styles.brandMark}>F↗</span><strong>Your next chapter</strong><span>WORKSPACE PREVIEW</span></div><div className={styles.workspaceColumns}>{[{ icon: FiBriefcase, title: 'Wishlist', company: 'Find your fit', detail: 'Save roles worth exploring', tag: 'A little ambition' }, { icon: FiLayers, title: 'In progress', company: 'Make your move', detail: 'Track every interview round', tag: 'A little preparation' }, { icon: FiTarget, title: 'Your goal', company: 'Own your journey', detail: 'See your progress clearly', tag: 'A lot of possibility' }].map((item) => <div key={item.title}><span className={styles.columnTitle}>{item.title}</span><div className={styles.workspaceCard}><item.icon aria-hidden="true" /><strong>{item.company}</strong><p>{item.detail}</p><small>{item.tag}</small></div></div>)}</div><p className={styles.workspaceFoot}><FiBarChart2 aria-hidden="true" /> Your applications. Your preparation. Your momentum.</p></div>
        </section>

        <section className={styles.massSection} aria-labelledby="mass-title"><div><p className={styles.eyebrow}>THE BIGGER PICTURE</p><h2 id="mass-title">Opportunity at scale.</h2><p>TCS accounts for the {PLACEMENT_SUMMARY.massHiringSelections} mass-hiring selections included in the totals. HCL is shown separately as provisional, not added to the mass-hiring count or the overall total.</p></div><div className={styles.massCards}>{massCompanies.map((company) => <article key={company.name}><div className={styles.massTitle}><h3>{company.name}</h3><span>{selectionCount(company)} selections</span></div>{company.offers.map((offer) => <div key={offer.label} className={styles.barRow}><span>{offer.label}</span><div><span style={{ width: `${offer.count / selectionCount(company) * 100}%` }} /></div><strong>{offer.count}</strong></div>)}{company.note && <p>{company.note}</p>}</article>)}
          {provisionalCompanies.map((company) => <aside key={company.name} className={styles.pendingCount} aria-label={`${company.name} provisional count`}><p className={styles.eyebrow}>NOT FINAL · EXCLUDED FROM TOTALS</p><h3>{company.name}</h3><strong>{selectionCount(company)} <span>provisional selections</span></strong><p>Reported package: {company.offers[0].label}.</p><p>{company.note}</p></aside>)}
        </div></section>

        <PlacementDirectory />

        <section className={styles.dataNotes} id="about-data" aria-labelledby="data-title"><div><p className={styles.eyebrow}>CONTEXT MATTERS</p><h2 id="data-title">Read the numbers,<br />not between the lines.</h2><a href={COMMUNITY_URL} target="_blank" rel="noopener noreferrer" className={styles.textLink}>Visit the original Reddit post <FiArrowUpRight aria-hidden="true" /></a></div><div>
          <h3>Where this comes from</h3><p>A user-supplied “SRMAP 2027 Placements – Company-wise Statistics” list, marked “7th Semester Completed,” attributed to r/SRMUAP. The source link points to the original Reddit post supplied by the contributor; its publication date and figures have not been independently verified. Published here on 9 December 2026. This is a static snapshot, not a live feed or university announcement.</p>
          <h3>What the totals mean</h3><p>HCL’s provisional figure is excluded from every selection total and mass-hiring count. The remaining entries add up to {PLACEMENT_SUMMARY.selectionsExcludingMassHiring} selections excluding mass hiring, or {PLACEMENT_SUMMARY.selections} including TCS’s {PLACEMENT_SUMMARY.massHiringSelections}. These include internships and tentative outcomes; one student may have several selections. Infosys includes the separately listed HackWithInfy rounds; any overlap is unknown. No unique-student placement rate, average, or median can be established from this data.</p>
          <h3>What’s still uncertain</h3><p>Possible off-campus selections, unconfirmed CTC, role restrictions, and PPO status are retained beside each company. BNY Mellon’s PPO is not received. Autodesk’s ₹55,000/month is not treated as annual CTC. ESOPs are not valued. HCL’s count is not final: an additional hackathon round will take place, and the final count will be announced afterward.</p>
          <h3>Independent, by students’ side</h3><p>FutureStack is not affiliated with SRM University AP, Reddit, or the listed companies. Company names identify the reported employers; links do not imply partnerships. Verify details with the university placement cell or employer before making decisions.</p>
        </div></section>
        <section className={styles.finalCta}><p className={styles.eyebrow}>LESS GUESSWORK. MORE MOMENTUM.</p><h2>Don’t just follow the stats.<br /><em>Build your own story.</em></h2><p>Give your applications, interviews, and next big idea a place to grow.</p><PlacementCta /></section>
      </div>
    </main>
    <footer className={styles.footer}><Link href="/" className={styles.brand}>FutureTracker <span>BY FUTURESTACK</span></Link><p>A little clarity for your next chapter.</p><div><Link href="/about">About</Link><Link href="/privacy">Privacy</Link><a href="#placement-title">Back to top ↑</a></div></footer>
  </div>;
}
