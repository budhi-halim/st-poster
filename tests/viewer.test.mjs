import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';

// Use a DOM host, not browser automation. Explicit geometry lets these tests
// isolate camera/state races; screenshots still verify actual responsive CSS.
const window = new Window({ url: 'https://poster.example/' });
const document = window.document;
const frames = new Map();
let frameId = 0;
window.requestAnimationFrame = callback => { frames.set(++frameId, callback); return frameId; };
window.cancelAnimationFrame = id => frames.delete(id);
window.ResizeObserver = class { observe() {} disconnect() {} };
const originalComputed = window.getComputedStyle.bind(window);
window.getComputedStyle = element => element.classList.contains('poster-stage-inner')
  ? { paddingLeft: '24px', paddingRight: '24px', paddingTop: '24px', paddingBottom: '24px' }
  : element.classList.contains('page-list') ? { flexDirection: 'column' } : originalComputed(element);
const box = (left, top, width, height) => ({ left, top, width, height, right: left + width, bottom: top + height, x: left, y: top, toJSON() { return this; } });
const paperSize = () => {
  const paper = document.querySelector('#poster-paper');
  return { width: parseFloat(paper?.style.width) || 400, height: parseFloat(paper?.style.height) || 566 };
};
Object.defineProperties(window.HTMLElement.prototype, {
  clientWidth: { configurable: true, get() { return this.id === 'poster-stage' ? 800 : 0; } },
  clientHeight: { configurable: true, get() { return this.id === 'poster-stage' ? 650 : 0; } },
  scrollWidth: { configurable: true, get() { return this.id === 'poster-stage' ? Math.max(800, paperSize().width + 48) : 0; } },
  scrollHeight: { configurable: true, get() { return this.id === 'poster-stage' ? Math.max(650, paperSize().height + 48) : 0; } },
});
window.HTMLElement.prototype.getBoundingClientRect = function () {
  if (this.id === 'poster-stage') return box(180, 100, 800, 650);
  if (this.id === 'poster-paper') {
    const stage = document.querySelector('#poster-stage'), size = paperSize();
    return box(180 + Math.max(24, (800 - size.width) / 2) - stage.scrollLeft,
      100 + Math.max(24, (650 - size.height) / 2) - stage.scrollTop, size.width, size.height);
  }
  if (this.classList.contains('page-list')) return box(0, 100, 160, 650);
  if (this.hasAttribute('data-page-button')) {
    const list = this.parentElement;
    return box(0, 100 + [...list.children].indexOf(this) * 160 - list.scrollTop, 150, 150);
  }
  return box(0, 0, 0, 0);
};

const delayed = new Set();
const pending = [];
function MockImage() {
  const image = document.createElement('img');
  let source = '', ready = false, version = 0, resolveDecode;
  let decoded = Promise.resolve();
  Object.defineProperties(image, {
    naturalWidth: { configurable: true, get: () => ready ? 1400 : 0 },
    complete: { configurable: true, get: () => ready },
    src: {
      configurable: true, get: () => source,
      set(value) {
        source = String(value); ready = false; const current = ++version;
        decoded = new Promise(resolve => { resolveDecode = resolve; });
        const finish = () => { if (current !== version || !source) return; ready = true; resolveDecode(); image.onload?.(); };
        if ([...delayed].some(fragment => source.includes(fragment))) pending.push({ source, finish });
        else if (source) queueMicrotask(finish);
      },
    },
  });
  image.decode = () => decoded;
  return image;
}
for (const [name, value] of Object.entries({ window, document, Image: MockImage, getComputedStyle: window.getComputedStyle,
  sessionStorage: window.sessionStorage, AbortController: window.AbortController })) {
  Object.defineProperty(globalThis, name, { configurable: true, value, writable: true });
}
const { createViewer } = await import(process.env.ST_TEST_BUILT_VIEWER ? '../dist/app/viewer.mjs' : '../app/viewer.mjs');

const projectFor = id => ({ id, title: 'Viewer regression', format: { name: 'A4', widthMm: 210, heightMm: 297, marginMm: 4, dpi: 300 },
  pages: [{ id: 'maskot', name: 'Maskot' }, { id: 'maskot-mayo', name: 'Maskot — Mayo' }, { id: 'album', name: 'Album' }] });
function mount(id, overrides = {}) {
  document.body.innerHTML = '<main id="main"></main>';
  const main = document.querySelector('main'), project = { ...projectFor(id), ...overrides };
  let viewer;
  viewer = createViewer({ main, project, page: project.pages[0], margin: overrides.margins ? undefined : 4,
    onNavigate: (page, options) => viewer.setPage(page, options), onMargin: mm => viewer.setMargin(mm),
    onNotice() {}, getPreviousMargin: () => project.margins?.defaultMm ?? 4 });
  return { viewer, project, main };
}
async function settle() {
  for (let i = 0; i < 10; i++) await Promise.resolve();
  const callbacks = [...frames.values()]; frames.clear(); callbacks.forEach(callback => callback(performance.now()));
  for (let i = 0; i < 10; i++) await Promise.resolve();
}
async function setZoom(percent) {
  const input = document.querySelector('#zoom-percent'); input.value = String(percent);
  input.dispatchEvent(new window.Event('change', { bubbles: true }));
  await settle();
}
const close = async viewer => { viewer.destroy(); pending.splice(0).forEach(item => item.finish()); delayed.clear(); await settle(); };

