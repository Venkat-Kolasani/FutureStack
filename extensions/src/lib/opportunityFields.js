export const MAX_TITLE = 200;
export const MAX_DESCRIPTION = 5000;
export const MAX_LINK = 2048;
export const MAX_NOTES = 5000;

export function sanitizeDate(value) {
  if (typeof value !== 'string') return null;
  const candidate = value.trim();
  const match = candidate.match(/^(\d{4}-\d{2}-\d{2})(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?)?$/);
  if (!match || !Number.isFinite(Date.parse(candidate))) return null;
  const day = new Date(match[1]);
  return day.toISOString().slice(0, 10) === match[1] ? candidate : null;
}

export function sanitizeLink(link) {
  if (!link || typeof link !== 'string') return null;
  const trimmed = link.trim();
  if (!trimmed) return null;

  try {
    const url = new URL(trimmed);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;

    const candidate = url.toString();
    if (candidate.length > MAX_LINK) return null;
    return candidate;
  } catch {
    return null;
  }
}

export function describeLinkError(link) {
  if (link == null || String(link).trim() === '') return null;
  if (sanitizeLink(link)) return null;

  const trimmed = String(link).trim();
  try {
    const url = new URL(trimmed);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      return 'Use an http or https link.';
    }
    if (url.toString().length > MAX_LINK) {
      return `Link must be ${MAX_LINK} characters or fewer so the job identifier is kept.`;
    }
  } catch {
    return 'Enter a valid page URL.';
  }

  return 'Enter a valid page URL.';
}
