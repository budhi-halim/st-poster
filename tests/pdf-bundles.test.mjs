import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, writeFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { PDFDocument, PDFName, PDFString, PDFArray, PDFRawStream, decodePDFRawStream, StandardFonts } from 'pdf-lib';
import { bundleMarginPdfs, bundleProjectPdfs, deduplicatePdfImages, packagePdfBundles } from '../scripts/package-pdf-bundles.mjs';
import { fileRecord, hash, sourceFingerprint } from '../scripts/export-contract.mjs';
import { getMarginConfig, marginKey } from '../posters/margins.mjs';

const allMargins = Array.from({ length: 11 }, (_, i) => i);
const customMargins = allMargins.filter(mm => mm !== 0 && mm !== 4);
let fixturePromise;
const imageStreams = document => document.context.enumerateIndirectObjects()
  .map(([, object]) => object)
  .filter(object => object instanceof PDFRawStream && object.dict.get(PDFName.of('Subtype')) === PDFName.of('Image'));
const contentHash = page => {
  const contents = page.node.Contents();
  const streams = contents instanceof PDFArray ? contents.asArray() : [contents];
  return hash(Buffer.concat(streams.map(ref => Buffer.from(decodePDFRawStream(page.doc.context.lookup(ref)).decode()))));
};
const uriFor = page => {
  const annotations = page.node.Annots();
  return annotations.asArray().map(ref => page.doc.context.lookup(ref).lookup(PDFName.of('A')).lookup(PDFName.of('URI')).decodeText());
};

function fixture() {
  return fixturePromise ||= (async () => {
    const logo = await readFile(new URL('../assets/brand/logo.png', import.meta.url));
    const sources = [];
    const expected = new Map();
    for (const marginValues of [customMargins, [0], [4]]) {
      const document = await PDFDocument.create();
      document.setCreationDate(new Date('2026-12-04T00:00:00Z'));
      const font = await document.embedFont(StandardFonts.Helvetica);
      const image = await document.embedPng(logo);
      for (const mm of marginValues) {
        const page = document.addPage([210 / 25.4 * 72, 297 / 25.4 * 72]);
        page.drawText(`Margin ${mm} mm`, { x: 30, y: 750, font });
        page.drawImage(image, { x: 30, y: 500, width: 200, height: 120 });
        const annotation = document.context.register(document.context.obj({
          Type: 'Annot', Subtype: 'Link', Rect: [30, 500, 230, 620], Border: [0, 0, 0],
          A: { Type: 'Action', S: 'URI', URI: PDFString.of(`https://example.test/certificate/${mm}`) },
        }));
        page.node.set(PDFName.of('Annots'), document.context.obj([annotation]));
      }
      const bytes = await document.save();
      const loaded = await PDFDocument.load(bytes, { updateMetadata: false });
      for (const [index, mm] of marginValues.entries()) expected.set(mm, {
        content: contentHash(loaded.getPage(index)), box: loaded.getPage(index).getMediaBox(),
        uri: uriFor(loaded.getPage(index)),
      });
      sources.push({ bytes, marginValues });
    }
    return { sources, expected };
  })();
}

test('all-margin PDFs preserve page order, geometry, content, links and exact image streams', async () => {
  const { sources, expected } = await fixture();
  const before = await PDFDocument.load(sources[0].bytes, { updateMetadata: false });
  const originals = imageStreams(before).map(stream => ({ encoded: hash(stream.contents), decoded: hash(decodePDFRawStream(stream).decode()) })).sort((a, b) => a.encoded.localeCompare(b.encoded));
  const result = await bundleMarginPdfs({ sources, marginValues: allMargins, title: 'All print margins' });
  assert.equal(result.deduplicatedImages, 4, 'three RGB/alpha pairs collapse to one pair');
  const combined = await PDFDocument.load(result.bytes, { updateMetadata: false });
  assert.equal(combined.getPageCount(), 11);
  const after = imageStreams(combined).map(stream => ({ encoded: hash(stream.contents), decoded: hash(decodePDFRawStream(stream).decode()) })).sort((a, b) => a.encoded.localeCompare(b.encoded));
  assert.deepEqual(after, originals, 'encoded bytes and every decoded image sample remain identical');
  for (const mm of allMargins) {
    const page = combined.getPage(mm);
    assert.equal(contentHash(page), expected.get(mm).content);
    assert.deepEqual(page.getMediaBox(), expected.get(mm).box);
    assert.deepEqual(uriFor(page), expected.get(mm).uri);
  }
  const single = await PDFDocument.create();
  const [copied] = await single.copyPages(combined, [7]);
  single.addPage(copied);
  const extracted = await PDFDocument.load(await single.save(), { updateMetadata: false });
  assert.equal(extracted.getPageCount(), 1);
  assert.equal(contentHash(extracted.getPage(0)), expected.get(7).content);
  assert.deepEqual(uriFor(extracted.getPage(0)), expected.get(7).uri);
  const repeat = await bundleMarginPdfs({ sources, marginValues: allMargins, title: 'All print margins' });
  assert.equal(hash(repeat.bytes), hash(result.bytes), 'identical inputs produce deterministic bundles');
});

