import { MAX_DESCRIPTION } from '../src/lib/opportunityFields.js';
import { appendPendingSelection } from '../src/lib/pageSelection.js';

const tab = { id: 5, url: 'https://example.com/jobs?id=1&utm_source=email' };
const selection = { tabId: 5, url: 'https://example.com/jobs?id=1', text: 'Apply with a portfolio' };
const draft = { description: 'Role details', notes: 'Existing note' };

test('appends selected text to the matching listing without replacing the description', () => {
  expect(appendPendingSelection(tab, draft, selection)).toEqual({
    field: 'description',
    next: { ...draft, description: 'Role details\n\nApply with a portfolio' },
  });
});

test('falls back to notes when the description is full', () => {
  const full = { ...draft, description: 'x'.repeat(MAX_DESCRIPTION) };
  expect(appendPendingSelection(tab, full, selection)).toEqual({
    field: 'notes',
    next: { ...full, notes: 'Existing note\n\nApply with a portfolio' },
  });
});

test('ignores missing text, other tabs and different listings on the same tab', () => {
  expect(appendPendingSelection(tab, draft, null)).toBeNull();
  expect(appendPendingSelection(tab, draft, { ...selection, text: ' ' })).toBeNull();
  expect(appendPendingSelection(tab, draft, { ...selection, tabId: 6 })).toBeNull();
  expect(appendPendingSelection(tab, draft, { ...selection, url: 'https://example.com/jobs?id=2' })).toBeNull();
});
