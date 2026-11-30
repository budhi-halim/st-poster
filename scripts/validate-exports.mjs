import assert from 'node:assert/strict';
import { readFile, readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { PDFDocument } from 'pdf-lib';
import sharp from 'sharp';
import { DIST, MODES, DIRECT_MODES, dimensions, hash, loadProjects, safePath, sourceFingerprint } from './export-contract.mjs';
import { MARGIN_VALUES, BUNDLE_MARGIN_VALUES, bundlePageIndex, hasPrebuiltPng, normalizeMargin } from '../posters/margins.mjs';
import { validateStaticAssets } from './validate-static.mjs';

const manifest = JSON.parse(await readFile(path.join(DIST, 'data/export-manifest.json'), 'utf8'));
assert.equal(manifest.version, 2, 'Unsupported export manifest');
assert.equal(await sourceFingerprint(), manifest.sourceSha256, 'Exports are stale: rebuild after changing site inputs');
const projects = await loadProjects();
const staticReferences = await validateStaticAssets();
let variants = 0;

async function bytesFor(record) {
  assert(record && record.path, 'Missing file record');
  const bytes = await readFile(safePath(DIST, record.path));
  assert.equal(bytes.length, record.bytes, `File size mismatch: ${record.path}`);
  assert.equal(hash(bytes), record.sha256, `Checksum mismatch: ${record.path}`);
  return bytes;
}

async function checkPdf(record, size, pageCount) {
  const pdf = await PDFDocument.load(await bytesFor(record));
  assert.equal(pdf.getPageCount(), pageCount, `${record.path}: wrong page count`);
  for (const page of pdf.getPages()) {
    assert(Math.abs(page.getWidth() - size.pointsWidth) < 0.001, `${record.path}: wrong physical width`);
    assert(Math.abs(page.getHeight() - size.pointsHeight) < 0.001, `${record.path}: wrong physical height`);
    assert(page.node.Contents(), `${record.path}: empty page content`);
  }
}

for (const project of projects) {
  const output = manifest.projects[project.id];
  const size = dimensions(project.format);
  assert(output, `${project.id}: project has no exports`);
  assert.deepEqual(output.pageOrder, project.pages.map(page => page.id), `${project.id}: wrong export order`);
  assert.deepEqual(output.marginValues, MARGIN_VALUES);
  for (const page of project.pages) {
    const record = output.marginBundles[page.id];
    assert.deepEqual(record.marginValues, BUNDLE_MARGIN_VALUES);
    await checkPdf(record, size, BUNDLE_MARGIN_VALUES.length);
  }
  for (const mode of MODES) {
    const modeOutput = output.modes[mode];
    assert(modeOutput, `${project.id}: missing margin mode ${mode}`);
    assert.equal(modeOutput.marginMm, normalizeMargin(mode));
    assert.deepEqual(Object.keys(modeOutput.pages), output.pageOrder, `${project.id}/${mode}: missing or extra pages`);
    for (const page of project.pages) {
      const records = modeOutput.pages[page.id];
      if (DIRECT_MODES.includes(mode)) {
        await checkPdf(records.pdf, size, 1);
      }
      if (DIRECT_MODES.includes(mode) && hasPrebuiltPng(page.id)) {
        const png = await sharp(await bytesFor(records.png)).metadata();
        assert.equal(png.format, 'png');
        assert.equal(png.width, size.width, `${records.png.path}: wrong raster width`);
        assert.equal(png.height, size.height, `${records.png.path}: wrong raster height`);
        assert.equal(png.density, project.format.dpi, `${records.png.path}: missing/wrong print DPI`);
      } else {
        if (!DIRECT_MODES.includes(mode)) {
          assert.equal(records.pdf.bundlePath, output.marginBundles[page.id].path);
          assert.equal(records.pdf.pageIndex, bundlePageIndex(mode));
        }
        assert.equal(records.png.derivedFrom, 'pdf');
        assert.equal(records.png.width, size.width);
        assert.equal(records.png.height, size.height);
        assert.equal(records.png.dpi, project.format.dpi);
      }
      const preview = await sharp(await bytesFor(records.preview)).metadata();
      assert.equal(preview.format, 'webp');
      assert.equal(preview.width, records.preview.width);
      assert.equal(preview.height, records.preview.height);
      const thumbnail = await sharp(await bytesFor(records.thumbnail)).metadata();
      assert.equal(thumbnail.format, 'webp');
      assert.equal(thumbnail.width, records.thumbnail.width);
      assert.equal(thumbnail.height, records.thumbnail.height);
      variants++;
    }
    if (DIRECT_MODES.includes(mode)) await checkPdf(modeOutput.combinedPdf, size, project.pages.length);
  }
}
assert.deepEqual(Object.keys(manifest.projects), projects.map(project => project.id), 'Manifest contains stale projects');
async function directoryBytes(directory) {
  let total = 0;
  for (const item of await readdir(directory, { withFileTypes: true })) {
    const target = path.join(directory, item.name);
    total += item.isDirectory() ? await directoryBytes(target) : (await stat(target)).size;
  }
  return total;
}
const siteBytes = await directoryBytes(DIST);
assert(siteBytes < 1000000000, `Site exceeds the 1 GB Pages budget: ${siteBytes} bytes`);
console.log(`Site size: ${(siteBytes / 1000000).toFixed(1)} MB.`);
console.log(`Validated ${variants} page variants and ${staticReferences} static asset references: fixed physical PDF dimensions, PNG pixels/DPI, page order, files and checksums.`);
