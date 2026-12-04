import { getMarginConfig, bundlePageIndex, hasPrebuiltPng, normalizeMargin, marginKey } from '../posters/margins.mjs';
import { versioned } from './version.mjs';

// Downloads come from the print artboards, never from a reduced-size preview.
const bundleCache = new Map();
let pdfRenderer;
const cancelled = () => new DOMException('Cancelled', 'AbortError');
const checkAbort = signal => { if (signal?.aborted) throw cancelled(); };
const yieldTask = () => new Promise(resolve => setTimeout(resolve, 0));
const usesProjectBundle = project => project?.pdfPackaging === 'project-margins';
const bundlesAllMargins = project => project?.pdfPackaging === 'all-margins' || usesProjectBundle(project);
const storedMarginValues = project => {
  const config = getMarginConfig(project);
  return bundlesAllMargins(project) ? config.values : config.bundleValues;
};

export function safeFilename(text) {
  return String(text).normalize('NFKD').replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/^-+|-+$/g, '');
}

export function orderedSelection(project, selected) {
  return project.pages.filter(page => selected.has(page.id));
}

export function marginBundleUrl(projectId, pageId, project) {
  if (usesProjectBundle(project)) return `exports/${encodeURIComponent(projectId)}/margins/all.pdf`;
  return `exports/${encodeURIComponent(projectId)}/margins/${encodeURIComponent(pageId)}.pdf`;
}

export function marginBundlePageIndex(margin, project, page) {
  const index = bundlesAllMargins(project)
    ? storedMarginValues(project).indexOf(normalizeMargin(margin, undefined, project))
    : bundlePageIndex(margin, project);
  if (index < 0) throw new Error(`The 0 mm and ${getMarginConfig(project).defaultMm} mm PDFs are direct files, not bundle pages.`);
  if (usesProjectBundle(project)) {
    const id = typeof page === 'string' ? page : page?.id;
    const designIndex = project.pages.findIndex(candidate => candidate.id === id);
    if (designIndex < 0) throw new Error('Choose a page from this project before downloading.');
    return designIndex * storedMarginValues(project).length + index;
  }
  return index;
}

/** Raw export URL. Bundled PDF URLs are source documents, not single pages. */
export function assetUrl(projectId, pageId, margin, extension, project) {
  if (!['pdf', 'png'].includes(extension)) throw new TypeError('Choose PDF or PNG.');
  const mm = normalizeMargin(margin, undefined, project);
  if (bundlesAllMargins(project) || (mm !== 0 && mm !== getMarginConfig(project).defaultMm)) {
    if (extension === 'png') throw new Error('Bundled-margin PNGs must be rendered with getPageBytes().');
    return marginBundleUrl(projectId, pageId, project);
  }
  return `exports/${encodeURIComponent(projectId)}/${marginKey(mm, project)}/${encodeURIComponent(pageId)}.${extension}`;
}

const marginSuffix = (margin, project) => {
  const mm = normalizeMargin(margin, undefined, project);
  return mm ? `${mm}mm-margin` : 'no-margin';
};

export function pageFilename(project, page, margin, extension) {
  const index = String(project.pages.findIndex(candidate => candidate.id === page.id) + 1).padStart(2, '0');
  return `${safeFilename(project.title)}_${index}_${safeFilename(page.name)}_${marginSuffix(margin, project)}.${extension}`;
}

async function fetchBytes(url, signal) {
  checkAbort(signal);
  const response = await fetch(new URL(versioned(url), document.baseURI), { signal });
  if (!response.ok) throw new Error(`The print file is unavailable (${response.status}). Please try again.`);
  const bytes = new Uint8Array(await response.arrayBuffer());
  checkAbort(signal);
  return bytes;
}

async function fetchBundle(url, signal) {
  checkAbort(signal);
  let bytes = bundleCache.get(url);
  if (!bytes) bytes = await fetchBytes(url, signal);
  bundleCache.delete(url);
  bundleCache.set(url, bytes);
  const lowMemory = globalThis.navigator?.deviceMemory && globalThis.navigator.deviceMemory <= 2;
  const byteBudget = (lowMemory ? 16 : 48) * 1024 * 1024;
  const cachedBytes = () => [...bundleCache.values()].reduce((size, value) => size + value.byteLength, 0);
  while (bundleCache.size > 2 || cachedBytes() > byteBudget) bundleCache.delete(bundleCache.keys().next().value);
  return bytes;
}