test('identical RGB with different soft masks stays separate; equivalent mask references deduplicate', async () => {
  const document = await PDFDocument.create();
  document.addPage();
  function image(alpha) {
    const mask = document.context.register(document.context.flateStream(Uint8Array.of(alpha), {
      Type: 'XObject', Subtype: 'Image', Width: 1, Height: 1, ColorSpace: 'DeviceGray', BitsPerComponent: 8,
    }));
    return document.context.register(document.context.flateStream(Uint8Array.of(100, 150, 200), {
      Type: 'XObject', Subtype: 'Image', Width: 1, Height: 1, ColorSpace: 'DeviceRGB', BitsPerComponent: 8, SMask: mask,
    }));
  }
  const refs = [image(0), image(255), image(0)];
  document.getPage(0).node.set(PDFName.of('Resources'), document.context.obj({ XObject: { A: refs[0], B: refs[1], C: refs[2] } }));
  assert.equal(deduplicatePdfImages(document), 2);
  assert.equal(imageStreams(document).length, 4);
  const resources = document.getPage(0).node.Resources().lookup(PDFName.of('XObject'));
  assert.equal(resources.get(PDFName.of('A')).toString(), resources.get(PDFName.of('C')).toString());
  assert.notEqual(resources.get(PDFName.of('A')).toString(), resources.get(PDFName.of('B')).toString());
});

