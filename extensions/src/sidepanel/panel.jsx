import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { useAuth } from '@clerk/chrome-extension';
import {
  MAX_DESCRIPTION, MAX_LINK, MAX_NOTES, MAX_TITLE, describeLinkError, saveOpportunity, updateOpportunity,
} from '../lib/api.js';
import { SITE_LABELS, isWeakParse, listingKey } from '../lib/extractJob.js';
import { displayedListingField } from '../lib/pageSelection.js';
import { useListing } from './useListing.js';
import { useOpportunities } from './useOpportunities.js';
import SavedOpportunities, { STATUS_OPTIONS, dashboardUrl } from './SavedOpportunities.jsx';
import './panel.css';

const CATEGORY_OPTIONS = [
  { value: 'internship', label: 'Internship' },
  { value: 'hackathon', label: 'Hackathon' },
];

const CAMPUS_OPTIONS = [
  { value: '', label: 'Not set' },
  { value: 'on_campus', label: 'On-campus' },
  { value: 'off_campus', label: 'Off-campus' },
];

function BrandHeader({ subtitle, site, children }) {
  const siteLabel = SITE_LABELS[site] || SITE_LABELS.generic;

  return (
    <header className="panel-header">
      <div className="brand-row">
        <div className="brand-mark" aria-hidden="true">F</div>
        <div className="brand-copy">
          <h1 className="brand-title">FutureTracker</h1>
          {subtitle ? <p className="brand-subtitle">{subtitle}</p> : null}
        </div>
        <span className="site-chip" title={`Detected site: ${siteLabel}`}>
          {siteLabel}
        </span>
      </div>
      {children}
    </header>
  );
}

