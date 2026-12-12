'use client';

import { useMemo, useState } from 'react';
import { FiArrowUpRight, FiSearch, FiX } from 'react-icons/fi';
import { PLACEMENT_COMPANIES, countedSelections, highestCtc, selectionCount } from '@/content/placements';
import { companySlug } from '@/content/placement-seo';
import styles from './placements.module.css';

const groups = ['All companies', 'Higher packages', 'Other companies', 'CTC undisclosed', 'Mass recruitment'];

function normalizeSearch(value: string) {
  return value.toLowerCase().replace(/[‘’]/g, "'").replace(/[–—]/g, '-');
}

export default function PlacementDirectory() {
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState('All companies');
  const [sort, setSort] = useState('source');
  const companies = useMemo(() => {
    const search = normalizeSearch(query.trim());
    const filtered = PLACEMENT_COMPANIES.filter((company) => (
      (group === 'All companies' || company.group === group)
      && normalizeSearch(`${company.name} ${company.note ?? ''} ${company.offers.map((offer) => offer.label).join(' ')}`).includes(search)
    ));
    if (sort === 'ctc') filtered.sort((a, b) => highestCtc(b) - highestCtc(a));
    if (sort === 'selections') filtered.sort((a, b) => countedSelections(b) - countedSelections(a));
    if (sort === 'name') filtered.sort((a, b) => a.name.localeCompare(b.name));
    return filtered;
  }, [query, group, sort]);

  function reset() { setQuery(''); setGroup('All companies'); setSort('source'); }

  return <section id="companies" className={styles.directory} aria-labelledby="directory-title">
    <div className={styles.sectionHeading}>
      <div><p className={styles.eyebrow}>THE FULL PICTURE</p><h2 id="directory-title">Find your next ambition.</h2></div>
      <p>Every company. Every reported package.<br />One place to explore what’s possible.</p>
    </div>
    <div className={styles.filters}>
      <label className={styles.search}><FiSearch aria-hidden="true" /><span className={styles.srOnly}>Search companies or notes</span>
        <input type="search" placeholder="Search a company, role note, or package…" value={query} onChange={(event) => setQuery(event.target.value)} />
      </label>
      <label className={styles.sort}>Sort by<select value={sort} onChange={(event) => setSort(event.target.value)}>
        <option value="source">Source order</option><option value="ctc">Highest reported CTC</option><option value="selections">Most selections</option><option value="name">Company A–Z</option>
      </select></label>
    </div>
    <div className={styles.tabs} role="group" aria-label="Company category">
      {groups.map((name) => <button key={name} type="button" aria-pressed={name === group} onClick={() => setGroup(name)}>{name}</button>)}
    </div>
    <div className={styles.resultsMeta}><p role="status">Showing {companies.length} of {PLACEMENT_COMPANIES.length} companies</p>
      {(query || group !== 'All companies' || sort !== 'source') && <button type="button" onClick={reset}>Reset filters <FiX aria-hidden="true" /></button>}
    </div>
    <div className={styles.tableWrap} role="region" aria-label="Company packages and selections" tabIndex={0}>
      <table className={styles.table}>
        <caption className={styles.srOnly}>SRM AP 2027 company-wise selections, packages, and stipends. One student can appear under more than one company.</caption>
        <thead><tr><th scope="col">Company</th><th scope="col">Reported package / selections</th><th scope="col">Total selections</th></tr></thead>
        <tbody>{companies.map((company) => <tr key={company.name} id={companySlug(company.name)}>
          <th scope="row"><div className={styles.companyCell}><span className={styles.monogram} aria-hidden="true">{company.name.replace(/[^a-zA-Z0-9]/g, '').slice(0, 2)}</span><div>
            {company.website ? <a href={company.website} target="_blank" rel="noopener noreferrer">{company.name}<FiArrowUpRight aria-hidden="true" /><span className={styles.srOnly}> (company website, opens in a new tab)</span></a> : <span className={styles.companyName}>{company.name}</span>}
            <span className={styles.category}>{company.group}</span>
          </div></div>{company.note && <p className={styles.companyNote}>{company.note}</p>}</th>
          <td><ul className={styles.offers}>{company.offers.map((offer) => <li key={offer.label}>
            <span className={offer.maxLpa ? styles.package : styles.undisclosed}>{offer.label}</span><span>× {offer.count}</span>
          </li>)}</ul></td>
          <td className={styles.total}>{selectionCount(company)}<span>{company.provisional ? 'provisional · excluded' : 'reported'}</span></td>
        </tr>)}</tbody>
      </table>
    </div>
    {companies.length === 0 && <div className={styles.empty}><FiSearch aria-hidden="true" /><h3>No companies found</h3><p>Try another name or clear your filters to explore the full list.</p><button type="button" className={styles.secondary} onClick={reset}>Clear filters</button></div>}
    <p className={styles.tableFoot}>LPA = lakh rupees per annum. Monthly stipends are not annual CTC. Company links are for exploration, not live job listings or endorsements.</p>
  </section>;
}