function pdfDocumentClass() {
  const PDFDocument = globalThis.PDFLib?.PDFDocument ?? globalThis.window?.PDFLib?.PDFDocument;
  if (!PDFDocument) throw new Error('The PDF library could not load. Refresh this page and try again.');
  return PDFDocument;
}

async function extractBundledPages(bytes, indices, margin, { PDFDocument = pdfDocumentClass(), signal, project, title } = {}) {
  checkAbort(signal);
  const source = await PDFDocument.load(bytes);
  const expectedPages = storedMarginValues(project).length * (usesProjectBundle(project) ? project.pages.length : 1);
  if (source.getPageCount() !== expectedPages) {
    throw new Error('This margin file is incomplete. Please reload after publishing finishes.');
  }
  checkAbort(signal);
  const output = await PDFDocument.create();
  const pages = await output.copyPages(source, indices);
  for (const page of pages) output.addPage(page);
  if (title) output.setTitle(title);
  output.setAuthor('Sweet Times');
  output.setSubject(`${normalizeMargin(margin, undefined, project)} mm margin per side`);
  const result = await output.save();
  checkAbort(signal);
  return result;
}

export async function extractMarginPdf(bytes, margin, { PDFDocument = pdfDocumentClass(), signal, project, page } = {}) {
  checkAbort(signal);
  const index = marginBundlePageIndex(margin, project, page);
  return extractBundledPages(bytes, [index], margin, { PDFDocument, signal, project });
}

const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  crcTable[n] = c >>> 0;
}

