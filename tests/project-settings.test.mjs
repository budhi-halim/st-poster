import test from 'node:test';
import assert from 'node:assert/strict';
import { createProjectMarginPreferences, formatName, physicalSize, pixelDimensions, pixelSize } from '../app/project-settings.mjs';
import { marginControls } from '../app/margin-controls.mjs';

const bazaar = { id: 'bazaar-dec-2026', format: { widthMm: 210, heightMm: 297, marginMm: 4, dpi: 300 } };
const tags = { id: 'christmas-tag', format: { widthMm: 50, heightMm: 70, marginMm: 2, dpi: 300 }, margins: { defaultMm: 2, maxMm: 3, validationMm: [0, 1, 3] } };
const storage = initial => {
  const entries = new Map(Object.entries(initial || {}));
  return { getItem: key => entries.get(key) ?? null, setItem: (key, value) => entries.set(key, value) };
};

test('a new small-format project starts at its own default despite the saved Bazaar margin', () => {
  const host = storage({ 'sweet-times-poster-margin-mm': '8', 'sweet-times-poster-last-margin': '8' });
  const preferences = createProjectMarginPreferences(host);
  assert.deepEqual(preferences.get(bazaar), { margin: 8, lastNonzero: 8 });
  assert.deepEqual(preferences.get(tags), { margin: 2, lastNonzero: 2 });
  preferences.set(tags, 3);
  preferences.set(tags, 0);
  preferences.set(bazaar, 10);
  const restored = createProjectMarginPreferences(host);
  assert.deepEqual(restored.get(tags), { margin: 0, lastNonzero: 3 });
  assert.deepEqual(restored.get(bazaar), { margin: 10, lastNonzero: 10 });
  restored.set(tags, restored.get(tags).lastNonzero);
  assert.equal(restored.get(tags).margin, 3);
  assert.equal(restored.get(bazaar).margin, 10, 'switching projects does not overwrite the other setting');
});

test('stored values are constrained to each project and unavailable storage keeps sensible defaults', () => {
  const preferences = createProjectMarginPreferences(storage({ 'sweet-times-project-margins': JSON.stringify({
    'christmas-tag': { margin: 9, lastNonzero: 9 },
    'bazaar-dec-2026': { margin: 9, lastNonzero: 9 },
  }) }));
  assert.equal(preferences.get(tags).margin, 3);
  assert.equal(preferences.get(bazaar).margin, 9);
  const blocked = createProjectMarginPreferences({ getItem() { throw new Error('Blocked'); }, setItem() { throw new Error('Blocked'); } });
  assert.equal(blocked.get(tags).margin, 2);
  assert.equal(blocked.set(tags, 1).margin, 1);
});

test('physical size, raster size, and margin controls describe each actual print format', () => {
  assert.equal(formatName(tags), '50 × 70 mm');
  assert.equal(physicalSize(tags), '50 × 70 mm');
  assert.deepEqual(pixelDimensions(tags), { width: 591, height: 827, dpi: 300 });
  assert.equal(pixelSize(tags), '591 × 827 px · 300 DPI');
  assert.equal(formatName(bazaar), 'A4');
  assert.equal(pixelSize(bazaar), '2480 × 3508 px · 300 DPI');
  const tagControls = marginControls('tag-margin', undefined, { project: tags });
  assert.equal((tagControls.match(/max="3"/g) || []).length, 2);
  assert.equal((tagControls.match(/value="2"/g) || []).length, 2);
  assert(tagControls.includes('0–3 mm'));
  assert(tagControls.includes('The paper stays 50 × 70 mm'));
  assert(!tagControls.includes('A4'));
  const bazaarControls = marginControls('bazaar-margin', undefined, { project: bazaar });
  assert(bazaarControls.includes('max="10"'));
  assert(bazaarControls.includes('value="4"'));
});


test('merging tags carries a front-only margin preference while preserving an existing tag preference', () => {
  const frontOnly = createProjectMarginPreferences(storage({ 'sweet-times-project-margins': JSON.stringify({
    'christmas-tag-front': { margin: 0, lastNonzero: 1 }
  }) }));
  assert.deepEqual(frontOnly.get(tags), { margin: 0, lastNonzero: 1 });
  const both = createProjectMarginPreferences(storage({ 'sweet-times-project-margins': JSON.stringify({
    'christmas-tag-front': { margin: 1, lastNonzero: 1 },
    'christmas-tag': { margin: 3, lastNonzero: 3 }
  }) }));
  assert.deepEqual(both.get(tags), { margin: 3, lastNonzero: 3 });
});
