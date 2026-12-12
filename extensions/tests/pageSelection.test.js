import { MAX_DESCRIPTION, MAX_NOTES } from '../src/lib/opportunityFields.js';
import { appendListingSelection, appendPendingSelection } from '../src/lib/pageSelection.js';

const tab = { id: 5, url: 'https://example.com/jobs?id=1&utm_source=email' };
const selection = { tabId: 5, url: 'https://example.com/jobs?id=1', text: 'Apply with a portfolio' };
const draft = { description: 'Role details', notes: 'Existing note' };

test('appending uses the saved description unless the draft already has an edit', () => {
  const saved = { description: 'Saved description' };
  expect(appendListingSelection(draft, {}, saved, 'description', selection.text))
    .toBe('Saved description\n\nApply with a portfolio');
  expect(appendListingSelection(draft, { description: true }, saved, 'description', selection.text))
    .toBe('Role details\n\nApply with a portfolio');
});

test('pending selection uses displayed saved text and leaves unrelated draft fields alone', () => {
  const saved = { description: 'Saved description', notes: 'Saved note' };
  expect(appendPendingSelection(tab, draft, selection, {}, saved)).toEqual({
    field: 'description',
    next: { ...draft, description: 'Saved description\n\nApply with a portfolio' },
  });
  expect(appendPendingSelection(tab, draft, selection, {}, { ...saved, description: 'x'.repeat(MAX_DESCRIPTION) }))
    .toEqual({
      field: 'notes',
      next: { ...draft, notes: 'Saved note\n\nApply with a portfolio' },
    });
});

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

test('reports no space when the selection cannot append any text', () => {
  const description = 'x'.repeat(MAX_DESCRIPTION);
  for (const remaining of [0, 1, 2]) {
    expect(appendPendingSelection(tab, { description, notes: 'x'.repeat(MAX_NOTES - remaining) }, selection))
      .toEqual({ noSpace: true });
  }
});

test('reports truncation when only part of the selection fits in Notes', () => {
  const description = 'x'.repeat(MAX_DESCRIPTION);
  const notes = 'x'.repeat(MAX_NOTES - 7);
  expect(appendPendingSelection(tab, { description, notes }, selection)).toEqual({
    field: 'notes', next: { description, notes: `${notes}\n\nApply` }, truncated: true,
  });
});

test.each(['description', 'notes'])('preserves a capture truncation warning in %s', (field) => {
  const text = 'x'.repeat(MAX_DESCRIPTION);
  const data = field === 'notes' ? { description: 'Role details' } : {};
  expect(appendPendingSelection(tab, data, { ...selection, text, truncated: true })).toEqual({
    field, next: { ...data, [field]: text }, truncated: true,
  });
});
