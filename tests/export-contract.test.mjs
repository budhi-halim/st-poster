import test from 'node:test';
import assert from 'node:assert/strict';
import { dimensions, safePath, selectProjects, validateProjects } from '../scripts/export-contract.mjs';
import { DEFAULT_MARGIN_MM, MARGIN_VALUES, BUNDLE_MARGIN_VALUES, getMarginConfig, hasPrebuiltPng, bundlePageIndex, marginKey, normalizeMargin } from '../posters/margins.mjs';

const format = { widthMm: 210, heightMm: 297, marginMm: 4, dpi: 300 };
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


test('new Mayo copy is inserted as page 2 and all earlier designs retain stable page IDs', async () => {
  const { projects, renderPage } = await import('../posters/registry.mjs');
  const project = projects.find(project => project.id === 'bazaar-dec-2026');
  assert.equal(project.pages.length, 13);
  assert.deepEqual(project.pages.map(page => page.id), [
    'maskot', 'maskot-mayo', 'maskot-2', 'maskot-3', 'album',
    'botanica', 'persik', 'editorial', 'pasar', 'matcha', 'malam', 'kertas', 'etalase'
  ]);
  const original = renderPage(project.id, 'maskot');
  const mayo = renderPage(project.id, 'maskot-mayo');
  for (const value of ['Lada hitam', 'Kecombrang', '3 pc ready to eat', '4 pc ballen', '1 pc katsu', '10 pc ready to eat', '12 pc frozen']) {
    assert(original.includes(value));
    assert(mayo.includes(value));
  }
  for (const html of [original, mayo]) {
    assert(!/\bpcs\b/.test(html));
    assert(!html.includes('Tempe lada hitam'));
    assert(!html.includes('Tempe kecombrang'));
    assert(!html.includes('Harga dalam ribuan rupiah'));
    assert(!html.includes('em-footer'));
    assert(!html.includes('Shopee'));
  }
  assert(!original.includes('Saus mayo'));
  assert(mayo.includes('Saus mayo'));
  const originalOptions = [...original.matchAll(/<li>([^<]*)<\/li>/g)].map(match => match[1]);
  const mayoOptions = [...mayo.matchAll(/<li>([^<]*)<\/li>/g)].map(match => match[1]);
  assert.deepEqual(originalOptions.slice(-3), ['Saus mentai', 'Bumbu tabur BBQ', 'Bumbu tabur Balado']);
  assert.deepEqual(mayoOptions.slice(-4), ['Saus mentai', 'Saus mayo', 'Bumbu tabur BBQ', 'Bumbu tabur Balado']);
  assert.equal(mayo.replace('<li>Saus mayo</li>', ''), original);
  const previousPage2 = renderPage(project.id, 'maskot-2');
  assert(previousPage2.includes('Tempe lada hitam'));
  assert(previousPage2.includes('10 pcs ready to eat'));
  assert(previousPage2.includes('Harga dalam ribuan rupiah'));
  assert(!previousPage2.includes('Saus mayo'));
});

test('margins are explicit per-side presets and old links resolve to the new default', () => {
  assert.equal(DEFAULT_MARGIN_MM, 4);
  assert.equal(normalizeMargin('print'), 4);
  assert.equal(normalizeMargin('none'), 0);
  assert.equal(normalizeMargin(null), 4);
  assert.equal(normalizeMargin('bad', 6), 6);
  assert.equal(normalizeMargin(-5), 0);
  assert.equal(normalizeMargin(20), 10);
  assert.equal(normalizeMargin(4.7), 5);
  for (const mm of MARGIN_VALUES) assert.equal(normalizeMargin(marginKey(mm)), mm);
  assert.deepEqual(MARGIN_VALUES, [0,1,2,3,4,5,6,7,8,9,10]);
  assert.deepEqual(BUNDLE_MARGIN_VALUES, [1,2,3,5,6,7,8,9,10]);
  for (const mm of BUNDLE_MARGIN_VALUES) assert.equal(BUNDLE_MARGIN_VALUES[bundlePageIndex(mm)], mm);
  assert.equal(bundlePageIndex(0), -1);
  assert.equal(bundlePageIndex(4), -1);
  assert.equal(format.widthMm - 2 * DEFAULT_MARGIN_MM, 202);
  assert.equal(format.heightMm - 2 * DEFAULT_MARGIN_MM, 289);
});

test('small-format margin settings do not change the A4 defaults', () => {
  const tag = { ...project(), id:'christmas-tag', format:{widthMm:50,heightMm:70,marginMm:2,dpi:300},
    margins:{defaultMm:2,maxMm:3,validationMm:[0,1,3]}, prebuiltPngPages:'all' };
  validateProjects([project(), tag]);
  assert.deepEqual(getMarginConfig(tag), {defaultMm:2,maxMm:3,values:[0,1,2,3],bundleValues:[1,3],validationMm:[0,1,3]});
  assert.equal(normalizeMargin('print', undefined, tag), 2);
  assert.equal(normalizeMargin(9, undefined, tag), 3);
  assert.equal(normalizeMargin('print'), 4);
  assert.equal(marginKey(2, tag), 'print');
  assert.equal(bundlePageIndex(1, tag), 0);
  assert.equal(bundlePageIndex(3, tag), 1);
  assert(hasPrebuiltPng('new-tag', tag));
  assert.equal(dimensions(tag.format).width, 591);
  assert.equal(dimensions(tag.format).height, 827);
  assert.deepEqual(selectProjects([project(), tag], ['--project=christmas-tag']), [tag]);
  assert.throws(() => selectProjects([project(), tag], ['--project=missing']), /Unknown project/);
});