export function crc32(bytes, start = 0, end = bytes.length) {
  let crc = 0xffffffff;
  for (let i = start; i < end; i++) crc = crcTable[(crc ^ bytes[i]) & 255] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

/** Replace PNG physical-resolution metadata with an explicit dots-per-inch value. */
export function pngWithResolution(input, dpi = 300) {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  const signature = [137, 80, 78, 71, 13, 10, 26, 10];
  if (!signature.every((value, index) => bytes[index] === value)) throw new Error('Invalid PNG signature.');
  if (!Number.isFinite(dpi) || dpi <= 0 || dpi > 100_000) throw new Error('Invalid PNG resolution.');
  const dataView = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const resolution = new Uint8Array(21);
  const resolutionView = new DataView(resolution.buffer);
  resolutionView.setUint32(0, 9);
  resolution.set([112, 72, 89, 115], 4); // pHYs
  const pixelsPerMetre = Math.round(dpi / 0.0254);
  resolutionView.setUint32(8, pixelsPerMetre);
  resolutionView.setUint32(12, pixelsPerMetre);
  resolution[16] = 1; // Metres, rather than an unspecified pixel aspect ratio.
  resolutionView.setUint32(17, crc32(resolution, 4, 17));
  const chunks = [bytes.subarray(0, 8)];
  let offset = 8;
  let first = true;
  let ended = false;
  while (offset < bytes.length) {
    if (offset + 12 > bytes.length) throw new Error('Truncated PNG chunk.');
    const length = dataView.getUint32(offset);
    const end = offset + 12 + length;
    if (end > bytes.length) throw new Error('Truncated PNG chunk.');
    const type = String.fromCharCode(...bytes.subarray(offset + 4, offset + 8));
    if (first && (type !== 'IHDR' || length !== 13)) throw new Error('Invalid PNG header.');
    if (dataView.getUint32(end - 4) !== crc32(bytes, offset + 4, end - 4)) throw new Error('Invalid PNG checksum.');
    if (type !== 'pHYs') chunks.push(bytes.subarray(offset, end));
    if (first) chunks.push(resolution);
    first = false;
    offset = end;
    if (type === 'IEND') {
      if (length !== 0 || offset !== bytes.length) throw new Error('Invalid PNG ending.');
      ended = true;
      break;
    }
  }
  if (!ended) throw new Error('Incomplete PNG image.');
  const output = new Uint8Array(chunks.reduce((size, chunk) => size + chunk.length, 0));
  let position = 0;
  for (const chunk of chunks) { output.set(chunk, position); position += chunk.length; }
  return output;
}

async function loadPdfRenderer() {
  if (!pdfRenderer) {
    pdfRenderer = import('../vendor/pdfjs/pdf.mjs').then(renderer => {
      renderer.GlobalWorkerOptions.workerSrc = new URL('../vendor/pdfjs/pdf.worker.mjs', import.meta.url).href;
      return renderer;
    }).catch(error => { pdfRenderer = null; throw error; });
  }
  return pdfRenderer;
}

export async function renderPdfToPng(bytes, format, { signal } = {}) {
  checkAbort(signal);
  const renderer = await loadPdfRenderer();
  checkAbort(signal);
  const dpi = format.dpi || 300;
  const width = Math.round(format.widthMm / 25.4 * dpi);
  const height = Math.round(format.heightMm / 25.4 * dpi);
  if (!(width > 0 && height > 0)) throw new Error('Invalid print dimensions.');
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d', { alpha: false });
  if (!context) throw new Error('Your browser could not prepare the print image.');
  const loading = renderer.getDocument({
    data: bytes.slice(), // PDF.js transfers this buffer to its worker.
    cMapUrl: new URL('../vendor/pdfjs/cmaps/', import.meta.url).href,
    cMapPacked: true,
    standardFontDataUrl: new URL('../vendor/pdfjs/standard_fonts/', import.meta.url).href,
    wasmUrl: new URL('../vendor/pdfjs/wasm/', import.meta.url).href,
    isEvalSupported: false,
  });
  let pdf;
  let rendering;
  const onAbort = () => {
    rendering?.cancel();
    void loading.destroy().catch(() => {});
  };
  signal?.addEventListener('abort', onAbort, { once: true });
  try {
    checkAbort(signal);
    pdf = await loading.promise;
    const page = await pdf.getPage(1);
    checkAbort(signal);
    const base = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: width / base.width });
    rendering = page.render({
      canvas,
      canvasContext: context,
      viewport,
      transform: [1, 0, 0, height / viewport.height, 0, 0],
      background: '#ffffff',
    });
    await rendering.promise;
    checkAbort(signal);
    const blob = await new Promise((resolve, reject) => canvas.toBlob(value => value ? resolve(value) : reject(new Error('PNG export failed. Please try again.')), 'image/png'));
    const png = pngWithResolution(new Uint8Array(await blob.arrayBuffer()), dpi);
    checkAbort(signal);
    return png;
  } catch (error) {
    if (signal?.aborted) throw cancelled();
    throw error;
  } finally {
    signal?.removeEventListener('abort', onAbort);
    // PDF.js 6 owns teardown on the loading task, not PDFDocumentProxy.
    await loading.destroy().catch(() => {});
    canvas.width = canvas.height = 0;
  }
}

/** Exact selected print page, at the requested margin and original export quality. */
export async function getPageBytes(project, page, margin, format, { signal, onProgress = () => {} } = {}) {
  const mm = normalizeMargin(margin, undefined, project);
  if (!['pdf', 'png'].includes(format)) throw new TypeError('Choose PDF or PNG.');
  const directMargin = !bundlesAllMargins(project) && (mm === 0 || mm === getMarginConfig(project).defaultMm);
  if (directMargin && (format === 'pdf' || hasPrebuiltPng(page.id, project))) {
    return fetchBytes(assetUrl(project.id, page.id, mm, format, project), signal);
  }
  const pdf = directMargin
    ? await fetchBytes(assetUrl(project.id, page.id, mm, 'pdf', project), signal)
    : await extractMarginPdf(await fetchBundle(marginBundleUrl(project.id, page.id, project), signal), mm, { signal, project, page });
  if (format === 'pdf') return pdf;
  onProgress(`Rendering ${page.name} at ${project.format.dpi || 300} DPI…`);
  return renderPdfToPng(pdf, project.format, { signal });
}

