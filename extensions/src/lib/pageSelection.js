import { joinBlocks, listingKey } from './extractJob.js';
import { MAX_DESCRIPTION, MAX_NOTES, sanitizeDate } from './opportunityFields.js';

export function displayedListingField(data, dirty, saved, field) {
  const stored = saved?.[field];
  if (dirty[field] || stored == null) return data[field];
  return field === 'deadline' || field === 'applied_on'
    ? sanitizeDate(stored)?.slice(0, 10) || ''
    : stored;
}

export function appendListingSelection(data, dirty, saved, field, text) {
  const max = field === 'notes' ? MAX_NOTES : MAX_DESCRIPTION;
  return joinBlocks(displayedListingField(data, dirty, saved, field), text).slice(0, max);
}

export function appendPendingSelection(tab, data, selection, dirty = {}, saved = null) {
  if (!selection?.text?.trim() || tab?.id == null || tab.id !== selection.tabId
    || listingKey(tab.url) !== listingKey(selection.url)) return null;

  const captureWarning = selection.truncated ? { truncated: true } : {};
  const description = joinBlocks(displayedListingField(data, dirty, saved, 'description'), selection.text);
  if (description.length <= MAX_DESCRIPTION) {
    return { field: 'description', next: { ...data, description }, ...captureWarning };
  }
  const existingNotes = String(displayedListingField(data, dirty, saved, 'notes') || '').trimEnd();
  const fullNotes = joinBlocks(existingNotes, selection.text);
  const notes = fullNotes.slice(0, MAX_NOTES);
  if (notes.length <= existingNotes.length || notes.trimEnd() === existingNotes) return { noSpace: true };
  return {
    field: 'notes',
    next: { ...data, notes },
    ...(selection.truncated || notes.length < fullNotes.length ? { truncated: true } : {}),
  };
}
