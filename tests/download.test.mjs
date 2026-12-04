import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { PDFDocument, PDFName, PDFNumber, PDFRawStream } from 'pdf-lib';
import { BUNDLE_MARGIN_VALUES } from '../posters/margins.mjs';
import {
  assetUrl, pageFilename, orderedSelection, marginBundlePageIndex,
  marginBundleUrl, extractMarginPdf, getPageBytes, downloadSelection, pngWithResolution, crc32,
} from '../app/download.mjs';

const project = {
  id: 'bazaar-dec-2026', title: 'Bazaar Dec 2026',
  pages: [{ id: 'maskot', name: 'Maskot' }, { id: 'maskot-mayo', name: 'Maskot — Mayo' }],
};
const tags = {
  id: 'christmas-tag', title: 'Christmas Tag',
  format: { widthMm: 50, heightMm: 70, dpi: 300, marginMm: 2 },
  margins: { defaultMm: 2, maxMm: 3, validationMm: [0, 1, 3] },
  prebuiltPngPages: 'all', pages: [{ id: 'tag-1', name: 'Christmas tag' }],
};
const halal = {
  id: 'halal-poster', title: 'Halal Poster',
  format: { widthMm: 210, heightMm: 297, dpi: 300, marginMm: 4 },
  margins: { defaultMm: 4, maxMm: 10, validationMm: [0, 1, 5, 10] },
  pdfPackaging: 'all-margins', prebuiltPngPages: [],
  pages: [{ id: 'nature', name: 'Nature' }],
};
const sharedHalal = {
  ...halal, pdfPackaging: 'project-margins',
  pages: ['klasik', 'klasik-level-1', 'klasik-level-2', 'klasik-level-3', 'alam', 'persik-modern']
    .map(id => ({ id, name: id })),
};

async function sharedHalalFixture({ image = false } = {}) {
  const source = await PDFDocument.create();
  const picture = image ? await source.embedPng(await sharp({ create: { width: 2, height: 2, channels: 3, background: '#8ba268' } }).png().toBuffer()) : null;
  for (let design = 0; design < sharedHalal.pages.length; design++) {
    for (let mm = 0; mm <= 10; mm++) {
      const page = source.addPage([210 / 25.4 * 72, 297 / 25.4 * 72]);
      page.node.set(PDFName.of('TestDesignIndex'), PDFNumber.of(design));
      page.node.set(PDFName.of('TestMarginMm'), PDFNumber.of(mm));
      page.drawRectangle({ x: mm, y: design, width: 20, height: 20 });
      if (picture) page.drawImage(picture, { x: 10, y: 10, width: 30, height: 30 });
    }
  }
  return source.save();
}

