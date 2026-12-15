import {
  MAX_DESCRIPTION,
  MAX_LINK,
  MAX_NOTES,
  MAX_TITLE,
  describeLinkError,
  sanitizeDate,
  sanitizeLink,
} from './opportunityFields.js';

export { MAX_DESCRIPTION, MAX_LINK, MAX_NOTES, MAX_TITLE, describeLinkError };

const API_BASE = (import.meta.env?.VITE_API_BASE || 'http://localhost:3001').replace(/\/$/, '');
const API_URL = API_BASE.endsWith('/api') || API_BASE.endsWith('/api/v1')
  ? `${API_BASE.replace(/\/v1$/, '')}/v1`
  : `${API_BASE}/api/v1`;

function sanitizeCampusMode(campusMode) {
  if (campusMode === 'on_campus' || campusMode === 'off_campus') {
    return campusMode;
  }
  return null;
}

function sanitizeText(value, max) {
  return String(value || '').trim().slice(0, max) || null;
}

function sanitizePayload(payload) {
  const body = {};
  if (payload.title !== undefined) {
    body.title = sanitizeText(payload.title, MAX_TITLE);
    if (!body.title) throw new Error('Title is required');
  }
  if (payload.description !== undefined) body.description = sanitizeText(payload.description, MAX_DESCRIPTION);
  if (payload.notes !== undefined) body.notes = sanitizeText(payload.notes, MAX_NOTES);
  if (payload.link !== undefined) {
    const linkError = describeLinkError(payload.link);
    if (linkError) throw new Error(linkError);
    body.link = sanitizeLink(payload.link);
  }
  for (const field of ['deadline', 'applied_on']) {
    if (payload[field] === undefined) continue;
    const date = sanitizeDate(payload[field]);
    if (!date && payload[field]) {
      throw new Error(`Enter a valid ${field === 'deadline' ? 'deadline' : 'applied-on date'}.`);
    }
    body[field] = date;
  }
  if (payload.category !== undefined) body.category = payload.category;
  if (payload.status !== undefined) body.status = payload.status;
  if (payload.campus_mode !== undefined) body.campus_mode = sanitizeCampusMode(payload.campus_mode);
  return body;
}

async function readErrorMessage(res, action) {
  try {
    const body = await res.json();
    const detail = Array.isArray(body?.details)
      ? body.details.map((d) => d.message).filter(Boolean).join('; ')
      : '';
    return detail || body?.message || body?.error || `${action} failed: ${res.status}`;
  } catch {
    return `${action} failed: ${res.status}`;
  }
}

async function request(token, path, { method, body, signal, action }) {
  const res = await fetch(`${API_URL}/opportunities${path}`, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      Authorization: `Bearer ${token}`,
    },
    body: body ? JSON.stringify(body) : undefined,
    signal,
  });

  if (!res.ok) {
    throw new Error(await readErrorMessage(res, action));
  }

  return res.json();
}

export async function saveOpportunity(token, payload, signal) {
  const body = sanitizePayload({
    title: '', description: null, link: null, campus_mode: null,
    deadline: null, applied_on: null, notes: null,
    ...payload,
    category: payload.category || 'internship',
    status: payload.status || 'applied',
  });
  return request(token, '', { method: 'POST', body, signal, action: 'Save' });
}

export async function listOpportunities(token, { limit = 50, status, category, cursor } = {}, signal) {
  const params = new URLSearchParams({ limit });
  if (status) params.set('status', status);
  if (category) params.set('category', category);
  if (cursor) params.set('cursor', cursor);
  return request(token, `?${params}`, { method: 'GET', signal, action: 'Load' });
}

export async function updateOpportunity(token, id, payload, signal) {
  return request(token, `/${encodeURIComponent(id)}`, {
    method: 'PATCH', body: sanitizePayload(payload), signal, action: 'Update',
  });
}
