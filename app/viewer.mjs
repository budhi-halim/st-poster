import { esc } from '../posters/core.mjs';
import { getMarginConfig, marginKey, normalizeMargin, hasPrebuiltPng } from '../posters/margins.mjs';
import { marginControls, bindMarginControls, updateMarginControls } from './margin-controls.mjs';
import { createCanvasController } from './canvas.mjs';
import { ImageCache } from './image-cache.mjs';
import { assetUrl } from './download.mjs';
import { versioned } from './version.mjs';
import { formatName, physicalSize, pixelDimensions } from './project-settings.mjs';

const svg = body => `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true">${body}</svg>`;
const icon = {
  back: svg('<path d="m14 6-6 6 6 6"/>'),
  next: svg('<path d="m10 6 6 6-6 6"/>'),
  download: svg('<path d="M12 3v12m-4-4 4 4 4-4M4 16v4h16v-4"/>'),
  expand: svg('<path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5"/>'),
  grid: svg('<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>'),
  pages: svg('<rect x="8" y="4" width="12" height="16" rx="1"/><path d="M4 7v13a3 3 0 0 0 3 3"/>'),
  settings: svg('<path d="M4 6h16M4 12h16M4 18h16"/><circle cx="9" cy="6" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="8" cy="18" r="2"/>'),
  help: svg('<circle cx="12" cy="12" r="9"/><path d="M9.5 8.5a2.5 2.5 0 1 1 4.3 1.8c-1.2.7-1.8 1.2-1.8 2.7M12 17h.01"/>'),
};
const previews = new ImageCache();
const details = new ImageCache({ maxImages: 1, maxConcurrent: 1 });
const views = new Map();
const rails = new Map();
let saveTimer;
try {
  for (const [key, view] of JSON.parse(sessionStorage.getItem('sweet-times-cameras') || '[]')) views.set(key, view);
} catch {}
const keyFor = (project, page) => `${project.id}/${page.id}`;
const thumb = (project, page, mm) => versioned(`thumbnails/${project.id}/${marginKey(mm, project)}/${page.id}.webp`);
const preview = (project, page, mm) => versioned(`previews/${project.id}/${marginKey(mm, project)}/${page.id}.webp`);

