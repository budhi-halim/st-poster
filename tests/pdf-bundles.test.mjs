import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, writeFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { PDFDocument, PDFName, PDFString, PDFArray, PDFRawStream, decodePDFRawStream, StandardFonts } from 'pdf-lib';
import { bundleMarginPdfs, deduplicatePdfImages, packagePdfBundles } from '../scripts/package-pdf-bundles.mjs';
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
  } finally { await rm(directory, { recursive: true, force: true }); }
});
