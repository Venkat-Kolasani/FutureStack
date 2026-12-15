import { findDuplicateOpportunity } from './extractJob.js';
import { sanitizeLink } from './opportunityFields.js';

export async function scanDuplicatePages({ listPage, cursor, link, title, fallback, signal }) {
  const hasLink = Boolean(sanitizeLink(link));
  if (!hasLink && fallback) return fallback;
  while (cursor && !signal?.aborted) {
    const page = await listPage(cursor);
    const exact = hasLink && findDuplicateOpportunity(page.items, link);
    if (exact) return exact;
    fallback ||= findDuplicateOpportunity(page.items, link, title);
    if (!hasLink && fallback) return fallback;
    cursor = page.nextCursor;
  }
  return fallback || null;
}
