export function hasClerkPublishableKey(key) {
  const encoded = /^pk_(?:live|test)_([A-Za-z0-9+/]+={0,2})$/.exec(key ?? '')?.[1];
  if (!encoded) return false;
  try {
    return /^[^$]+\.[^$]+\$$/.test(atob(encoded));
  } catch {
    return false;
  }
}

export const CLERK_PUBLISHABLE_KEY = import.meta.env?.VITE_CLERK_PUBLISHABLE_KEY;
export const SYNC_HOST = import.meta.env?.VITE_SYNC_HOST || 'https://futuretracker.online';