function mockDownloadGlobals(t, documentValue) {
  const originals = new Map(['document', 'PDFLib'].map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  Object.defineProperty(globalThis, 'document', { configurable: true, value: documentValue });
  Object.defineProperty(globalThis, 'PDFLib', { configurable: true, value: { PDFDocument } });
  t.after(() => {
    for (const [key, descriptor] of originals) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  });
}

test('download names identify the actual margin and preserve gallery order', () => {
  const selection = new Set(['maskot-mayo', 'maskot']);
  assert.deepEqual(orderedSelection(project, selection).map(page => page.id), ['maskot', 'maskot-mayo']);
  assert.equal(pageFilename(project, project.pages[0], 0, 'png'), 'Bazaar-Dec-2026_01_Maskot_no-margin.png');
  assert.equal(pageFilename(project, { ...project.pages[1] }, 'print', 'pdf'), 'Bazaar-Dec-2026_02_Maskot-Mayo_4mm-margin.pdf');
  assert.equal(pageFilename(project, project.pages[0], 10, 'pdf'), 'Bazaar-Dec-2026_01_Maskot_10mm-margin.pdf');
});

test('default exports retain their paths; custom margins use explicit PDF bundles', () => {
  assert.equal(assetUrl(project.id, 'maskot', 'none', 'png'), 'exports/bazaar-dec-2026/none/maskot.png');
  assert.equal(assetUrl(project.id, 'maskot', 4, 'pdf'), 'exports/bazaar-dec-2026/print/maskot.pdf');
  assert.equal(assetUrl(project.id, 'maskot', 'm6', 'pdf'), 'exports/bazaar-dec-2026/margins/maskot.pdf');
  assert.equal(marginBundleUrl('project name', 'page name'), 'exports/project%20name/margins/page%20name.pdf');
  assert.throws(() => assetUrl(project.id, 'maskot', 6, 'png'), /getPageBytes/);
  assert.throws(() => assetUrl(project.id, 'maskot', 4, 'webp'), /PDF or PNG/);
  for (const [index, mm] of BUNDLE_MARGIN_VALUES.entries()) assert.equal(marginBundlePageIndex(mm), index);
  assert.throws(() => marginBundlePageIndex('print'), /direct files/);
  assert.throws(() => marginBundlePageIndex('none'), /direct files/);
  assert.equal(marginBundlePageIndex('m10'), 8);
});

test('custom PDF extraction chooses exactly the requested A4 page for every margin', async () => {
  const source = await PDFDocument.create();
  const a4 = [210 / 25.4 * 72, 297 / 25.4 * 72];
  for (const mm of BUNDLE_MARGIN_VALUES) {
    const page = source.addPage(a4);
    page.node.set(PDFName.of('TestMarginMm'), PDFNumber.of(mm));
    page.drawRectangle({ x: mm, y: mm, width: 20, height: 20 });
  }
  const bytes = await source.save();
  for (const mm of BUNDLE_MARGIN_VALUES) {
    const result = await extractMarginPdf(bytes, mm, { PDFDocument });
    const extracted = await PDFDocument.load(result);
    assert.equal(extracted.getPageCount(), 1);
    const page = extracted.getPage(0);
    assert.equal(page.node.get(PDFName.of('TestMarginMm')).asNumber(), mm);
    assert(Math.abs(page.getWidth() - a4[0]) < 0.0001);
    assert(Math.abs(page.getHeight() - a4[1]) < 0.0001);
    assert.equal(extracted.getSubject(), `${mm} mm margin per side`);
  }
});

test('incomplete PDF bundles and cancelled requests fail instead of exporting a wrong page', async () => {
  const source = await PDFDocument.create();
  source.addPage();
  const bytes = await source.save();
  await assert.rejects(extractMarginPdf(bytes, 8, { PDFDocument }), /incomplete/);
  const abort = new AbortController();
  abort.abort();
  await assert.rejects(extractMarginPdf(bytes, 8, { PDFDocument, signal: abort.signal }), { name: 'AbortError' });
});

test('small-format exports resolve the 2 mm default and their own two-page custom-margin bundle', async () => {
  assert.equal(assetUrl(tags.id, 'tag-1', 'print', 'png', tags), 'exports/christmas-tag/print/tag-1.png');
  assert.equal(assetUrl(tags.id, 'tag-1', 2, 'pdf', tags), 'exports/christmas-tag/print/tag-1.pdf');
  assert.equal(assetUrl(tags.id, 'tag-1', 3, 'pdf', tags), 'exports/christmas-tag/margins/tag-1.pdf');
  assert.equal(pageFilename(tags, tags.pages[0], 'print', 'pdf'), 'Christmas-Tag_01_Christmas-tag_2mm-margin.pdf');
  assert.equal(marginBundlePageIndex(1, tags), 0);
  assert.equal(marginBundlePageIndex(3, tags), 1);
  assert.throws(() => marginBundlePageIndex(2, tags), /0 mm and 2 mm/);
  const source = await PDFDocument.create();
  for (const mm of [1, 3]) {
    const page = source.addPage([50 / 25.4 * 72, 70 / 25.4 * 72]);
    page.node.set(PDFName.of('TestMarginMm'), PDFNumber.of(mm));
  }
  const bytes = await source.save();
  for (const mm of [1, 3]) {
    const output = await PDFDocument.load(await extractMarginPdf(bytes, mm, { project: tags, PDFDocument }));
    assert.equal(output.getPageCount(), 1);
    const page = output.getPage(0);
    assert.equal(page.node.get(PDFName.of('TestMarginMm')).asNumber(), mm);
    assert(Math.abs(page.getWidth() / 72 * 25.4 - 50) < 1e-8);
    assert(Math.abs(page.getHeight() / 72 * 25.4 - 70) < 1e-8);
  }
});

test('all-margin packaging maps every A4 margin to its bundle and never advertises a direct PNG', () => {
  for (let mm = 0; mm <= 10; mm++) {
    assert.equal(marginBundlePageIndex(mm, halal), mm);
    assert.equal(assetUrl(halal.id, 'nature', mm, 'pdf', halal), 'exports/halal-poster/margins/nature.pdf');
    assert.throws(() => assetUrl(halal.id, 'nature', mm, 'png', halal), /getPageBytes/);
  }
  assert.equal(marginBundlePageIndex('none', halal), 0);
  assert.equal(marginBundlePageIndex('print', halal), 4);
  assert.equal(marginBundlePageIndex('m10', halal), 10);
  assert.equal(assetUrl(halal.id, 'nature', 'none', 'pdf', halal), 'exports/halal-poster/margins/nature.pdf');
  assert.equal(assetUrl(halal.id, 'nature', 'print', 'pdf', halal), 'exports/halal-poster/margins/nature.pdf');
});

test('all-margin extraction returns the correct single A4 page for all eleven margins', async () => {
  const source = await PDFDocument.create();
  const a4 = [210 / 25.4 * 72, 297 / 25.4 * 72];
  for (let mm = 0; mm <= 10; mm++) {
    const page = source.addPage(a4);
    page.node.set(PDFName.of('TestMarginMm'), PDFNumber.of(mm));
    page.drawRectangle({ x: mm, y: mm, width: 20, height: 20 });
  }
  const bytes = await source.save();
  for (let mm = 0; mm <= 10; mm++) {
    const extracted = await PDFDocument.load(await extractMarginPdf(bytes, mm, { project: halal, PDFDocument }));
    assert.equal(extracted.getPageCount(), 1);
    const page = extracted.getPage(0);
    assert.equal(page.node.get(PDFName.of('TestMarginMm')).asNumber(), mm);
    assert(Math.abs(page.getWidth() - a4[0]) < 0.0001);
    assert(Math.abs(page.getHeight() - a4[1]) < 0.0001);
    assert.equal(extracted.getSubject(), `${mm} mm margin per side`);
  }
});

test('all-margin extraction rejects a truncated ten-page bundle even when the requested page exists', async () => {
  const source = await PDFDocument.create();
  for (let mm = 0; mm < 10; mm++) source.addPage([210 / 25.4 * 72, 297 / 25.4 * 72]);
  const bytes = await source.save();
  for (const margin of ['none', 'print', 10]) {
    await assert.rejects(extractMarginPdf(bytes, margin, { project: halal, PDFDocument }), /incomplete/);
  }
});

test('PDF downloads extract both zero and default margins from one cached all-margin bundle', async t => {
  const source = await PDFDocument.create();
  const a4 = [210 / 25.4 * 72, 297 / 25.4 * 72];
  for (let mm = 0; mm <= 10; mm++) {
    const page = source.addPage(a4);
    page.node.set(PDFName.of('TestMarginMm'), PDFNumber.of(mm));
  }
  const bundleBytes = await source.save();
  const savedDocument = Object.getOwnPropertyDescriptor(globalThis, 'document');
  const savedPdfLib = Object.getOwnPropertyDescriptor(globalThis, 'PDFLib');
  Object.defineProperty(globalThis, 'document', { configurable: true, value: { baseURI: 'https://poster.example/gallery/' } });
  Object.defineProperty(globalThis, 'PDFLib', { configurable: true, value: { PDFDocument } });
  t.after(() => {
    if (savedDocument) Object.defineProperty(globalThis, 'document', savedDocument);
    else delete globalThis.document;
    if (savedPdfLib) Object.defineProperty(globalThis, 'PDFLib', savedPdfLib);
    else delete globalThis.PDFLib;
  });
  const requests = [];
  t.mock.method(globalThis, 'fetch', async url => {
    requests.push(new URL(url));
    return new Response(bundleBytes, { status: 200, headers: { 'Content-Type': 'application/pdf' } });
  });
  for (const [margin, expected] of [['none', 0], ['print', 4]]) {
    const output = await PDFDocument.load(await getPageBytes(halal, halal.pages[0], margin, 'pdf'));
    assert.equal(output.getPageCount(), 1, 'the download must contain only the selected margin');
    const page = output.getPage(0);
    assert.equal(page.node.get(PDFName.of('TestMarginMm')).asNumber(), expected);
    assert(Math.abs(page.getWidth() - a4[0]) < 0.0001);
    assert(Math.abs(page.getHeight() - a4[1]) < 0.0001);
  }
  assert.equal(requests.length, 1, 'default and zero-margin downloads reuse the same source bundle');
  assert.equal(requests[0].pathname, '/gallery/exports/halal-poster/margins/nature.pdf');
});

test('project bundles map every design and margin to a unique page in the shared file', () => {
  for (const [designIndex, page] of sharedHalal.pages.entries()) {
    for (let mm = 0; mm <= 10; mm++) {
      assert.equal(marginBundlePageIndex(mm, sharedHalal, page), designIndex * 11 + mm);
      assert.equal(marginBundlePageIndex(mm, sharedHalal, page.id), designIndex * 11 + mm);
      assert.equal(assetUrl(sharedHalal.id, page.id, mm, 'pdf', sharedHalal), 'exports/halal-poster/margins/all.pdf');
      assert.throws(() => assetUrl(sharedHalal.id, page.id, mm, 'png', sharedHalal), /getPageBytes/);
    }
  }
  assert.equal(marginBundlePageIndex('print', sharedHalal, sharedHalal.pages[5]), 59);
  assert.equal(marginBundlePageIndex('none', sharedHalal, sharedHalal.pages[3]), 33);
  assert.equal(marginBundleUrl('project name', 'unused page', sharedHalal), 'exports/project%20name/margins/all.pdf');
  assert.throws(() => marginBundlePageIndex(0, sharedHalal), /Choose a page/);
  assert.throws(() => marginBundlePageIndex(0, sharedHalal, 'missing'), /Choose a page/);
});

test('shared PDF extraction returns the requested design and margin, and rejects incomplete project bundles', async () => {
  const bytes = await sharedHalalFixture();
  for (const [designIndex, design] of sharedHalal.pages.entries()) {
    for (const mm of [0, 1, 4, 5, 10]) {
      const result = await extractMarginPdf(bytes, mm, { project: sharedHalal, page: design, PDFDocument });
      const output = await PDFDocument.load(result);
      assert.equal(output.getPageCount(), 1);
      const page = output.getPage(0);
      assert.equal(page.node.get(PDFName.of('TestDesignIndex')).asNumber(), designIndex);
      assert.equal(page.node.get(PDFName.of('TestMarginMm')).asNumber(), mm);
      assert(Math.abs(page.getWidth() / 72 * 25.4 - 210) < 1e-8);
      assert(Math.abs(page.getHeight() / 72 * 25.4 - 297) < 1e-8);
      assert.equal(output.getSubject(), `${mm} mm margin per side`);
    }
  }
  const incomplete = await PDFDocument.load(bytes);
  incomplete.removePage(65);
  await assert.rejects(extractMarginPdf(await incomplete.save(), 0, {
    project: sharedHalal, page: sharedHalal.pages[0], PDFDocument,
  }), /incomplete/);
  await assert.rejects(extractMarginPdf(bytes, 0, { project: sharedHalal, PDFDocument }), /Choose a page/);
  const abort = new AbortController(); abort.abort();
  await assert.rejects(extractMarginPdf(bytes, 0, {
    project: sharedHalal, page: sharedHalal.pages[0], PDFDocument, signal: abort.signal,
  }), { name: 'AbortError' });
});

test('downloads reuse one project bundle across different designs and zero, default, and maximum margins', async t => {
  const current = { ...sharedHalal, id: 'shared-halal-download-test' };
  const bytes = await sharedHalalFixture();
  mockDownloadGlobals(t, { baseURI: 'https://poster.example/gallery/' });
  const requests = [];
  t.mock.method(globalThis, 'fetch', async url => {
    requests.push(new URL(url));
    return new Response(bytes, { status: 200, headers: { 'Content-Type': 'application/pdf' } });
  });
  for (const [designIndex, margin, expected] of [[0, 'none', 0], [3, 'print', 4], [5, 10, 10]]) {
    const output = await PDFDocument.load(await getPageBytes(current, current.pages[designIndex], margin, 'pdf'));
    assert.equal(output.getPageCount(), 1);
    const page = output.getPage(0);
    assert.equal(page.node.get(PDFName.of('TestDesignIndex')).asNumber(), designIndex);
    assert.equal(page.node.get(PDFName.of('TestMarginMm')).asNumber(), expected);
  }
  assert.equal(requests.length, 1);
  assert.equal(requests[0].pathname, '/gallery/exports/shared-halal-download-test/margins/all.pdf');
});

test('combined project downloads preserve selected design order and share embedded image resources', async t => {
  const current = { ...sharedHalal, id: 'shared-halal-selection-test' };
  const bytes = await sharedHalalFixture({ image: true });
  const clicked = [];
  let savedBlob;
  mockDownloadGlobals(t, {
    baseURI: 'https://poster.example/gallery/',
    createElement: tag => {
      assert.equal(tag, 'a');
      return { click() { clicked.push(this.download); }, remove() {} };
    },
    body: { append() {} },
  });
  const requests = [];
  t.mock.method(globalThis, 'fetch', async url => {
    requests.push(new URL(url));
    return new Response(bytes, { status: 200 });
  });
  t.mock.method(URL, 'createObjectURL', blob => { savedBlob = blob; return 'blob:test-combined'; });
  t.mock.method(URL, 'revokeObjectURL', () => {});
  const schedule = globalThis.setTimeout;
  t.mock.method(globalThis, 'setTimeout', (callback, delay, ...args) => {
    if (delay === 60_000) { callback(); return 0; }
    return schedule(callback, delay, ...args);
  });
  await downloadSelection({
    project: current, selected: new Set(['persik-modern', 'klasik-level-2', 'klasik']),
    format: 'pdf', packaging: 'combined', margin: 5,
  });
  const output = await PDFDocument.load(await savedBlob.arrayBuffer());
  assert.equal(output.getPageCount(), 3);
  assert.deepEqual(output.getPages().map(page => page.node.get(PDFName.of('TestDesignIndex')).asNumber()), [0, 2, 5]);
  assert.deepEqual(output.getPages().map(page => page.node.get(PDFName.of('TestMarginMm')).asNumber()), [5, 5, 5]);
  const images = output.context.enumerateIndirectObjects().filter(([, object]) =>
    object instanceof PDFRawStream && object.dict.get(PDFName.of('Subtype')) === PDFName.of('Image'));
  assert.equal(images.length, 1, 'copying pages together keeps their common image shared');
  assert.equal(requests.length, 1);
  assert.equal(requests[0].pathname, '/gallery/exports/shared-halal-selection-test/margins/all.pdf');
  assert.deepEqual(clicked, ['Halal-Poster_5mm-margin_selected-pages.pdf']);
});

function pngChunks(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const chunks = [];
  for (let offset = 8; offset < bytes.length;) {
    const length = view.getUint32(offset);
    const type = String.fromCharCode(...bytes.subarray(offset + 4, offset + 8));
    chunks.push({ type, data: bytes.subarray(offset + 8, offset + 8 + length), crc: view.getUint32(offset + 8 + length) });
    offset += length + 12;
  }
  return chunks;
}

test('PNG metadata records 300 DPI without changing print dimensions or image pixels', async () => {
  // Canvas PNGs have no EXIF metadata. Exercise the native PNG resolution field,
  // not EXIF density (which image libraries may prefer over pHYs).
  const input = await sharp({ create: { width: 2480, height: 3508, channels: 3, background: '#fffaf0' } }).png().toBuffer();
  const result = pngWithResolution(input, 300);
  const metadata = await sharp(result).metadata();
  assert.equal(metadata.width, 2480);
  assert.equal(metadata.height, 3508);
  assert.equal(metadata.density, 300);
  const chunks = pngChunks(result);
  const physical = chunks.filter(chunk => chunk.type === 'pHYs');
  assert.equal(physical.length, 1);
  const data = new DataView(physical[0].data.buffer, physical[0].data.byteOffset, 9);
  assert.equal(data.getUint32(0), 11811);
  assert.equal(data.getUint32(4), 11811);
  assert.equal(physical[0].data[8], 1);
  const originalPixels = pngChunks(input).filter(chunk => chunk.type === 'IDAT').map(chunk => Buffer.from(chunk.data));
  const outputPixels = chunks.filter(chunk => chunk.type === 'IDAT').map(chunk => Buffer.from(chunk.data));
  assert.deepEqual(outputPixels, originalPixels);
  assert.deepEqual(pngWithResolution(result, 300), result, 'setting the same DPI is idempotent');
  assert.deepEqual(pngWithResolution(pngWithResolution(input, 96), 300), result, 'existing pHYs is replaced rather than duplicated');
  assert.equal(crc32(new TextEncoder().encode('123456789')), 0xcbf43926, 'standard CRC-32 check vector');
});

test('PNG metadata writer rejects corrupt and truncated files', async () => {
  const input = await sharp({ create: { width: 2, height: 2, channels: 3, background: '#ffffff' } }).png().toBuffer();
  const corrupt = Uint8Array.from(input);
  corrupt[20] ^= 1;
  assert.throws(() => pngWithResolution(corrupt), /checksum/);
  assert.throws(() => pngWithResolution(input.subarray(0, input.length - 3)), /Truncated/);
  assert.throws(() => pngWithResolution(new Uint8Array(20)), /signature/);
});
