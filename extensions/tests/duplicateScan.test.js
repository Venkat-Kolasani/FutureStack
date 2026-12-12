import { jest } from '@jest/globals';
import { scanDuplicatePages } from '../src/lib/duplicateScan.js';

const link = 'https://example.com/jobs?id=1';
const title = 'Engineer';
const fallback = { title, link: null };
const exact = { title: 'Renamed role', link: `${link}&utm_source=email` };

test('prefers an older exact URL over title-only matches in earlier pages', async () => {
  const listPage = jest.fn()
    .mockResolvedValueOnce({ items: [fallback], nextCursor: 'second' })
    .mockResolvedValueOnce({ items: [exact], nextCursor: 'third' });
  await expect(scanDuplicatePages({ listPage, cursor: 'first', link, title, fallback })).resolves.toBe(exact);
  expect(listPage.mock.calls).toEqual([['first'], ['second']]);
});

test('keeps the first title match only after checking all pages for an exact link', async () => {
  const listPage = jest.fn().mockResolvedValue({ items: [{ title, link: null }], nextCursor: null });
  await expect(scanDuplicatePages({ listPage, cursor: 'last', link, title, fallback })).resolves.toBe(fallback);
  await expect(scanDuplicatePages({ listPage, cursor: null, link, title })).resolves.toBeNull();
});

test('propagates a page load failure instead of claiming there is no exact match', async () => {
  const listPage = jest.fn().mockRejectedValue(new Error('Unavailable'));
  await expect(scanDuplicatePages({ listPage, cursor: 'first', link, title, fallback })).rejects.toThrow('Unavailable');
});