function SegmentedControl({ label, name, value, options, onChange }) {
  const groupId = useId();

  return (
    <fieldset className="field">
      <legend className="field-label" id={groupId}>
        {label}
      </legend>
      <div className="segmented" role="radiogroup" aria-labelledby={groupId}>
        {options.map((option) => {
          const selected = value === option.value;
          return (
            <button
              key={`${name}-${option.value || 'unset'}`}
              type="button"
              role="radio"
              aria-checked={selected}
              className={`segment${selected ? ' is-active' : ''}`}
              onClick={() => onChange(option.value)}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

function StatusMessage({ status, message }) {
  if (!message) return null;
  const className = status === 'saved' || status === 'hint'
    ? `status ${status === 'saved' ? 'status-success' : 'status-hint'}`
    : 'status status-error';
  const role = status === 'saved' || status === 'hint' ? 'status' : 'alert';

  return (
    <p className={className} role={role} aria-live="polite">
      {message}
    </p>
  );
}

function CharCount({ value, max }) {
  const length = String(value || '').length;
  const over = length > max;
  return (
    <span className={`char-count${over ? ' is-over' : ''}`}>
      {length}/{max}
    </span>
  );
}

function FieldActions({ fieldLabel, onUse, onAdd }) {
  return (
    <div className="field-actions">
      <button
        type="button"
        className="btn-quiet"
        onClick={onUse}
        aria-label={`Use page selection for ${fieldLabel}`}
      >
        Use selection
      </button>
      {onAdd ? (
        <button
          type="button"
          className="btn-quiet"
          onClick={onAdd}
          aria-label={`Add page selection to ${fieldLabel}`}
        >
          Add selection
        </button>
      ) : null}
    </div>
  );
}

export default function SidePanel() {
  const { isSignedIn, isLoaded, getToken, userId } = useAuth();
  const listing = useListing();
  const { data, tab, metadataState, setSelectionContext } = listing;
  useLayoutEffect(() => {
    if (!isLoaded || isSignedIn || metadataState === 'loading') return undefined;
    setSelectionContext({ tab, saved: null });
    return () => setSelectionContext(null);
  }, [isLoaded, isSignedIn, metadataState, setSelectionContext, tab]);

  if (isLoaded && isSignedIn) {
    return <SignedInPanel key={userId} listing={listing} getToken={getToken} />;
  }

  return (
    <div className="panel">
      <BrandHeader subtitle={isLoaded ? 'Quick save from any job page' : 'Checking session…'} site={data.site} />
      {isLoaded ? (
        <div className="panel-center">
          <p className="state-title">Sign in required</p>
          <p className="state-copy">
            Sign in once on the website, then close and reopen this panel to save the listing.
          </p>
          <a className="btn btn-primary" href="https://futuretracker.online/sign-in" target="_blank" rel="noreferrer">
            Open FutureTracker
          </a>
        </div>
      ) : (
        <div className="panel-center" role="status" aria-live="polite">
          <div className="spinner" aria-hidden="true" />
          <p className="state-title">Loading</p>
          <p className="state-copy">Connecting to your FutureTracker account.</p>
        </div>
      )}
    </div>
  );
}

function SignedInPanel({ listing, getToken }) {
  const { tab, data, metadataState, selectionMessage, setSelectionContext } = listing;
  const [view, setView] = useState('save');
  const opportunities = useOpportunities(getToken, tab?.url || data.link, data.title, metadataState !== 'loading');
  const { duplicate, checking, error } = opportunities;
  useLayoutEffect(() => {
    if (checking || metadataState === 'loading') return undefined;
    setSelectionContext({ tab, saved: duplicate, deferPending: Boolean(error) });
    return () => setSelectionContext(null);
  }, [checking, duplicate, error, metadataState, setSelectionContext, tab]);
  return (
    <div className="panel">
      <BrandHeader subtitle={view === 'saved' ? 'Manage recent opportunities' : 'Capture this opportunity'} site={data.site}>
        <nav className="segmented panel-nav" aria-label="Opportunity views">
          <button type="button" className="segment" aria-pressed={view === 'save'} onClick={() => setView('save')}>Save</button>
          <button type="button" className="segment" aria-pressed={view === 'saved'} onClick={() => setView('saved')}>
            Saved {opportunities.items && <span className="count-badge" title="Recent opportunities">{opportunities.items.length}</span>}
          </button>
        </nav>
      </BrandHeader>
      <div className="view-container" hidden={view !== 'save'}>
        <SaveListing
          key={`${tab?.id}:${listingKey(tab?.url)}`}
          listing={listing}
          opportunities={opportunities}
          visible={view === 'save'}
        />
      </div>
      <div className="view-container" hidden={view !== 'saved'}>
        <SavedOpportunities {...opportunities} />
      </div>
      <p className="sr-only" aria-live="polite">{selectionMessage}</p>
    </div>
  );
}

function SaveListing({ listing, opportunities, visible }) {
  const { tab, data: draft, dirty, metadataState, selectionMessage, updateField, applySelection, reread, forgetDraft, retryPendingSelection } = listing;
  const { duplicate, suggestion, checking, error, reload, record, getSessionToken } = opportunities;
  const data = { ...draft };
  if (duplicate) {
    for (const field of ['title', 'description', 'link', 'status', 'campus_mode', 'category', 'notes', 'applied_on', 'deadline']) {
      data[field] = displayedListingField(draft, dirty, duplicate, field);
    }
  }
  const [saveStatus, setSaveStatus] = useState('idle');
  const [saveError, setSaveError] = useState('');
  const inFlight = useRef(false);
  const formRef = useRef(null);
  const titleErrorId = useId();
  const linkErrorId = useId();
  const statusMessageId = useId();
  const hintId = useId();
  const busy = saveStatus === 'saving' || metadataState === 'loading';
  const dates = data.category === 'hackathon'
    ? { deadline: data.deadline || null }
    : { applied_on: data.applied_on || null };

  useEffect(() => {
    if (!visible) return undefined;
    const shortcut = (event) => {
      if (event.key !== 'Enter' || !(event.metaKey || event.ctrlKey) || event.repeat) return;
      event.preventDefault();
      formRef.current?.requestSubmit();
    };
    document.addEventListener('keydown', shortcut);
    return () => document.removeEventListener('keydown', shortcut);
  }, [visible]);

  function handleField(name, value) {
    updateField(name, value);
    if (saveStatus !== 'idle' && saveStatus !== 'saving') {
      setSaveStatus('idle');
      setSaveError('');
    }
  }

  async function handleSave(event) {
    event.preventDefault();
    if (busy || inFlight.current || checking) return;
    const action = event.nativeEvent.submitter?.value;
    const target = action === 'existing' ? suggestion : action === 'new' ? null : duplicate;
    if (action === 'existing' && !target) return;

    if (!data.title.trim()) {
      setSaveStatus('missing-title');
      setSaveError('Please enter a title.');
      document.getElementById('ft-title')?.focus();
      return;
    }

    const linkError = describeLinkError(data.link);
    if (linkError) {
      setSaveStatus('invalid-link');
      setSaveError(linkError);
      document.getElementById('ft-link')?.focus();
      return;
    }

    if (action === 'existing' && !window.confirm(`Update “${target.title}”? Only continue if it is the same listing.`)) return;

    inFlight.current = true;
    setSaveStatus('saving');
    setSaveError('');

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 30000);

    try {
      const token = await getSessionToken();
      const payload = {
        title: data.title,
        description: data.description,
        link: data.link,
        category: data.category,
        status: data.status,
        campus_mode: data.campus_mode || null,
        notes: data.notes,
        ...dates,
      };
      const patch = Object.fromEntries(Object.entries(payload).filter(([field]) => dirty[field]));
      if (action === 'existing' && (payload.link || dirty.link)) patch.link = payload.link;
      if (target && patch.category && patch.category !== target.category) {
        patch.deadline = dates.deadline ?? null;
        patch.applied_on = dates.applied_on ?? null;
      }
      if (target && !Object.keys(patch).length) patch.status = target.status;
      const item = target
        ? await updateOpportunity(token, target.id, patch, controller.signal)
        : await saveOpportunity(token, payload, controller.signal);
      record(item, !target);

      setSaveStatus('saved');
      setSaveError('');
      await forgetDraft(tab, draft);
    } catch (error) {
      console.error('FutureTracker: save failed', error);
      if (error.name === 'AbortError') {
        setSaveStatus('timeout');
        setSaveError('Request timed out. Try again.');
      } else {
        setSaveError(error?.message || 'Failed to save. Try again.');
        setSaveStatus('error');
      }
    } finally {
      clearTimeout(timeout);
      inFlight.current = false;
    }
  }

  const weakParse = isWeakParse(data);
  const helperBits = [
    ['Company', data.company], ['Location', data.location], ['Deadline', draft.deadline],
    ['Source', SITE_LABELS[data.site === 'generic' ? data.source : data.site] || SITE_LABELS.generic],
  ].filter(([, value]) => value);
  const parseHint = selectionMessage
    || (metadataState === 'loading'
      ? null
      : metadataState === 'unread'
        ? 'This page could not be read automatically. Copy sections from the listing, then paste here or use Add selection. The panel stays open while you do that.'
        : weakParse
          ? 'Review the title and description. Select another section on the page and click Add selection, or paste with Ctrl/Cmd+V.'
          : null);
  const parseHintStatus = selectionMessage.startsWith('Added ') && !selectionMessage.includes('truncated')
    ? 'saved'
    : selectionMessage
      ? 'error'
      : metadataState === 'unread' || weakParse
        ? 'hint'
        : 'saved';
  const statusMessage =
    saveStatus === 'saved'
      ? 'Saved. It’s on your FutureTracker board.'
      : saveStatus === 'missing-title' || saveStatus === 'invalid-link' || saveStatus === 'timeout' || saveStatus === 'error'
        ? saveError
        : '';

  return (
    <>
      <main className="panel-main">
        <form ref={formRef} id="ft-save-form" className="save-form" onSubmit={handleSave} noValidate inert={busy}>
          {duplicate ? (
            <p className="status status-hint" role="status">
              <strong>Already saved</strong> · {STATUS_OPTIONS.find(({ value }) => value === duplicate.status)?.label || duplicate.status}
            </p>
          ) : null}
          {suggestion ? (
            <p className="status status-hint" role="status">
              <strong>Similar saved title</strong> · Review “{suggestion.title}” before updating it.
            </p>
          ) : null}
          {error ? (
            <div className="status status-hint">
              <p role="status">Duplicate check unavailable. {error}</p>
              <button className="btn-quiet" type="button" onClick={reload}>Retry check</button>
            </div>
          ) : null}
          {helperBits.length ? (
            <ul className="detected-meta" aria-label="Listing details">
              {helperBits.map(([label, value]) => <li key={label}><strong>{label}:</strong> {value}</li>)}
            </ul>
          ) : null}

          <div className="field">
            <div className="field-head">
              <label className="field-label" htmlFor="ft-title">
                Title <span className="required" aria-hidden="true">*</span>
              </label>
              <CharCount value={data.title} max={MAX_TITLE} />
            </div>
            <FieldActions
              fieldLabel="title"
              onUse={() => applySelection('title', 'replace')}
            />
            <input
              id="ft-title"
              className="field-input"
              value={data.title}
              onChange={(event) => handleField('title', event.target.value)}
              placeholder="Role or opportunity title"
              required
              aria-required="true"
              aria-invalid={saveStatus === 'missing-title'}
              aria-describedby={saveStatus === 'missing-title' ? titleErrorId : undefined}
              autoComplete="off"
              maxLength={MAX_TITLE}
            />
            {saveStatus === 'missing-title' ? (
              <p id={titleErrorId} className="field-error">
                Title is required.
              </p>
            ) : null}
          </div>

          <div className="field">
            <div className="field-head">
              <label className="field-label" htmlFor="ft-description">
                Description <span className="optional">(optional)</span>
              </label>
              <CharCount value={data.description} max={MAX_DESCRIPTION} />
            </div>
            <FieldActions
              fieldLabel="description"
              onUse={() => applySelection('description', 'replace')}
              onAdd={() => applySelection('description', 'append')}
            />
            <textarea
              id="ft-description"
              className="field-textarea"
              value={data.description}
              onChange={(event) => handleField('description', event.target.value)}
              placeholder="Listing description or pasted sections"
              maxLength={MAX_DESCRIPTION}
            />
          </div>

          <div className="field">
            <div className="field-head">
              <label className="field-label" htmlFor="ft-link">
                Page link
              </label>
              <CharCount value={data.link} max={MAX_LINK} />
            </div>
            <input
              id="ft-link"
              className="field-input"
              type="url"
              value={data.link}
              onChange={(event) => handleField('link', event.target.value)}
              placeholder="https://"
              autoComplete="off"
              aria-invalid={saveStatus === 'invalid-link'}
              aria-describedby={saveStatus === 'invalid-link' ? linkErrorId : undefined}
            />
            {saveStatus === 'invalid-link' ? (
              <p id={linkErrorId} className="field-error">
                {saveError}
              </p>
            ) : null}
          </div>

          <SegmentedControl
            label="Category"
            name="category"
            value={data.category}
            options={CATEGORY_OPTIONS}
            onChange={(value) => handleField('category', value)}
          />

          <div className="date-row">
            <label className="field">
              <span className="field-label">Deadline</span>
              <input className="field-input" type="date" value={data.deadline}
                disabled={data.category !== 'hackathon'}
                onChange={(event) => handleField('deadline', event.target.value)} />
              {data.category !== 'hackathon' ? <span className="optional">Saved for hackathons only</span> : null}
            </label>
            <label className="field">
              <span className="field-label">Applied on</span>
              <input className="field-input" type="date" value={data.applied_on}
                disabled={data.category !== 'internship'}
                onChange={(event) => handleField('applied_on', event.target.value)} />
              {data.category !== 'internship' ? <span className="optional">Saved for internships only</span> : null}
            </label>
          </div>

          <details className="notes-section">
            <summary className="field-label">Notes <span className="optional">(optional)</span></summary>
            <div className="field">
              <label htmlFor="ft-notes" className="sr-only">Notes</label>
              <CharCount value={data.notes} max={MAX_NOTES} />
              <textarea id="ft-notes" className="field-textarea" value={data.notes} maxLength={MAX_NOTES}
                placeholder="Add a reminder or context for yourself"
                onChange={(event) => handleField('notes', event.target.value)} />
            </div>
          </details>

          <SegmentedControl
            label="Campus type"
            name="campus_mode"
            value={data.campus_mode}
            options={CAMPUS_OPTIONS}
            onChange={(value) => handleField('campus_mode', value)}
          />

          <div className="field">
            <label className="field-label" htmlFor="ft-status">
              Status
            </label>
            <select
              id="ft-status"
              className="field-select"
              value={data.status}
              onChange={(event) => handleField('status', event.target.value)}
            >
              {STATUS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </form>
      </main>

      <footer className="panel-footer">
        <div id={hintId}>
          {parseHint ? <StatusMessage status={parseHintStatus} message={parseHint} /> : null}
        </div>
        <div className="actions" aria-describedby={statusMessage ? statusMessageId : hintId}>
          <button
            type="submit"
            form="ft-save-form"
            className="btn btn-primary"
            disabled={busy || checking}
            aria-busy={saveStatus === 'saving'}
            aria-keyshortcuts="Control+Enter Meta+Enter"
          >
            {saveStatus === 'saving' ? 'Saving…' : checking ? 'Checking saved opportunities…' : duplicate ? 'Update opportunity' : 'Save opportunity'}
          </button>
          <div className="secondary-actions">
            {duplicate ? (
              <button type="submit" form="ft-save-form" value="new" className="btn btn-secondary" disabled={busy}>
                Save as new
              </button>
            ) : null}
            {suggestion ? (
              <button type="submit" form="ft-save-form" value="existing" className="btn btn-secondary" disabled={busy || checking}>
                Update existing instead
              </button>
            ) : null}
            <button
              type="button"
              className="btn btn-secondary"
              onClick={reread}
              disabled={busy}
            >
              {metadataState === 'loading' ? 'Reading page…' : 'Re-read page'}
            </button>
            {selectionMessage.startsWith('No room') ? (
              <button type="button" className="btn btn-secondary" onClick={retryPendingSelection} disabled={busy}>
                Retry pending selection
              </button>
            ) : null}
            {saveStatus === 'saved' ? (
              <a
                className="btn btn-secondary"
                href={dashboardUrl(data.category)}
                target="_blank"
                rel="noreferrer"
              >
                View on dashboard
              </a>
            ) : null}
          </div>
          <div id={statusMessageId}>
            <StatusMessage status={saveStatus} message={statusMessage} />
          </div>
        </div>
      </footer>
    </>
  );
}
