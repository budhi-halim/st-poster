import test from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';
import { getProject, renderPage } from '../posters/registry.mjs';
import { getMarginConfig, marginKey, bundlePageIndex } from '../posters/margins.mjs';
import { dimensions, validateProjects } from '../scripts/export-contract.mjs';
import { christmasDesigns } from '../posters/christmas-tag/designs.mjs';

test('Christmas Tag retains approved back order, artwork, and exact supplied wording', () => {
  const project = getProject('christmas-tag');
  assert.equal(project.title, 'Christmas Tag');
  const backPages = project.pages.filter(page => page.side === 'back');
  assert.deepEqual(backPages.map(page => page.id), [
    'holly-arch', 'holly-arch-logo-b', 'holly-arch-logo-c', 'holly-arch-logo-d',
    'reference-botanical', 'wreath-seal', 'nordic-stars', 'ribbon-corner', 'midnight-star'
  ]);
  validateProjects([project]);
  const window = new Window();
  const artworkSources = new Set();
  for (const page of backPages) {
    const approved = christmasDesigns.find(design => design.id === page.id);
    assert.equal(page.name, `Back — ${approved.name}`);
    assert.equal(renderPage(project.id, page.id), approved.render(), `${page.id}: side labels must not alter approved artwork`);
    window.document.body.innerHTML = renderPage(project.id, page.id);
    const copy = selector => window.document.querySelector(selector).textContent.replace(/\s+/g, ' ').trim();
    assert.equal(copy('[data-copy="main"]'), 'The Christmas wreath and stars are crafted from Sweet Times fresh tempeh.', page.id);
    assert.equal(copy('[data-copy="care"]'), 'Keep refrigerated. Best consumed within one week.', page.id);
    assert.equal(copy('[data-copy="closing"]'), 'Enjoy your Sweet Times', page.id);
    assert.equal(window.document.body.textContent.replace(/\s+/g, ' ').trim(),
      'The Christmas wreath and stars are crafted from Sweet Times fresh tempeh. Keep refrigerated. Best consumed within one week. Enjoy your Sweet Times', page.id);
    artworkSources.add(window.document.querySelector('.ct-background').getAttribute('src'));
  }
  assert.equal(artworkSources.size, 6);
  window.happyDOM.abort();
});

test('Christmas Tag uses 5 × 7 cm, 2 mm default, and only the requested 0/1/3 layout checks', () => {
  const project = getProject('christmas-tag');
  const size = dimensions(project.format);
  assert.deepEqual([project.format.widthMm, project.format.heightMm], [50,70]);
  assert.deepEqual([size.width, size.height], [591,827]);
  assert.equal(project.format.dpi, 300);
  const margins = getMarginConfig(project);
  assert.equal(margins.defaultMm, 2);
  assert.deepEqual(margins.values, [0,1,2,3]);
  assert.deepEqual(margins.validationMm, [0,1,3]);
  assert.deepEqual(margins.bundleValues, [1,3]);
  assert.equal(marginKey(2, project), 'print');
  assert.equal(bundlePageIndex(1, project), 0);
  assert.equal(bundlePageIndex(3, project), 1);
  assert.equal(getProject('bazaar-dec-2026').pages.length, 13);
});