export function createViewer({ main, project, page: initialPage, margin: initialMargin, onNavigate, onMargin, onNotice, getPreviousMargin }) {
  let page = initialPage;
  const marginConfig = getMarginConfig(project);
  let mm = normalizeMargin(initialMargin, marginConfig.defaultMm, project);
  let token = 0;
  let loadingTimer;
  let qualityTimer;
  let destroyed = false;
  let highResolutionKey = '';
  let controller;
  const $ = selector => main.querySelector(selector);
  const abort = new AbortController();
  const listen = (target, event, callback, options = {}) => target.addEventListener(event, callback, { ...options, signal: abort.signal });
  const count = project.pages.length;
  const dimensions = () => `${project.format.widthMm - mm * 2} × ${project.format.heightMm - mm * 2} mm`;
  const format = formatName(project);
  const pixels = pixelDimensions(project);
  const tile = (p, i, grid = false) => `<button class="page-tile ${p.id === page.id ? 'selected' : ''}" ${grid ? 'data-grid-page' : 'data-page-button'}="${p.id}" aria-label="View page ${i + 1}: ${esc(p.name)}" ${p.id === page.id ? 'aria-current="page"' : ''}><span class="rail-thumb"><img src="${thumb(project, p, mm)}" width="${project.format.widthMm}" height="${project.format.heightMm}" style="aspect-ratio:${project.format.widthMm}/${project.format.heightMm}" alt="" loading="lazy" decoding="async" data-viewer-thumb="${p.id}"></span><span class="rail-label"><small>${String(i + 1).padStart(2, '0')}</small><span>${esc(p.name)}</span></span></button>`;
  main.innerHTML = `<div class="viewer pages-open">
    <div class="project-toolbar"><a href="./" class="back-projects" data-home aria-label="All projects">${icon.back}<span>All projects</span></a><span class="toolbar-divider"></span><h1>${esc(project.title)}</h1><span class="toolbar-format">${format} · ${count} pages</span><button class="button subtle mobile-settings" id="open-print-settings" title="Print settings">${icon.settings}<span>Print</span></button><button class="button primary toolbar-download" data-download-project="${project.id}" data-current-page="${page.id}">${icon.download}<span>Download</span></button></div>
    <div class="viewer-layout">
      <aside class="page-rail" aria-label="Project pages" id="page-rail"><div class="rail-heading"><h2>Pages <span>${count}</span></h2><button class="icon-button" id="open-page-grid" title="See all pages" aria-label="See all pages">${icon.grid}</button></div><div class="page-list">${project.pages.map((p, i) => tile(p, i)).join('')}</div></aside>
      <section class="preview-section" aria-label="Poster preview"><div class="preview-topline"><span id="preview-page-label"></span><div class="preview-tools"><button class="icon-button" id="all-pages" aria-label="All pages overview" title="All pages">${icon.grid}</button><button class="icon-button" id="viewer-help" aria-label="Viewer controls and shortcuts" title="Controls and shortcuts (?)">${icon.help}</button><button class="icon-button" id="full-screen" aria-label="Enter full screen" title="Full screen (F)">${icon.expand}</button></div></div>
        <div class="poster-stage" id="poster-stage" tabindex="0" aria-label="Poster canvas. Use plus and minus to zoom, arrow keys to change pages."><div class="poster-stage-inner"><div class="poster-paper" id="poster-paper"><img id="poster-preview" alt="" draggable="false"></div></div></div>
        <div class="preview-loading" role="status" hidden>Preparing preview…</div><div class="preview-error" role="status" hidden><p>This preview could not load.</p><button class="button subtle" id="retry-preview">Try again</button></div>
        <div class="preview-controls"><div class="page-steppers"><button class="icon-button" id="toggle-pages" aria-label="Hide page thumbnails" aria-expanded="true" aria-controls="page-rail" title="Show or hide pages">${icon.pages}</button><span class="control-divider"></span><button class="icon-button" id="previous-page" aria-label="Previous page" title="Previous page (←)">${icon.back}</button><label class="page-number"><span class="sr-only">Go to page</span><input id="page-number" type="number" min="1" max="${count}" step="1" inputmode="numeric"><span> / ${count}</span></label><button class="icon-button" id="next-page" aria-label="Next page" title="Next page (→)">${icon.next}</button></div>
          <div class="zoom-controls"><button class="icon-button" id="zoom-out" aria-label="Zoom out" title="Zoom out (−)">−</button><input id="zoom-slider" type="range" min="10" max="300" step="1" aria-label="Canvas zoom"><button class="icon-button" id="zoom-in" aria-label="Zoom in" title="Zoom in (+)">+</button><label class="zoom-percent"><input id="zoom-percent" type="number" min="10" max="300" step="1" inputmode="numeric" aria-label="Zoom percentage"><span>%</span></label><select id="zoom-preset" aria-label="Zoom preset"><option value="fit">Fit</option><option value="width">Fit width</option><option value="1">100%</option><option value="manual" hidden>Custom</option></select></div></div>
      </section>
      <aside class="design-details"><div class="detail-eyebrow" id="detail-page-number"></div><h2 id="detail-page-name"></h2><p class="design-description" id="detail-description"></p><div class="details-rule"></div><section aria-labelledby="print-settings-title"><h3 id="print-settings-title">Print settings</h3>${marginControls('viewer-margin', mm, { project })}<dl class="dimensions"><div><dt>Paper size</dt><dd>${physicalSize(project)}</dd></div><div><dt>Design area</dt><dd data-design-area>${dimensions()}</dd></div></dl></section><div class="details-rule"></div><section class="export-details"><h3>Files</h3><dl><div><dt>PDF</dt><dd>${esc(format)} · vector text</dd></div><div><dt>PNG</dt><dd>${pixels.width} × ${pixels.height} px<br>${pixels.dpi} DPI</dd></div></dl></section><button class="button primary detail-download" data-download-project="${project.id}" data-current-page="${page.id}">${icon.download} Download page</button><button class="text-button" data-download-project="${project.id}">Download multiple pages</button></aside>
    </div><div class="sr-only" id="page-announcement" aria-live="polite" aria-atomic="true"></div>
    <dialog class="page-grid-dialog" id="pages-dialog" aria-labelledby="pages-title"><div class="dialog-heading"><div><span class="eyebrow">${esc(project.title)}</span><h2 id="pages-title">All pages</h2></div><button class="icon-button dialog-close" data-close-dialog aria-label="Close all pages">×</button></div><div class="overview-grid">${project.pages.map((p, i) => tile(p, i, true)).join('')}</div></dialog>
    <dialog id="print-dialog" class="print-dialog" aria-labelledby="mobile-print-title"><div class="dialog-heading"><h2 id="mobile-print-title">Print settings</h2><button class="icon-button dialog-close" data-close-dialog aria-label="Close print settings">×</button></div><div class="settings-dialog-body">${marginControls('mobile-margin', mm, { project })}<dl class="dimensions"><div><dt>Paper size</dt><dd>${physicalSize(project)}</dd></div><div><dt>Design area</dt><dd data-design-area>${dimensions()}</dd></div></dl><p class="settings-note">Your preview and downloads use the same margin.</p><button class="button primary" data-close-dialog>Done</button></div></dialog>
    <dialog id="help-dialog" class="help-dialog" aria-labelledby="help-title"><div class="dialog-heading"><h2 id="help-title">Viewer controls</h2><button class="icon-button dialog-close" data-close-dialog aria-label="Close viewer controls">×</button></div><div class="help-body"><h3>Mouse & keyboard</h3><dl><div><dt>Zoom the poster</dt><dd>Ctrl / ⌘ + scroll</dd></div><div><dt>Pan when zoomed</dt><dd>Drag, or scroll</dd></div><div><dt>Change page</dt><dd>← / →</dd></div><div><dt>Zoom in / out</dt><dd>+ / −</dd></div><div><dt>Fit the page</dt><dd>0</dd></div><div><dt>Actual size</dt><dd>1</dd></div><div><dt>Full screen</dt><dd>F</dd></div></dl><h3>Touch</h3><p>Swipe horizontally to change pages when the poster fits. Pinch with two fingers to zoom, then drag to explore details. Double-tap to switch between Fit and detail.</p><p>Your zoom and position are remembered for each page.</p></div></dialog>
  </div>`;
  document.body.classList.add('viewer-open');

  function saveView(view = controller?.getView()) {
    if (!view || destroyed) return;
    views.set(keyFor(project, page), view);
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => { try { sessionStorage.setItem('sweet-times-cameras', JSON.stringify([...views].slice(-80))); } catch {} }, 200);
  }
  function reflectZoom(view) {
    saveView(view);
    const percent = Math.round(view.scale * 100);
    $('#zoom-slider').value = percent;
    $('#zoom-slider').setAttribute('aria-valuetext', `${percent} percent`);
    if (document.activeElement !== $('#zoom-percent')) $('#zoom-percent').value = percent;
    $('#zoom-preset').value = view.mode === 'manual' ? (Math.abs(view.scale - 1) < .001 ? '1' : 'manual') : view.mode;
    $('#zoom-out').disabled = !view.canZoomOut;
    $('#zoom-in').disabled = !view.canZoomIn;
    clearTimeout(qualityTimer);
    if (view.scale > 1.2) qualityTimer = setTimeout(improveResolution, 180);
  }
  controller = createCanvasController({ stage: $('#poster-stage'), paper: $('#poster-paper'), width: project.format.widthMm * 96 / 25.4, height: project.format.heightMm * 96 / 25.4, onChange: reflectZoom, onNavigate: direction => step(direction, 'swipe') });

  function step(direction, source = 'stepper') {
    const index = project.pages.indexOf(page) + direction;
    if (index >= 0 && index < count) onNavigate(project.pages[index], { source });
  }
  function revealTile() {
    const tile = $(`[data-page-button="${page.id}"]`), list = $('.page-list');
    const r = tile.getBoundingClientRect(), box = list.getBoundingClientRect();
    if (getComputedStyle(list).flexDirection === 'row') {
      if (r.left < box.left) list.scrollLeft -= box.left - r.left + 8;
      else if (r.right > box.right) list.scrollLeft += r.right - box.right + 8;
    } else {
      if (r.top < box.top) list.scrollTop -= box.top - r.top + 8;
      else if (r.bottom > box.bottom) list.scrollTop += r.bottom - box.bottom + 8;
    }
  }
  function reflectPage() {
    const index = project.pages.indexOf(page);
    document.title = `${page.name} — ${project.title} — Sweet Times`;
    $('#preview-page-label').textContent = `${String(index + 1).padStart(2, '0')} / ${String(count).padStart(2, '0')} · ${page.name}`;
    $('#detail-page-number').textContent = `PAGE ${String(index + 1).padStart(2, '0')}`;
    $('#detail-page-name').textContent = page.name;
    $('#detail-description').textContent = project.id === 'bazaar-dec-2026'
      ? (index < 2 ? (index === 0 ? 'Final design · original toppings' : 'Final design · includes Saus mayo') : (page.hasPhoto ? 'Product images' : 'No product images'))
      : (page.description || project.description || 'Print design');
    $('#page-number').value = index + 1;
    $('#previous-page').disabled = index === 0;
    $('#next-page').disabled = index === count - 1;
    main.querySelectorAll('[data-current-page]').forEach(button => { button.dataset.currentPage = page.id; });
    main.querySelectorAll('[data-page-button], [data-grid-page]').forEach(button => {
      const selected = (button.dataset.pageButton || button.dataset.gridPage) === page.id;
      button.classList.toggle('selected', selected);
      if (selected) button.setAttribute('aria-current', 'page'); else button.removeAttribute('aria-current');
    });
    $('#page-announcement').textContent = `Page ${index + 1} of ${count}: ${page.name}`;
  }
  function workingSet() {
    const index = project.pages.indexOf(page);
    const alternate = mm ? 0 : normalizeMargin(getPreviousMargin?.(), marginConfig.defaultMm, project) || marginConfig.defaultMm;
    const neighbors = [page, project.pages[index + 1], project.pages[index - 1], project.pages[index + 2]].filter(Boolean);
    return [...new Set([preview(project, page, mm), preview(project, page, alternate), ...neighbors.slice(1).map(p => preview(project, p, mm)), ...(project.pages[index + 1] ? [preview(project, project.pages[index + 1], alternate)] : [])])].slice(0, previews.maxImages);
  }
  function display(image, quality = 'preview') {
    image.id = 'poster-preview'; image.alt = `${page.name} — ${project.title} — ${mm} mm margin per side`;
    image.draggable = false; image.dataset.quality = quality;
    $('#poster-paper').replaceChildren(image);
  }
  async function updatePreview(retry = false) {
    const request = ++token;
    highResolutionKey = '';
    clearTimeout(loadingTimer);
    $('.preview-error').hidden = true;
    $('.preview-loading').hidden = true;
    $('#poster-stage').setAttribute('aria-busy', 'true');
    const url = preview(project, page, mm);
    const ready = previews.peek(url);
    const work = workingSet();
    previews.setWorkingSet(work);
    if (ready) display(ready);
    else {
      const small = new Image(); small.src = thumb(project, page, mm); small.alt = `${page.name} — loading preview`; small.draggable = false;
      small.decode().then(() => { if (!destroyed && token === request && !previews.peek(url)) display(small, 'thumbnail'); }).catch(() => {});
      loadingTimer = setTimeout(() => { if (token === request && !destroyed) $('.preview-loading').hidden = false; }, 250);
    }
    try {
      const image = ready || await previews.load(url, { priority: 'high', retry });
      if (destroyed || token !== request) return;
      display(image);
      previews.prefetch(work.slice(1));
      if (controller.getView().scale > 1.2) improveResolution();
    } catch (error) {
      if (destroyed || token !== request || error.name === 'AbortError') return;
      $('.preview-error').hidden = false;
    } finally {
      if (!destroyed && token === request) { clearTimeout(loadingTimer); $('.preview-loading').hidden = true; $('#poster-stage').setAttribute('aria-busy', 'false'); }
    }
  }
  async function improveResolution() {
    // Keep the print-size image out of the working set until it is useful.
    if (destroyed || controller.getView().scale <= 1.2 || (mm !== 0 && mm !== marginConfig.defaultMm) || !hasPrebuiltPng(page.id, project)) return;
    const displayed = $('#poster-preview');
    if (!displayed?.dataset.quality || pixels.width <= displayed.naturalWidth) return;
    const url = versioned(assetUrl(project.id, page.id, mm, 'png', project));
    if (highResolutionKey === url) return;
    highResolutionKey = url;
    const request = token;
    details.setWorkingSet([url]);
    try { const image = await details.load(url); if (!destroyed && request === token && controller.getView().scale > 1.2) display(image, 'print'); }
    catch { if (request === token) highResolutionKey = ''; }
  }
  function setPage(next, { source = 'history' } = {}) {
    if (next.id === page.id) return;
    const old = controller.getView(); saveView(old);
    page = next;
    const restored = views.get(keyFor(project, page)) || old;
    reflectPage();
    controller.setView(restored);
    updatePreview();
    if (source !== 'thumbnail') revealTile();
  }
  function setMargin(value) {
    const next = normalizeMargin(value, marginConfig.defaultMm, project);
    if (next === mm) return;
    mm = next;
    updateMarginControls(mm, main, project);
    main.querySelectorAll('[data-design-area]').forEach(node => { node.textContent = dimensions(); });
    main.querySelectorAll('[data-viewer-thumb]').forEach(image => { const p = project.pages.find(p => p.id === image.dataset.viewerThumb); image.src = thumb(project, p, mm); });
    updatePreview();
  }
  function openDialog(id) { const dialog = $(id); dialog.showModal(); }
  main.querySelectorAll('dialog').forEach(dialog => {
    listen(dialog, 'click', event => {
      if (event.target.closest('[data-close-dialog]')) dialog.close();
      else if (event.target === dialog) { const r = dialog.getBoundingClientRect(); if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) dialog.close(); }
    });
  });
  bindMarginControls(main, onMargin, getPreviousMargin, project);
  main.querySelectorAll('[data-page-button]').forEach(button => listen(button, 'click', () => onNavigate(project.pages.find(p => p.id === button.dataset.pageButton), { source: 'thumbnail' })));
  main.querySelectorAll('[data-grid-page]').forEach(button => listen(button, 'click', () => { $('#pages-dialog').close(); onNavigate(project.pages.find(p => p.id === button.dataset.gridPage), { source: 'grid' }); }));
  listen($('#open-page-grid'), 'click', () => openDialog('#pages-dialog'));
  listen($('#all-pages'), 'click', () => openDialog('#pages-dialog'));
  listen($('#viewer-help'), 'click', () => openDialog('#help-dialog'));
  listen($('#open-print-settings'), 'click', () => openDialog('#print-dialog'));
  listen($('#previous-page'), 'click', () => step(-1));
  listen($('#next-page'), 'click', () => step(1));
  const jump = () => { const number = Math.max(1, Math.min(count, Math.round(Number($('#page-number').value) || 1))); onNavigate(project.pages[number - 1], { source: 'number' }); $('#page-number').value = number; };
  listen($('#page-number'), 'change', jump);
  listen($('#page-number'), 'keydown', event => { if (event.key === 'Enter') { event.preventDefault(); jump(); $('#page-number').blur(); } });
  listen($('#zoom-in'), 'click', () => controller.zoomBy(.1));
  listen($('#zoom-out'), 'click', () => controller.zoomBy(-.1));
  listen($('#zoom-slider'), 'input', event => controller.setZoom(Number(event.target.value) / 100));
  const commitZoom = () => { controller.setZoom((Number($('#zoom-percent').value) || 100) / 100); $('#zoom-percent').value = Math.round(controller.getView().scale * 100); };
  listen($('#zoom-percent'), 'change', commitZoom);
  listen($('#zoom-percent'), 'keydown', event => { if (event.key === 'Enter') { event.preventDefault(); commitZoom(); $('#zoom-percent').blur(); } });
  listen($('#zoom-preset'), 'change', event => controller.setZoom(['fit', 'width'].includes(event.target.value) ? event.target.value : Number(event.target.value)));
  listen($('#toggle-pages'), 'click', () => { const open = $('.viewer').classList.toggle('pages-open'); $('#toggle-pages').setAttribute('aria-expanded', String(open)); $('#toggle-pages').setAttribute('aria-label', `${open ? 'Hide' : 'Show'} page thumbnails`); });
  listen($('#retry-preview'), 'click', () => updatePreview(true));
  function updateFullscreen() { const active = Boolean(document.fullscreenElement) || $('.preview-section').classList.contains('is-expanded'); $('#full-screen').setAttribute('aria-label', active ? 'Exit full screen' : 'Enter full screen'); $('#full-screen').title = active ? 'Exit full screen (Esc)' : 'Full screen (F)'; }
  async function toggleFullscreen() {
    const section = $('.preview-section');
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (section.classList.contains('is-expanded')) section.classList.remove('is-expanded');
      else if (document.fullscreenEnabled && section.requestFullscreen) await section.requestFullscreen();
      else section.classList.add('is-expanded');
    } catch { section.classList.toggle('is-expanded'); }
    updateFullscreen();
  }
  listen($('#full-screen'), 'click', toggleFullscreen);
  listen(document, 'fullscreenchange', updateFullscreen);
  listen(document, 'keydown', event => {
    if (document.querySelector('dialog[open]') || event.target.closest('input,textarea,select,[contenteditable="true"]') || event.ctrlKey || event.metaKey || event.altKey) return;
    const actions = { ArrowLeft: () => step(-1, 'keyboard'), ArrowRight: () => step(1, 'keyboard'), '+': () => controller.zoomBy(.1), '=': () => controller.zoomBy(.1), '-': () => controller.zoomBy(-.1), '0': () => controller.fit(), '1': () => controller.setZoom(1), f: toggleFullscreen, F: toggleFullscreen, '?': () => openDialog('#help-dialog'), Escape: () => { $('.preview-section').classList.remove('is-expanded'); updateFullscreen(); } };
    if (actions[event.key]) { event.preventDefault(); actions[event.key](); }
  });
  reflectPage();
  controller.setView(views.get(keyFor(project, page)) || { mode: 'fit', scale: 1, centerX: .5, centerY: .5 });
  updatePreview();
  const rail = rails.get(project.id);
  if (rail) { $('.page-list').scrollTop = rail.top; $('.page-list').scrollLeft = rail.left; }
  else if (page.id !== project.pages[0].id) revealTile();
  return {
    project, setPage, setMargin,
    destroy() {
      saveView(); rails.set(project.id, { top: $('.page-list').scrollTop, left: $('.page-list').scrollLeft });
      destroyed = true; ++token; abort.abort(); clearTimeout(loadingTimer); clearTimeout(qualityTimer); controller.destroy();
      main.querySelectorAll('dialog[open]').forEach(dialog => dialog.close());
    },
  };
}
