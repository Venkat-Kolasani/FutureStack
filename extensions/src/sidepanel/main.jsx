import { createRoot } from 'react-dom/client';
import { ClerkProvider } from '@clerk/chrome-extension';
import SidePanel from './panel.jsx';
import { CLERK_PUBLISHABLE_KEY, SYNC_HOST, hasClerkPublishableKey } from '../lib/clerk.js';

createRoot(document.getElementById('root')).render(
  hasClerkPublishableKey(CLERK_PUBLISHABLE_KEY) ? (
    <ClerkProvider
      publishableKey={CLERK_PUBLISHABLE_KEY}
      syncHost={SYNC_HOST}
      __experimental_syncHostListener
    >
      <SidePanel />
    </ClerkProvider>
  ) : (
    <main className="panel-center">
      <h1 className="state-title">FutureTracker Saver is not configured</h1>
      <p className="state-copy">
        Set a valid Clerk publishable key in VITE_CLERK_PUBLISHABLE_KEY, then rebuild and reload the extension.
      </p>
    </main>
  ),
);
