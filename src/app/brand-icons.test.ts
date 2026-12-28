import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const asset = (name: string) => readFileSync(join(process.cwd(), 'public', name));

it.each([
  ['favicon.png', 192],
  ['icon-512.png', 512],
  ['apple-touch-icon.png', 180],
] as const)('serves the real PNG logo %s at %d×%d', (filename, size) => {
  const png = asset(filename);
  expect(png.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
  expect(png.readUInt32BE(16)).toBe(size);
  expect(png.readUInt32BE(20)).toBe(size);
});

it('declares manifest icon sizes that match the images', () => {
  const manifest = JSON.parse(asset('manifest.json').toString());
  expect(manifest.icons).toEqual([
    { src: '/favicon.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
    { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
  ]);
});
