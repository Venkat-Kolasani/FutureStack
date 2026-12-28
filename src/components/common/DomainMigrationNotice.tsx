'use client';

import { useEffect, useState } from 'react';
import { SITE_URL } from '@/lib/site';

const DISMISS_KEY = 'futuretracker-domain-notice-2026-12';

export default function DomainMigrationNotice() {
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    try {
      setDismissed(window.localStorage.getItem(DISMISS_KEY) === '1');
    } catch {
      // The notice remains dismissible when storage is unavailable.
    }
  }, []);

  const dismiss = () => {
    setDismissed(true);
    try {
      window.localStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // Dismissal still works for this visit.
    }
  };

  if (dismissed) return null;

  return (
    <aside aria-label="Domain migration notice" className="mx-auto mb-2 flex max-w-7xl items-start gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-100 sm:items-center">
      <p className="flex-1">
        <strong>We have moved to <a className="underline underline-offset-2" href={SITE_URL}>futuretracker.app</a>.</strong>{' '}
        Your account and saved data stay the same. You may need to sign in again; please update your bookmarks.
      </p>
      <button type="button" aria-label="Dismiss domain migration notice" onClick={dismiss} className="shrink-0 rounded-md p-1.5 text-lg leading-none hover:bg-emerald-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 dark:hover:bg-emerald-900">
        <span aria-hidden="true">×</span>
      </button>
    </aside>
  );
}