test('thumbnail selection retains the rail nodes, order, and exact scroll offset', async () => {
  const { viewer, main } = mount('test-stable-rail');
  try {
    await settle();
    const rail = main.querySelector('.page-list'), tiles = [...rail.children];
    rail.scrollTop = 333;
    tiles[1].click();
    await settle();
    assert.equal(main.querySelector('.page-list'), rail);
    assert.deepEqual([...rail.children], tiles);
    assert.equal(rail.scrollTop, 333);
    assert.equal(tiles[1].getAttribute('aria-current'), 'page');
    assert.equal(tiles[0].hasAttribute('aria-current'), false);
  } finally { await close(viewer); }
});

test('returning to a page restores its own zoom and focal position', async () => {
  const { viewer, project, main } = mount('test-page-cameras');
  try {
    await settle(); await setZoom(110);
    const stage = main.querySelector('#poster-stage'); stage.scrollLeft = 50; stage.scrollTop = 200;
    viewer.setPage(project.pages[1], { source: 'thumbnail' });
    await settle(); await setZoom(75); stage.scrollTop = 100;
    viewer.setPage(project.pages[0], { source: 'thumbnail' });
    await settle();
    assert.equal(main.querySelector('#zoom-percent').value, '110');
    assert(Math.abs(stage.scrollLeft - 50) < .01);
    assert(Math.abs(stage.scrollTop - 200) < .01);
    viewer.setPage(project.pages[1], { source: 'thumbnail' }); await settle();
    assert.equal(main.querySelector('#zoom-percent').value, '75');
    assert(Math.abs(stage.scrollTop - 100) < .01);
  } finally { await close(viewer); }
});

test('changing margin preserves the camera and updates print dimensions consistently', async () => {
  const { viewer, main } = mount('test-margin-camera');
  try {
    await settle(); await setZoom(110);
    const stage = main.querySelector('#poster-stage'); stage.scrollLeft = 30; stage.scrollTop = 180;
    const width = main.querySelector('#poster-paper').style.width;
    viewer.setMargin(10); await settle();
    assert.equal(main.querySelector('#poster-paper').style.width, width);
    assert.equal(stage.scrollLeft, 30); assert.equal(stage.scrollTop, 180);
    assert.equal(main.querySelector('#zoom-percent').value, '110');
    assert.deepEqual([...main.querySelectorAll('[data-design-area]')].map(node => node.textContent), ['190 × 277 mm', '190 × 277 mm']);
    assert([...main.querySelectorAll('[data-margin-number]')].every(input => input.value === '10'));
  } finally { await close(viewer); }
});

test('an old preview resolving late cannot replace the newly selected page', async () => {
  delayed.add('previews/test-stale-preview/print/maskot.webp');
  const { viewer, project, main } = mount('test-stale-preview');
  try {
    await settle();
    assert(pending.some(image => image.source.includes('/maskot.webp')));
    viewer.setPage(project.pages[1], { source: 'thumbnail' }); await settle();
    assert(main.querySelector('#poster-preview').src.includes('/maskot-mayo.webp'));
    pending.splice(0).forEach(item => item.finish()); await settle();
    assert(main.querySelector('#poster-preview').src.includes('/maskot-mayo.webp'));
    assert(main.querySelector('#poster-preview').alt.includes('Maskot — Mayo'));
  } finally { await close(viewer); }
});

test('small-format projects use their own margins, dimensions, previews, and design descriptions', async () => {
  const { viewer, main } = mount('test-christmas-tag', {
    description: 'Christmas gift tags',
    format: { widthMm: 50, heightMm: 70, marginMm: 2, dpi: 300 },
    margins: { defaultMm: 2, maxMm: 3, validationMm: [0, 1, 3] },
    prebuiltPngPages: 'all',
  });
  try {
    await settle();
    assert([...main.querySelectorAll('[data-margin-number]')].every(input => input.value === '2' && input.max === '3'));
    assert.deepEqual([...main.querySelectorAll('[data-design-area]')].map(node => node.textContent), ['46 × 66 mm', '46 × 66 mm']);
    assert(main.querySelector('#print-dialog').textContent.includes('50 × 70 mm'));
    assert(main.querySelector('.export-details').textContent.includes('591 × 827 px'));
    assert(!main.querySelector('.design-details').textContent.includes('A4'));
    assert.equal(main.querySelector('#detail-description').textContent, 'Christmas gift tags');
    assert(main.querySelector('#poster-preview').src.includes('/print/'));
    const thumb = main.querySelector('[data-viewer-thumb]');
    assert.equal(thumb.getAttribute('width'), '50');
    assert.equal(thumb.getAttribute('height'), '70');
    viewer.setMargin(10); await settle();
    assert([...main.querySelectorAll('[data-margin-number]')].every(input => input.value === '3'));
    assert.deepEqual([...main.querySelectorAll('[data-design-area]')].map(node => node.textContent), ['44 × 64 mm', '44 × 64 mm']);
    assert(main.querySelector('#poster-preview').src.includes('/m3/'));
  } finally { await close(viewer); }
});

after(async () => { await window.happyDOM.abort(); });
