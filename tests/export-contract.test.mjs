import test from 'node:test';
import assert from 'node:assert/strict';
import { dimensions, safePath, validateProjects } from '../scripts/export-contract.mjs';

const format = { widthMm: 210, heightMm: 297, marginMm: 8, dpi: 300 };
const project = () => ({ id: 'bazaar-dec-2026', title: 'Bazaar Dec 2026', format, pages: [{ id: 'botanica', name: 'Botanica' }] });

test('A4 export has a fixed 300-DPI raster and exact physical PDF dimensions', () => {
  const size = dimensions(format);
  assert.equal(size.width, 2480);
  assert.equal(size.height, 3508);
  assert(Math.abs(size.pointsWidth / 72 * 25.4 - 210) < 1e-9);
  assert(Math.abs(size.pointsHeight / 72 * 25.4 - 297) < 1e-9);
});

test('impossible print margins and invalid dimensions fail before rendering', () => {
  assert.throws(() => dimensions({ ...format, marginMm: 105 }));
  assert.throws(() => dimensions({ ...format, widthMm: 0 }));
  assert.throws(() => dimensions({ ...format, dpi: Number.NaN }));
});

test('duplicate page IDs cannot silently overwrite exported pages', () => {
  const input = project();
  input.pages.push({ ...input.pages[0] });
  assert.throws(() => validateProjects([input]), /duplicate page/);
  assert.throws(() => validateProjects([project(), project()]), /Duplicate project/);
});

test('manifest and project paths cannot leave the export directory', () => {
  for (const value of ['../private.txt', '/private.txt', 'files/../../private.txt', 'files\\private.txt']) {
    assert.throws(() => safePath('/tmp/poster-output', value));
  }
  const input = project(); input.id = '../other';
  assert.throws(() => validateProjects([input]), /Unsafe project/);
  assert.equal(safePath('/tmp/poster-output', 'exports/bazaar/page.pdf'), '/tmp/poster-output/exports/bazaar/page.pdf');
});
