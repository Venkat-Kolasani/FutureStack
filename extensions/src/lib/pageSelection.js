import { joinBlocks, listingKey } from './extractJob.js';
import { MAX_DESCRIPTION, MAX_NOTES } from './opportunityFields.js';

export function appendPendingSelection(tab, data, selection) {
  if (!selection?.text?.trim() || tab?.id == null || tab.id !== selection.tabId
    || listingKey(tab.url) !== listingKey(selection.url)) return null;

  const description = joinBlocks(data.description, selection.text);
  if (description.length <= MAX_DESCRIPTION) {
    return { field: 'description', next: { ...data, description } };
  }
  const notes = joinBlocks(data.notes, selection.text).slice(0, MAX_NOTES);
  return { field: 'notes', next: { ...data, notes } };
}
