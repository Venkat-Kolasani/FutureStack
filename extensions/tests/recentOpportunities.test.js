import { findDuplicateOpportunity } from '../src/lib/extractJob.js';
import { recordRecentOpportunity } from '../src/lib/recentOpportunities.js';

test('a create keeps the listing at the page boundary reachable before nextCursor', () => {
  const items = Array.from({ length: 50 }, (_, id) => ({ id, link: `https://example.com/listings/${id}` }));
  const last = items.at(-1);
  const created = { id: 'new' };
  const next = recordRecentOpportunity(items, created, true);
  expect(next).toHaveLength(51);
  expect(next[0]).toBe(created);
  expect(findDuplicateOpportunity(next, last.link)).toBe(last);
});

test('updates in place and handles a create before results have loaded', () => {
  const item = { id: 1, status: 'shortlisted' };
  expect(recordRecentOpportunity([{ id: 1, status: 'applied' }], item, false)).toEqual([item]);
  expect(recordRecentOpportunity(null, item, true)).toEqual([item]);
});