test('in-place PDF deduplication preserves direct paths, exact print content and original PNGs', async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'poster-pdf-deduplication-'));
  try {
    const { sources } = await fixture();
    const project = { id: 'bazaar-dec-2026', title: 'Bazaar Dec 2026', pdfPackaging: 'deduplicated',
      format: { widthMm: 210, heightMm: 297, marginMm: 4, dpi: 300 }, margins: { defaultMm: 4, maxMm: 10 },
      pages: [{ id: 'maskot', name: 'Maskot' }, { id: 'maskot-mayo', name: 'Maskot — Mayo' }] };
    const output = { pageOrder: project.pages.map(page => page.id), marginValues: allMargins,
      bundleMarginValues: customMargins, marginBundles: {}, modes: {} };
    await mkdir(path.join(directory, 'data'), { recursive: true });
    const originalPdfs = new Map();
    const unchangedFiles = new Map();
    async function save(relative, bytes, extra = {}) {
      await mkdir(path.dirname(path.join(directory, relative)), { recursive: true });
      await writeFile(path.join(directory, relative), bytes);
      return fileRecord(directory, relative, extra);
    }
    const custom = await PDFDocument.load(sources[0].bytes, { updateMetadata: false });
    const repeated = await PDFDocument.create();
    for (const index of custom.getPageIndices()) {
      // Separate copy operations reproduce Chromium's redundant image objects
      // without changing any page's geometry, content stream, or annotation.
      for (const page of await repeated.copyPages(custom, [index])) repeated.addPage(page);
    }
    const customBytes = await repeated.save();
    for (const mm of allMargins) output.modes[marginKey(mm, project)] = { marginMm: mm, pages: {} };
    for (const design of project.pages) {
      const relative = `exports/${project.id}/margins/${design.id}.pdf`;
      const record = await save(relative, customBytes, { pageCount: 9, marginValues: customMargins });
      output.marginBundles[design.id] = record;
      originalPdfs.set(relative, customBytes);
      for (const mm of allMargins) {
        const mode = marginKey(mm, project);
        const entry = { pdf: { bundlePath: relative, pageIndex: customMargins.indexOf(mm), pageCount: 1, widthMm: 210, heightMm: 297 } };
        if (mm === 0 || mm === 4) {
          const bytes = sources[mm === 0 ? 1 : 2].bytes;
          const pdfPath = `exports/${project.id}/${mode}/${design.id}.pdf`;
          entry.pdf = await save(pdfPath, bytes, { pageCount: 1, widthMm: 210, heightMm: 297 });
          originalPdfs.set(pdfPath, bytes);
          unchangedFiles.set(pdfPath, bytes);
          const png = await readFile(new URL('../assets/brand/logo.png', import.meta.url));
          const pngPath = `exports/${project.id}/${mode}/${design.id}.png`;
          entry.png = await save(pngPath, png, { width: 2048, height: 1228 });
          unchangedFiles.set(pngPath, png);
        }
        output.modes[mode].pages[design.id] = entry;
      }
    }
    for (const [index, mode] of ['none', 'print'].entries()) {
      const source = await PDFDocument.load(sources[index + 1].bytes, { updateMetadata: false });
      const combined = await PDFDocument.create();
      for (const design of project.pages) for (const page of await combined.copyPages(source, [0])) combined.addPage(page);
      const bytes = await combined.save();
      const relative = `exports/${project.id}/${mode}/all.pdf`;
      output.modes[mode].combinedPdf = await save(relative, bytes, { pageCount: project.pages.length });
      originalPdfs.set(relative, bytes);
    }
    const originalMetadata = structuredClone(output);
    const other = { proof: 'unselected metadata remains untouched', file: await save('exports/other/unchanged.pdf', sources[1].bytes) };
    const manifestPath = path.join(directory, 'data/export-manifest.json');
    await writeFile(manifestPath, JSON.stringify({ version: 3, sourceSha256: await sourceFingerprint(directory), projects: { [project.id]: output, other } }));
    const result = await packagePdfBundles({ directory, projects: [project, { id: 'other' }], log: () => {} });
    assert.equal(result.projects, 1);
    assert(result.savedBytes > 0);
    const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
    const packed = manifest.projects[project.id];
    assert.equal(packed.pdfPackaging, 'deduplicated');
    assert.deepEqual(packed.bundleMarginValues, customMargins);
    assert.deepEqual(packed.pageOrder, originalMetadata.pageOrder);
    assert.deepEqual(manifest.projects.other, other);
    const stripFileHashes = value => {
      if (!value || typeof value !== 'object') return value;
      if (Array.isArray(value)) return value.map(stripFileHashes);
      return Object.fromEntries(Object.entries(value).filter(([key]) => !['bytes', 'sha256', 'pdfPackaging'].includes(key))
        .map(([key, child]) => [key, stripFileHashes(child)]));
    };
    assert.deepEqual(stripFileHashes(packed), stripFileHashes(originalMetadata), 'paths, page counts, dimensions, order and PNG metadata are retained');
    let measuredSavings = 0;
    for (const [relative, originalBytes] of originalPdfs) {
      const bytes = await readFile(path.join(directory, relative));
      measuredSavings += originalBytes.length - bytes.length;
      const before = await PDFDocument.load(originalBytes, { updateMetadata: false });
      const after = await PDFDocument.load(bytes, { updateMetadata: false });
      assert.equal(after.getPageCount(), before.getPageCount());
      const images = pdf => [...new Set(imageStreams(pdf).map(stream => `${hash(stream.contents)}:${hash(decodePDFRawStream(stream).decode())}`))].sort();
      assert.deepEqual(images(after), images(before), 'encoded image streams and every decoded pixel are exact');
      for (const index of before.getPageIndices()) {
        assert.equal(contentHash(after.getPage(index)), contentHash(before.getPage(index)));
        assert.deepEqual(after.getPage(index).getMediaBox(), before.getPage(index).getMediaBox());
        assert.deepEqual(uriFor(after.getPage(index)), uriFor(before.getPage(index)));
      }
    }
    assert.equal(result.savedBytes, measuredSavings);
    for (const [relative, bytes] of unchangedFiles) assert.deepEqual(await readFile(path.join(directory, relative)), Buffer.from(bytes), `${relative} stays byte-identical`);
    for (const mode of ['none', 'print']) for (const design of project.pages) {
      assert.deepEqual(packed.modes[mode].pages[design.id].png, originalMetadata.modes[mode].pages[design.id].png);
    }
    const manifestBytes = await readFile(manifestPath);
    assert.deepEqual(await packagePdfBundles({ directory, projects: [project], log: () => {} }), { projects: 0, savedBytes: 0 });
    assert.deepEqual(await readFile(manifestPath), manifestBytes, 'a retained packaged set does not rewrite metadata');
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test('packaging updates only the opted-in project and is idempotent with complete stored bundles', async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'poster-pdf-packaging-'));
  try {
    const { sources } = await fixture();
    const project = { id: 'halal-poster', title: 'Halal Poster', pdfPackaging: 'all-margins',
      format: { widthMm: 210, heightMm: 297, marginMm: 4, dpi: 300 }, margins: { defaultMm: 4, maxMm: 10 },
      pages: [{ id: 'alam', name: 'Alam' }] };
    const config = getMarginConfig(project);
    const output = { marginValues: config.values, bundleMarginValues: config.bundleValues, marginBundles: {}, modes: {} };
    await mkdir(path.join(directory, 'data'), { recursive: true });
    async function save(relative, bytes, extra = {}) {
      await mkdir(path.dirname(path.join(directory, relative)), { recursive: true });
      await writeFile(path.join(directory, relative), bytes);
      return fileRecord(directory, relative, extra);
    }
    output.marginBundles.alam = await save('exports/halal-poster/margins/alam.pdf', sources[0].bytes, { pageCount: 9, marginValues: customMargins });
    for (const mm of allMargins) {
      const mode = marginKey(mm, project);
      output.modes[mode] = { pages: { alam: { pdf: { bundlePath: 'exports/halal-poster/margins/alam.pdf', pageIndex: customMargins.indexOf(mm) } } } };
      if (mm === 0 || mm === 4) {
        const bytes = sources[mm === 0 ? 1 : 2].bytes;
        output.modes[mode].pages.alam.pdf = await save(`exports/halal-poster/${mode}/alam.pdf`, bytes, { pageCount: 1 });
        output.modes[mode].combinedPdf = await save(`exports/halal-poster/${mode}/all.pdf`, bytes, { pageCount: 1 });
      }
    }
    const legacy = { id: 'bazaar-dec-2026' };
    const legacyRecord = await save('exports/bazaar-dec-2026/none/maskot.pdf', sources[1].bytes);
    const legacyOutput = { proof: 'preserve this metadata', pdf: legacyRecord };
    const manifest = { version: 3, sourceSha256: await sourceFingerprint(directory), projects: { 'bazaar-dec-2026': legacyOutput, 'halal-poster': output } };
    const manifestPath = path.join(directory, 'data/export-manifest.json');
    await writeFile(manifestPath, JSON.stringify(manifest));
    const result = await packagePdfBundles({ directory, projects: [project, legacy], log: () => {} });
    assert.equal(result.projects, 1);
    assert(result.savedBytes > 0);
    const packed = JSON.parse(await readFile(manifestPath, 'utf8'));
    assert.deepEqual(packed.projects['bazaar-dec-2026'], legacyOutput);
    assert.equal(hash(await readFile(path.join(directory, legacyRecord.path))), legacyRecord.sha256);
    assert.deepEqual(packed.projects['halal-poster'].bundleMarginValues, allMargins);
    for (const mm of allMargins) assert.equal(packed.projects['halal-poster'].modes[marginKey(mm, project)].pages.alam.pdf.pageIndex, mm);
    for (const mode of ['none', 'print']) {
      assert.equal(packed.projects['halal-poster'].modes[mode].combinedPdf, undefined);
      await assert.rejects(readFile(path.join(directory, `exports/halal-poster/${mode}/alam.pdf`)), { code: 'ENOENT' });
      await assert.rejects(readFile(path.join(directory, `exports/halal-poster/${mode}/all.pdf`)), { code: 'ENOENT' });
    }
    const manifestBytes = await readFile(manifestPath);
    const repeat = await packagePdfBundles({ directory, projects: [project, legacy], log: () => {} });
    assert.deepEqual(repeat, { projects: 0, savedBytes: 0 });
    assert.deepEqual(await readFile(manifestPath), manifestBytes);
    const migrated = await packagePdfBundles({ directory, projects: [{ ...project, pdfPackaging: 'project-margins' }, legacy], log: () => {} });
    assert.equal(migrated.projects, 1, 'an existing per-design bundle can be repackaged without rendering');
    const afterMigration = JSON.parse(await readFile(manifestPath, 'utf8'));
    assert.deepEqual(afterMigration.projects['bazaar-dec-2026'], legacyOutput);
    const shared = afterMigration.projects['halal-poster'].projectBundle;
    assert.equal(shared.pageCount, 11);
    assert.deepEqual(shared.pageOrder, ['alam']);
    const sharedPdf = await PDFDocument.load(await readFile(path.join(directory, shared.path)), { updateMetadata: false });
    assert.equal(sharedPdf.getPageCount(), 11);
    assert.equal(contentHash(sharedPdf.getPage(7)), (await fixture()).expected.get(7).content);
    await assert.rejects(readFile(path.join(directory, 'exports/halal-poster/margins/alam.pdf')), { code: 'ENOENT' });
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test('one project PDF preserves all six designs and eleven margins with shared exact image data', async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'poster-project-pdf-'));
  try {
    const { sources, expected } = await fixture();
    const pageOrder = ['klasik', 'klasik-level-1', 'klasik-level-2', 'klasik-level-3', 'alam', 'persik-modern'];
    const project = { id: 'halal-poster', title: 'Halal Poster', pdfPackaging: 'project-margins',
      format: { widthMm: 210, heightMm: 297, marginMm: 4, dpi: 300 }, margins: { defaultMm: 4, maxMm: 10 },
      pages: pageOrder.map(id => ({ id, name: id })) };
    const output = { pageOrder, marginValues: allMargins, bundleMarginValues: customMargins, marginBundles: {}, modes: {} };
    await mkdir(path.join(directory, 'data'), { recursive: true });
    async function save(relative, bytes, extra = {}) {
      await mkdir(path.dirname(path.join(directory, relative)), { recursive: true });
      await writeFile(path.join(directory, relative), bytes);
      return fileRecord(directory, relative, extra);
    }
    for (const mm of allMargins) output.modes[marginKey(mm, project)] = { marginMm: mm, pages: {} };
    const prepared = [];
    const obsoletePaths = [];
    for (const pageId of pageOrder) {
      for (const source of sources) {
        const pdf = await PDFDocument.load(source.bytes, { updateMetadata: false });
        for (const page of pdf.getPages()) page.node.set(PDFName.of('TestDesignId'), PDFString.of(pageId));
        const bytes = await pdf.save();
        prepared.push({ bytes, pageId, marginValues: source.marginValues });
        const custom = source.marginValues.length > 1;
        const mode = custom ? 'margins' : marginKey(source.marginValues[0], project);
        const record = await save(`exports/${project.id}/${mode}/${pageId}.pdf`, bytes,
          { pageCount: source.marginValues.length, ...(custom ? { marginValues: customMargins } : {}) });
        obsoletePaths.push(record.path);
        if (custom) output.marginBundles[pageId] = record;
        for (const mm of source.marginValues) output.modes[marginKey(mm, project)].pages[pageId] = {
          pdf: custom ? { bundlePath: record.path, pageIndex: customMargins.indexOf(mm) } : record,
          png: { derivedFrom: 'pdf', width: 2480, height: 3508, dpi: 300 },
        };
      }
    }
    for (const mm of [0, 4]) {
      const combined = await PDFDocument.create();
      for (const source of prepared.filter(source => source.marginValues.length === 1 && source.marginValues[0] === mm)) {
        const pdf = await PDFDocument.load(source.bytes, { updateMetadata: false });
        for (const page of await combined.copyPages(pdf, [0])) combined.addPage(page);
      }
      const mode = marginKey(mm, project);
      output.modes[mode].combinedPdf = await save(`exports/${project.id}/${mode}/all.pdf`, await combined.save(), { pageCount: 6 });
      obsoletePaths.push(output.modes[mode].combinedPdf.path);
    }
    const legacyRecord = await save('exports/bazaar-dec-2026/none/maskot.pdf', sources[1].bytes);
    const legacyOutput = { proof: 'unchanged legacy project', pdf: legacyRecord };
    const manifestPath = path.join(directory, 'data/export-manifest.json');
    await writeFile(manifestPath, JSON.stringify({ version: 3, sourceSha256: await sourceFingerprint(directory),
      projects: { 'halal-poster': output, 'bazaar-dec-2026': legacyOutput } }));
    const result = await packagePdfBundles({ directory, projects: [project, { id: 'bazaar-dec-2026' }], log: () => {} });
    assert.equal(result.projects, 1);
    assert(result.savedBytes > 0);
    const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
    const packed = manifest.projects[project.id];
    assert.equal(packed.pdfPackaging, 'project-margins');
    assert.deepEqual(packed.marginBundles, {});
    assert.deepEqual(packed.projectBundle.pageOrder, pageOrder);
    assert.deepEqual(packed.projectBundle.marginValues, allMargins);
    assert.equal(packed.projectBundle.pageCount, 66);
    assert.equal(packed.projectBundle.path, `exports/${project.id}/margins/all.pdf`);
    const bytes = await readFile(path.join(directory, packed.projectBundle.path));
    assert.equal(bytes.length, packed.projectBundle.bytes);
    assert.equal(hash(bytes), packed.projectBundle.sha256);
    const pdf = await PDFDocument.load(bytes, { updateMetadata: false });
    assert.equal(pdf.getPageCount(), 66);
    const original = await PDFDocument.load(sources[0].bytes, { updateMetadata: false });
    const pixels = doc => imageStreams(doc).map(stream => [hash(stream.contents), hash(decodePDFRawStream(stream).decode())]).sort();
    assert.deepEqual(pixels(pdf), pixels(original), 'all six designs share one original RGB/alpha pair');
    for (const [designIndex, pageId] of pageOrder.entries()) for (const mm of allMargins) {
      const index = designIndex * 11 + mm;
      const page = pdf.getPage(index);
      assert.equal(page.node.get(PDFName.of('TestDesignId')).decodeText(), pageId);
      assert.equal(contentHash(page), expected.get(mm).content);
      assert.deepEqual(page.getMediaBox(), expected.get(mm).box);
      assert.deepEqual(uriFor(page), expected.get(mm).uri);
      const record = packed.modes[marginKey(mm, project)].pages[pageId];
      assert.deepEqual(record.pdf, { bundlePath: packed.projectBundle.path, pageIndex: index,
        pageCount: 1, widthMm: 210, heightMm: 297 });
      assert.deepEqual(record.png, output.modes[marginKey(mm, project)].pages[pageId].png);
    }
    const extracted = await PDFDocument.create();
    for (const page of await extracted.copyPages(pdf, [65, 0, 37])) extracted.addPage(page);
    const selected = await PDFDocument.load(await extracted.save(), { updateMetadata: false });
    assert.deepEqual(selected.getPages().map(page => page.node.get(PDFName.of('TestDesignId')).decodeText()), ['persik-modern', 'klasik', 'klasik-level-3']);
    assert.deepEqual(selected.getPages().map(contentHash), [expected.get(10).content, expected.get(0).content, expected.get(4).content]);
    for (const relative of obsoletePaths) await assert.rejects(readFile(path.join(directory, relative)), { code: 'ENOENT' });
    for (const mode of ['none', 'print']) assert.equal(packed.modes[mode].combinedPdf, undefined);
    assert.deepEqual(manifest.projects['bazaar-dec-2026'], legacyOutput);
    assert.equal(hash(await readFile(path.join(directory, legacyRecord.path))), legacyRecord.sha256);
    const beforeRepeat = await readFile(manifestPath);
    assert.deepEqual(await packagePdfBundles({ directory, projects: [project], log: () => {} }), { projects: 0, savedBytes: 0 });
    assert.deepEqual(await readFile(manifestPath), beforeRepeat);
    assert.equal(hash(await readFile(path.join(directory, packed.projectBundle.path))), packed.projectBundle.sha256);
    const direct = await bundleProjectPdfs({ sources: prepared, pageOrder, marginValues: allMargins, title: 'Halal Poster - All designs and print margins' });
    assert.equal(hash(direct.bytes), packed.projectBundle.sha256, 'packaging has deterministic output');
  } finally { await rm(directory, { recursive: true, force: true }); }
});