function saveBlob(blob, filename) {
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

async function zipFiles(files, signal) {
  if (!window.fflate?.zip) throw new Error('The ZIP library could not load. Refresh this page and try again.');
  checkAbort(signal);
  return new Promise((resolve, reject) => {
    let terminate;
    const onAbort = () => { terminate?.(); reject(cancelled()); };
    signal?.addEventListener('abort', onAbort, { once: true });
    terminate = window.fflate.zip(files, { level: 0 }, (error, data) => {
      signal?.removeEventListener('abort', onAbort);
      error ? reject(error) : resolve(data);
    });
  });
}

export async function downloadSelection({ project, selected, format, packaging, margin, onProgress = () => {}, signal }) {
  const pages = orderedSelection(project, selected);
  if (!pages.length) throw new Error('Select at least one page.');
  if (!['pdf', 'png'].includes(format)) throw new TypeError('Choose PDF or PNG.');
  const mm = normalizeMargin(margin, undefined, project);
  const stem = `${safeFilename(project.title)}_${marginSuffix(mm, project)}`;
  checkAbort(signal);
  if (pages.length === 1) {
    onProgress(`Preparing ${pages[0].name}…`);
    const data = await getPageBytes(project, pages[0], mm, format, { signal, onProgress });
    checkAbort(signal);
    saveBlob(new Blob([data], { type: format === 'pdf' ? 'application/pdf' : 'image/png' }), pageFilename(project, pages[0], mm, format));
    return;
  }
  if (format === 'pdf' && packaging === 'combined' && pages.length === project.pages.length && !bundlesAllMargins(project) && (mm === 0 || mm === getMarginConfig(project).defaultMm)) {
    onProgress(`Preparing one PDF with ${pages.length} pages…`);
    const data = await fetchBytes(`exports/${encodeURIComponent(project.id)}/${marginKey(mm, project)}/all.pdf`, signal);
    checkAbort(signal);
    saveBlob(new Blob([data], { type: 'application/pdf' }), `${stem}_all-pages.pdf`);
    return;
  }
  if (format === 'pdf' && packaging === 'combined') {
    if (usesProjectBundle(project)) {
      onProgress(`Preparing one PDF with ${pages.length} pages…`);
      const bytes = await fetchBundle(marginBundleUrl(project.id, pages[0].id, project), signal);
      const indices = pages.map(page => marginBundlePageIndex(mm, project, page));
      const data = await extractBundledPages(bytes, indices, mm, {
        project, signal, title: `${project.title} — selected designs`,
      });
      checkAbort(signal);
      saveBlob(new Blob([data], { type: 'application/pdf' }), `${stem}_selected-pages.pdf`);
      return;
    }
    const PDFDocument = pdfDocumentClass();
    const combined = await PDFDocument.create();
    for (let i = 0; i < pages.length; i++) {
      onProgress(`Preparing page ${i + 1} of ${pages.length}…`);
      const bytes = await getPageBytes(project, pages[i], mm, 'pdf', { signal });
      checkAbort(signal);
      const source = await PDFDocument.load(bytes);
      const [page] = await combined.copyPages(source, [0]);
      combined.addPage(page);
      await yieldTask();
    }
    onProgress('Finishing the combined PDF…');
    combined.setTitle(`${project.title} — selected designs`);
    combined.setAuthor('Sweet Times');
    combined.setSubject(`${mm} mm margin per side`);
    const data = await combined.save();
    checkAbort(signal);
    saveBlob(new Blob([data], { type: 'application/pdf' }), `${stem}_selected-pages.pdf`);
    return;
  }
  // One print page at a time: large canvases and source documents are released
  // before the next page is prepared. Only final compressed files await the ZIP.
  const files = {};
  for (let i = 0; i < pages.length; i++) {
    onProgress(`Preparing page ${i + 1} of ${pages.length}…`);
    files[pageFilename(project, pages[i], mm, format)] = await getPageBytes(project, pages[i], mm, format, {
      signal,
      onProgress: text => onProgress(`Page ${i + 1} of ${pages.length}: ${text}`),
    });
    checkAbort(signal);
    await yieldTask();
  }
  onProgress(`Packing ${pages.length} ${format.toUpperCase()} files…`);
  const data = await zipFiles(files, signal);
  checkAbort(signal);
  saveBlob(new Blob([data], { type: 'application/zip' }), `${stem}_${format.toUpperCase()}.zip`);
}
