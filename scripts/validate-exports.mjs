import assert from 'node:assert/strict';
import { readFile, readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { PDFDocument } from 'pdf-lib';
import sharp from 'sharp';
import { DIST, ROOT, DIRECT_MODES, dimensions, hash, loadProjects, selectProjects, safePath, sourceFingerprint } from './export-contract.mjs';
import { getMarginConfig, marginKey, bundlePageIndex, hasPrebuiltPng, normalizeMargin } from '../posters/margins.mjs';
import { projectInputFingerprint, projectRenderFingerprint } from './project-fingerprint.mjs';
import { renderPage } from '../posters/registry.mjs';
import { validateStaticAssets } from './validate-static.mjs';

const manifest = JSON.parse(await readFile(path.join(DIST, 'data/export-manifest.json'), 'utf8'));
assert.equal(manifest.version, 3, 'Unsupported export manifest');
assert.equal(await sourceFingerprint(), manifest.sourceSha256, 'Exports are stale: rebuild after changing site inputs');
const projects = await loadProjects();
const selectedProjects = selectProjects(projects, process.argv.slice(2));
const staticReferences = await validateStaticAssets({ allowMissingExports: selectedProjects.length !== projects.length });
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

for (const project of selectedProjects) {
  const config = getMarginConfig(project);
  const projectMarginsBundled = project.pdfPackaging === 'project-margins';
  const allMarginsBundled = project.pdfPackaging === 'all-margins' || projectMarginsBundled;
  const storedMargins = allMarginsBundled ? config.values : config.bundleValues;
  const modes = config.values.map(value => marginKey(value, project));
  const output = manifest.projects[project.id];
  const size = dimensions(project.format);
  assert(output, `${project.id}: project has no exports`);
  assert.deepEqual(output.pageOrder, project.pages.map(page => page.id), `${project.id}: wrong export order`);
  assert.deepEqual(output.marginValues, config.values);
  assert.deepEqual(output.validatedMargins, config.validationMm);
  assert.deepEqual(output.bundleMarginValues, storedMargins);
  if (project.pdfPackaging === 'deduplicated') {
    assert.equal(output.pdfPackaging, 'deduplicated', `${project.id}: PDF deduplication is incomplete`);
  }
  if (allMarginsBundled) {
    assert.equal(output.pdfPackaging, project.pdfPackaging, `${project.id}: PDF packaging is incomplete`);
    assert.deepEqual(project.prebuiltPngPages, [], `${project.id}: bundled downloads derive PNGs from their PDFs`);
  }
  const inputSha256 = await projectInputFingerprint(project, ROOT, renderPage);
  assert.equal(output.inputSha256, inputSha256, `${project.id}: poster inputs changed`);
  assert.equal(output.renderSha256, await projectRenderFingerprint(inputSha256, ROOT), `${project.id}: renderer changed`);
  if (projectMarginsBundled) {
    assert.deepEqual(output.marginBundles, {});
    assert.equal(output.projectBundle.path, `exports/${project.id}/margins/all.pdf`);
    assert.deepEqual(output.projectBundle.marginValues, storedMargins);
    assert.deepEqual(output.projectBundle.pageOrder, output.pageOrder);
    assert.equal(output.projectBundle.pageCount, project.pages.length * storedMargins.length);
    await checkPdf(output.projectBundle, size, project.pages.length * storedMargins.length);
  } else {
    for (const page of project.pages) {
      const record = output.marginBundles[page.id];
      assert.deepEqual(record.marginValues, storedMargins);
      await checkPdf(record, size, storedMargins.length);
    }
  }
  for (const mode of modes) {
    const modeOutput = output.modes[mode];
    assert(modeOutput, `${project.id}: missing margin mode ${mode}`);
    assert.equal(modeOutput.marginMm, normalizeMargin(mode, undefined, project));
    assert.deepEqual(Object.keys(modeOutput.pages), output.pageOrder, `${project.id}/${mode}: missing or extra pages`);
    for (const [pageIndex, page] of project.pages.entries()) {
      const records = modeOutput.pages[page.id];
      if (DIRECT_MODES.includes(mode) && !allMarginsBundled) {
        await checkPdf(records.pdf, size, 1);
      }
      if (DIRECT_MODES.includes(mode) && !allMarginsBundled && hasPrebuiltPng(page.id, project)) {
        const png = await sharp(await bytesFor(records.png)).metadata();
        assert.equal(png.format, 'png');
        assert.equal(png.width, size.width, `${records.png.path}: wrong raster width`);
        assert.equal(png.height, size.height, `${records.png.path}: wrong raster height`);
        assert.equal(png.density, project.format.dpi, `${records.png.path}: missing/wrong print DPI`);
      } else {
        if (allMarginsBundled || !DIRECT_MODES.includes(mode)) {
          assert.equal(records.pdf.bundlePath, projectMarginsBundled ? output.projectBundle.path : output.marginBundles[page.id].path);
          const storedIndex = allMarginsBundled ? storedMargins.indexOf(modeOutput.marginMm) : bundlePageIndex(mode, project);
          assert.equal(records.pdf.pageIndex, projectMarginsBundled ? pageIndex * storedMargins.length + storedIndex : storedIndex);
          assert.equal(records.pdf.pageCount, 1);
          assert.equal(records.pdf.widthMm, project.format.widthMm);
          assert.equal(records.pdf.heightMm, project.format.heightMm);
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
    if (DIRECT_MODES.includes(mode)) {
      if (allMarginsBundled) assert.equal(modeOutput.combinedPdf, undefined, `${project.id}: combined downloads are assembled from the margin bundles`);
      else await checkPdf(modeOutput.combinedPdf, size, project.pages.length);
    }
  }
}
if (selectedProjects.length === projects.length) assert.deepEqual(Object.keys(manifest.projects), projects.map(project => project.id), 'Manifest contains missing or stale projects');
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
