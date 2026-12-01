import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';
import { projects } from '../posters/registry.mjs';

// Test the actual app's route/download wiring in a DOM host. Real poster
// rendering and browser layout are verified separately by the export workflow.
const window = new Window({ url: 'https://poster.example/?project=christmas-tag' });
const document = window.document;
document.body.innerHTML = '<main id="main" tabindex="-1"></main><dialog id="download-dialog"><h2 id="download-title"></h2><div id="download-body"></div></dialog><div id="toast"></div>';
window.ResizeObserver = class { observe() {} disconnect() {} };
window.scrollTo = () => {};
function MockImage() {
  const image = document.createElement('img');
  let src = '';
  Object.defineProperties(image, {
    naturalWidth: { get: () => 1400 }, complete: { get: () => true },
    src: { get: () => src, set: value => { src = String(value); queueMicrotask(() => image.onload?.()); } },
  });
  image.decode = () => Promise.resolve();
  return image;
}
for (const [key, value] of Object.entries({
  window, document, Image: MockImage, location: window.location, history: window.history,
  localStorage: window.localStorage, sessionStorage: window.sessionStorage,
  getComputedStyle: window.getComputedStyle.bind(window), AbortController: window.AbortController,
})) Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
window.localStorage.setItem('sweet-times-poster-margin-mm', '8');
window.localStorage.setItem('sweet-times-poster-last-margin', '8');
if (!projects.some(project => project.id === 'christmas-tag')) projects.push({
  id: 'christmas-tag', title: 'Christmas Tag', created: '2026-12-01', description: 'Christmas gift tags',
  format: { widthMm: 50, heightMm: 70, marginMm: 2, dpi: 300 },
  margins: { defaultMm: 2, maxMm: 3, validationMm: [0, 1, 3] }, prebuiltPngPages: 'all',
  pages: Array.from({ length: 6 }, (_, index) => ({ id: `tag-${index + 1}`, name: `Tag ${index + 1}` })),
});
const settle = async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); };
const home = async () => { document.querySelector('[data-home]').click(); await settle(); };
const openProject = async id => { document.querySelector(`[data-open-project="${id}"]`).click(); await settle(); };
const changeMargin = async value => {
  const input = document.querySelector('#viewer-margin-number');
  input.value = String(value); input.dispatchEvent(new window.Event('change', { bubbles: true }));
  await settle();
};

test('routes and downloads preserve distinct project margins and show the actual tag dimensions', async () => {
  await import('../app/app.mjs');
  await settle();
  assert.equal(document.querySelector('#viewer-margin-number').value, '2');
  assert.equal(document.querySelector('#viewer-margin-number').max, '3');
  await home(); await openProject('bazaar-dec-2026');
  assert.equal(document.querySelector('#viewer-margin-number').value, '8');
  await changeMargin(10);
  await home(); await openProject('christmas-tag');
  assert.equal(document.querySelector('#viewer-margin-number').value, '2', 'the Bazaar value does not become a clamped 3 mm tag margin');
  await changeMargin(3);
  document.querySelector('.toolbar-download').click();
  assert(document.querySelector('#download-status').textContent.includes('3 mm per side'));
  assert(document.querySelector('#download-status').textContent.includes('50 × 70 mm'));
  assert(document.querySelector('.resolution-note').textContent.includes('591 × 827 px'));
  assert.equal(document.querySelector('#download-margin-number').max, '3');
  document.querySelector('#cancel-download').click();
  await home(); await openProject('bazaar-dec-2026');
  assert.equal(document.querySelector('#viewer-margin-number').value, '10');
  window.history.replaceState({}, '', '?project=christmas-tag&margin=m1');
  window.dispatchEvent(new window.PopStateEvent('popstate'));
  await settle();
  assert.equal(document.querySelector('#viewer-margin-number').value, '1');
  document.querySelector('#viewer-margin').click(); await settle();
  assert.equal(document.querySelector('#viewer-margin-number').value, '0');
  document.querySelector('#viewer-margin').click(); await settle();
  assert.equal(document.querySelector('#viewer-margin-number').value, '1', 'turning a deep-linked margin back on restores that value');
  await home();
});

after(async () => { await window.happyDOM.abort(); });
