import { useId, useState } from 'react';
import { sanitizeLink } from '../lib/opportunityFields.js';

export const STATUS_OPTIONS = [
  { value: 'applied', label: 'Applied' },
  { value: 'shortlisted', label: 'Shortlisted' },
  { value: 'interviewed', label: 'Interviewed' },
  { value: 'selected', label: 'Selected' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'ghosted', label: 'Ghosted' },
];

export function dashboardUrl(category) {
  return `https://futuretracker.online${category === 'hackathon' ? '/hackathons' : '/internships'}`;
}

function SavedCard({ item, changeStatus }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const link = sanitizeLink(item.link);

  async function onChange(event) {
    setPending(true);
    setError('');
    try {
      await changeStatus(item.id, event.target.value);
    } catch (error) {
      setError(error.name === 'TimeoutError' ? 'Request timed out. Try again.' : error.message);
    } finally {
      setPending(false);
    }
  }

  return (
    <li className="saved-card">
      <article>
        <p className="field-label category-badge">{item.category === 'hackathon' ? 'Hackathon' : 'Internship'}</p>
        <h2>
          {link ? <a className="saved-title-link" href={link} target="_blank" rel="noreferrer">{item.title}</a> : item.title}
        </h2>
        <div className="card-actions">
          <select className="field-select" aria-label={`Status for ${item.title}`}
            value={item.status} onChange={onChange} disabled={pending} aria-busy={pending}>
            {STATUS_OPTIONS.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
          </select>
          <a className="btn-quiet" href={link || dashboardUrl(item.category)} target="_blank" rel="noreferrer">
            {link ? 'Open listing' : 'Open dashboard'}
          </a>
        </div>
        {error ? <p className="field-error" role="alert">{error}</p> : null}
      </article>
    </li>
  );
}

export default function SavedOpportunities({ items, loadError, reload, changeStatus }) {
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const searchId = useId();
  const term = query.trim().toLowerCase();
  const filtered = items?.filter((item) =>
    (!status || item.status === status)
    && [item.title, item.description, item.notes].some((value) => value?.toLowerCase().includes(term)),
  );

  return (
    <main className="panel-main saved-main" aria-label="Saved opportunities">
      <div className="field">
        <label className="field-label" htmlFor={searchId}>Search recent opportunities</label>
        <input className="field-input" id={searchId} type="search" value={query}
          placeholder="Title, description, or notes" onChange={(event) => setQuery(event.target.value)} />
      </div>
      <div className="filter-row" role="group" aria-label="Filter by status">
        {[{ value: '', label: 'All' }, ...STATUS_OPTIONS].map(({ value, label }) => (
          <button key={value} type="button" className="segment" aria-pressed={status === value}
            onClick={() => setStatus(value)}>{label}</button>
        ))}
      </div>
      {loadError ? (
        <div className="status status-error">
          <p role="alert">{loadError}</p>
          <button type="button" className="btn-quiet" onClick={reload}>Try again</button>
        </div>
      ) : !items ? (
        <p className="state-copy" role="status">Loading saved opportunities…</p>
      ) : !filtered.length ? (
        <p className="state-copy" role="status">{items.length
          ? 'No recent opportunities match these filters.'
          : 'Nothing saved yet. Save a listing to see it here.'}</p>
      ) : (
        <ul className="saved-list">
          {filtered.map((item) => <SavedCard key={item.id} item={item} changeStatus={changeStatus} />)}
        </ul>
      )}
      <a className="btn-quiet" href={dashboardUrl()} target="_blank" rel="noreferrer">View all on FutureTracker</a>
    </main>
  );
}
