'use client';

import { useEffect, useState } from 'react';
import { SITE_URL } from '@/lib/site';

const DISMISS_KEY = 'futuretracker-domain-notice-2026-12';

export default function DomainMigrationNotice({ surface = 'app' }: { surface?: 'app' | 'home' | 'placement' }) {
  const placement = surface === 'placement';
  const dismissKey = surface === 'app' ? DISMISS_KEY : `${DISMISS_KEY}-${surface}`;
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    try {
      setDismissed(window.localStorage.getItem(dismissKey) === '1');
    } catch {
      // The notice remains dismissible when storage is unavailable.
    }
  }, [dismissKey]);

  const dismiss = () => {
    setDismissed(true);
    try {
      window.localStorage.setItem(dismissKey, '1');
    } catch {
      // Dismissal still works for this visit.
    }
  };

  if (dismissed) return null;

  return (
    <aside aria-label="Domain migration notice" className="mx-auto mb-2 flex max-w-7xl items-start gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-100 sm:items-center">
      <p className="flex-1">
        <strong>We have moved from futuretracker.online to <a className="underline underline-offset-2" href={placement ? `${SITE_URL}/srm-ap-placements` : SITE_URL}>futuretracker.app</a>.</strong>{' '}
        {placement ? 'The placement tracker is still here with the same data and updates. Please update your bookmarks and share the new link.' : 'Your account and saved data stay the same. You may need to sign in again; please update your bookmarks.'}
      </p>
      <button type="button" aria-label="Dismiss domain migration notice" onClick={dismiss} className="shrink-0 rounded-md p-1.5 text-lg leading-none hover:bg-emerald-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 dark:hover:bg-emerald-900">
        <span aria-hidden="true">×</span>
      </button>
    </aside>
  );
}
