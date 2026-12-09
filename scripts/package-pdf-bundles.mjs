import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { readFile, writeFile, rename, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { PDFDocument, PDFArray, PDFDict, PDFName, PDFRawStream, PDFRef, PDFStream } from 'pdf-lib';
import { DIST, ROOT, hash, loadProjects, safePath, selectProjects, sourceFingerprint } from './export-contract.mjs';
import { getMarginConfig, marginKey } from '../posters/margins.mjs';

const PACKAGING = 'all-margins';
const PROJECT_PACKAGING = 'project-margins';
const DEDUPLICATED_PACKAGING = 'deduplicated';

// Compare complete image resources, including color profiles and soft masks.
// Only references change: original compressed image bytes remain untouched.
export function deduplicatePdfImages(document) {
  const context = document.context;
  const memo = new WeakMap();
  const identities = new WeakMap();
  let nextIdentity = 0;
  const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
  function signature(value, active = new Set()) {
    if (value instanceof PDFRef) return signature(context.lookup(value), active);
    if (!value || typeof value !== 'object') return String(value);
    if (memo.has(value)) return memo.get(value);
    if (!identities.has(value)) identities.set(value, nextIdentity++);
    if (active.has(value)) return `cycle:${identities.get(value)}`;
    active.add(value);
    let result;
    const dictionary = (dict, stream = false) => dict.entries()
      .filter(([key]) => !stream || key.toString() !== '/Length')
      .sort(([a], [b]) => a.toString().localeCompare(b.toString(), 'en'))
      .map(([key, child]) => [key.toString(), signature(child, active)]);
    if (value instanceof PDFRawStream) result = digest(['stream', dictionary(value.dict, true), hash(value.contents)]);
    else if (value instanceof PDFDict) result = digest(['dictionary', dictionary(value)]);
    else if (value instanceof PDFArray) result = digest(['array', value.asArray().map(child => signature(child, active))]);
    else result = `${value.constructor.name}:${value.toString()}`;
    active.delete(value);
    memo.set(value, result);
    return result;
  }
  const originals = new Map();
  const replacements = new Map();
  const duplicateRefs = [];
  for (const [ref, object] of context.enumerateIndirectObjects()) {
    if (!(object instanceof PDFRawStream) || object.dict.get(PDFName.of('Subtype')) !== PDFName.of('Image')) continue;
    const key = signature(object);
    if (originals.has(key)) {
      replacements.set(ref.toString(), originals.get(key));
      duplicateRefs.push(ref);
    } else originals.set(key, ref);
  }
  const visited = new WeakSet();
  function replace(value) {
    if (value instanceof PDFRef) return replacements.get(value.toString()) || value;
    if (!value || typeof value !== 'object' || visited.has(value)) return value;
    visited.add(value);
    if (value instanceof PDFStream) replace(value.dict);
    else if (value instanceof PDFDict) for (const [key, child] of value.entries()) value.set(key, replace(child));
    else if (value instanceof PDFArray) for (let i = 0; i < value.size(); i++) value.set(i, replace(value.get(i)));
    return value;
  }
  for (const [ref, object] of context.enumerateIndirectObjects()) {
    if (!replacements.has(ref.toString())) context.assign(ref, replace(object));
  }
  for (const ref of duplicateRefs) context.delete(ref);
  return duplicateRefs.length;
}

async function bundlePdfPages({ sources, pageKeys, title, subject }) {
  const output = await PDFDocument.create();
  const pages = new Map();
  let originalDate;
  for (const source of sources) {
    const document = await PDFDocument.load(source.bytes, { updateMetadata: false });
    assert.equal(document.getPageCount(), source.pageKeys.length, 'Source PDF has an unexpected page count');
    originalDate ||= document.getCreationDate() || new Date(0);
    const copies = await output.copyPages(document, document.getPageIndices());
    for (const [index, key] of source.pageKeys.entries()) {
      assert(!pages.has(key), `Duplicate print page: ${key}`);
      pages.set(key, copies[index]);
    }
  }
  assert.equal(pages.size, pageKeys.length, 'Source PDFs have missing or extra print pages');
  for (const key of pageKeys) {
    assert(pages.has(key), `Missing print page: ${key}`);
    output.addPage(pages.get(key));
  }
  output.setTitle(title);
  output.setAuthor('Sweet Times');
  output.setSubject(subject);
  output.setCreator('Sweet Times Poster');
  output.setProducer('Sweet Times Poster - lossless margin packaging');
  output.setCreationDate(originalDate);
  output.setModificationDate(originalDate);
  const deduplicatedImages = deduplicatePdfImages(output);
  const bytes = await output.save({ useObjectStreams: true, addDefaultPage: false, updateFieldAppearances: false });
  return { bytes, deduplicatedImages };
}

export function bundleMarginPdfs({ sources, marginValues, title }) {
  return bundlePdfPages({
    sources: sources.map(source => ({ bytes: source.bytes, pageKeys: source.marginValues })),
    pageKeys: marginValues, title,
    subject: `Margins per side, in page order: ${marginValues.join(', ')} mm.`,
  });
}

export function bundleProjectPdfs({ sources, pageOrder, marginValues, title }) {
  assert.equal(new Set(pageOrder).size, pageOrder.length, 'Project PDF requires unique design IDs');
  const key = (pageId, mm) => `${pageId}:${mm}`;
  return bundlePdfPages({
    sources: sources.map(source => ({ bytes: source.bytes, pageKeys: source.marginValues.map(mm => key(source.pageId, mm)) })),
    pageKeys: pageOrder.flatMap(pageId => marginValues.map(mm => key(pageId, mm))), title,
    subject: `Designs in order: ${pageOrder.join(', ')}. Each design contains margins per side: ${marginValues.join(', ')} mm.`,
  });
}

async function verifiedBytes(directory, record) {
  assert(record?.path && Number.isInteger(record.bytes) && record.sha256, 'Missing PDF file record');
  const bytes = await readFile(safePath(directory, record.path));
  assert.equal(bytes.length, record.bytes, `File size changed: ${record.path}`);
  assert.equal(hash(bytes), record.sha256, `File checksum changed: ${record.path}`);
  return bytes;
}

export async function packagePdfBundles({ directory = DIST, projects, log = console.log } = {}) {
  projects ||= await loadProjects();
  const selected = projects.filter(project => [PACKAGING, PROJECT_PACKAGING, DEDUPLICATED_PACKAGING].includes(project.pdfPackaging));
  if (!selected.length) return { projects: 0, savedBytes: 0 };
  const manifestPath = path.join(directory, 'data/export-manifest.json');
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
  assert.equal(await sourceFingerprint(directory), manifest.sourceSha256, 'Cannot package stale exports');
  const staged = [];
  const removed = new Set();
  let savedBytes = 0;
  let packagedProjects = 0;
  for (const project of selected) {
    const output = manifest.projects[project.id];
    if (!output) continue; // A targeted build may intentionally omit this project.
    const config = getMarginConfig(project);
    const pageOrder = project.pages.map(page => page.id);
    if (project.pdfPackaging === DEDUPLICATED_PACKAGING) {
      // Retain the existing direct downloads and custom-margin bundles. Each
      // PDF shares only its own identical image resources, so selecting one
      // poster never requires a larger project-wide file on a mobile device.
      assert(!output.pdfPackaging || output.pdfPackaging === DEDUPLICATED_PACKAGING,
        `${project.id}: cannot restore direct PDFs from ${output.pdfPackaging} packaging`);
      assert.deepEqual(output.bundleMarginValues, config.bundleValues);
      const records = new Map();
      const include = (record, pageCount) => {
        assert(record?.path?.startsWith(`exports/${project.id}/`) && record.path.endsWith('.pdf'), `${project.id}: PDF record leaves its project`);
        assert.equal(record.pageCount, pageCount, `${record.path}: unexpected recorded page count`);
        assert(!records.has(record.path), `${record.path}: duplicate PDF file record`);
        records.set(record.path, { record, pageCount });
      };
      for (const page of project.pages) {
        const bundle = output.marginBundles[page.id];
        assert.deepEqual(bundle.marginValues, config.bundleValues);
        include(bundle, config.bundleValues.length);
        for (const mm of [0, config.defaultMm]) include(output.modes[marginKey(mm, project)].pages[page.id].pdf, 1);
      }
      for (const mm of [0, config.defaultMm]) include(output.modes[marginKey(mm, project)].combinedPdf, pageOrder.length);
      let imageDuplicates = 0;
      let projectSavings = 0;
      for (const { record, pageCount } of records.values()) {
        const bytes = await verifiedBytes(directory, record);
        if (output.pdfPackaging === DEDUPLICATED_PACKAGING) continue;
        const document = await PDFDocument.load(bytes, { updateMetadata: false });
        assert.equal(document.getPageCount(), pageCount, `${record.path}: unexpected PDF page count`);
        const duplicates = deduplicatePdfImages(document);
        if (!duplicates) continue; // Keep an already-efficient file byte-for-byte.
        const packed = await document.save({ useObjectStreams: true, addDefaultPage: false, updateFieldAppearances: false });
        if (packed.length >= bytes.length) continue;
        staged.push({ target: safePath(directory, record.path), bytes: packed });
        record.bytes = packed.length;
        record.sha256 = hash(packed);
        projectSavings += bytes.length - packed.length;
        imageDuplicates += duplicates;
      }
      if (output.pdfPackaging === DEDUPLICATED_PACKAGING) {
        log(`Retained deduplicated PDFs for ${project.id}; direct downloads and print PNGs are unchanged.`);
        continue;
      }
      output.pdfPackaging = DEDUPLICATED_PACKAGING;
      packagedProjects++;
      savedBytes += projectSavings;
      log(`Deduplicated ${project.id}: ${records.size} PDFs, ${imageDuplicates} duplicate image resources removed, ${(projectSavings / 1_000_000).toFixed(2)} MB saved; original paths, page geometry, image bytes, and print PNGs retained.`);
      continue;
    }
    if (project.pdfPackaging === PROJECT_PACKAGING) {
      const sharedPath = `exports/${project.id}/margins/all.pdf`;
      const sharedTarget = safePath(directory, sharedPath);
      if (output.pdfPackaging === PROJECT_PACKAGING) {
        const record = output.projectBundle;
        assert.deepEqual(output.bundleMarginValues, config.values);
        assert.deepEqual(output.marginBundles, {});
        assert.equal(record.path, sharedPath);
        assert.deepEqual(record.pageOrder, pageOrder);
        assert.deepEqual(record.marginValues, config.values);
        assert.equal(record.pageCount, pageOrder.length * config.values.length);
        await verifiedBytes(directory, record);
        for (const [pageIndex, page] of project.pages.entries()) for (const [marginIndex, mm] of config.values.entries()) {
          const pdf = output.modes[marginKey(mm, project)].pages[page.id].pdf;
          assert.equal(pdf.bundlePath, record.path);
          assert.equal(pdf.pageIndex, pageIndex * config.values.length + marginIndex);
        }
        for (const mm of [0, config.defaultMm]) assert(!output.modes[marginKey(mm, project)].combinedPdf);
        log(`Retained packaged PDF for ${project.id}; all designs and margins are complete.`);
        continue;
      }
      assert(!output.pdfPackaging || output.pdfPackaging === PACKAGING, `Unsupported existing PDF packaging: ${output.pdfPackaging}`);
      const sources = [];
      let originalBytes = 0;
      const collect = async (record, pageId, marginValues) => {
        assert(record?.path?.startsWith(`exports/${project.id}/`) && record.path.endsWith('.pdf'), `${project.id}: PDF record leaves its project`);
        const bytes = await verifiedBytes(directory, record);
        originalBytes += bytes.length;
        removed.add(safePath(directory, record.path));
        if (pageId !== undefined) sources.push({ bytes, pageId, marginValues });
      };
      for (const page of project.pages) {
        const custom = output.marginBundles[page.id];
        const storedMargins = output.pdfPackaging === PACKAGING ? config.values : config.bundleValues;
        assert.deepEqual(custom.marginValues, storedMargins);
        await collect(custom, page.id, storedMargins);
        if (!output.pdfPackaging) for (const mm of [0, config.defaultMm]) {
          await collect(output.modes[marginKey(mm, project)].pages[page.id].pdf, page.id, [mm]);
        }
      }
      if (!output.pdfPackaging) for (const mm of [0, config.defaultMm]) {
        await collect(output.modes[marginKey(mm, project)].combinedPdf);
      }
      const result = await bundleProjectPdfs({ sources, pageOrder, marginValues: config.values, title: `${project.title} - All designs and print margins` });
      staged.push({ target: sharedTarget, bytes: result.bytes });
      removed.delete(sharedTarget);
      output.projectBundle = { path: sharedPath, bytes: result.bytes.length, sha256: hash(result.bytes),
        pageCount: pageOrder.length * config.values.length, marginValues: config.values, pageOrder };
      output.marginBundles = {};
      output.pdfPackaging = PROJECT_PACKAGING;
      output.bundleMarginValues = config.values;
      for (const [pageIndex, page] of project.pages.entries()) for (const [marginIndex, mm] of config.values.entries()) {
        output.modes[marginKey(mm, project)].pages[page.id].pdf = {
          bundlePath: sharedPath, pageIndex: pageIndex * config.values.length + marginIndex, pageCount: 1,
          widthMm: project.format.widthMm, heightMm: project.format.heightMm,
        };
      }
      for (const mm of [0, config.defaultMm]) delete output.modes[marginKey(mm, project)].combinedPdf;
      const projectSavings = originalBytes - result.bytes.length;
      packagedProjects++;
      savedBytes += projectSavings;
      log(`Packaged ${project.id}: one ${output.projectBundle.pageCount}-page PDF, ${result.deduplicatedImages} duplicate image resources removed, ${(projectSavings / 1_000_000).toFixed(2)} MB saved without changing image bytes or page geometry.`);
      continue;
    }
    if (output.pdfPackaging === PACKAGING) {
      assert.deepEqual(output.bundleMarginValues, config.values);
      for (const page of project.pages) {
        const record = output.marginBundles[page.id];
        assert.deepEqual(record.marginValues, config.values);
        assert.equal(record.pageCount, config.values.length);
        await verifiedBytes(directory, record);
        for (const mm of config.values) {
          const pdf = output.modes[marginKey(mm, project)].pages[page.id].pdf;
          assert.equal(pdf.bundlePath, record.path);
          assert.equal(pdf.pageIndex, mm);
        }
      }
      for (const mm of [0, config.defaultMm]) assert(!output.modes[marginKey(mm, project)].combinedPdf);
      log(`Retained packaged PDFs for ${project.id}; all margin bundles are complete.`);
      continue;
    }
    assert(!output.pdfPackaging, `Unsupported existing PDF packaging: ${output.pdfPackaging}`);
    let imageDuplicates = 0;
    let projectSavings = 0;
    const ownPdf = record => assert(record?.path?.startsWith(`exports/${project.id}/`) && record.path.endsWith('.pdf'), `${project.id}: PDF record leaves its project`);
    for (const page of project.pages) {
      const custom = output.marginBundles[page.id];
      assert.deepEqual(custom.marginValues, config.bundleValues);
      const records = [custom, ...[0, config.defaultMm].map(mm => output.modes[marginKey(mm, project)].pages[page.id].pdf)];
      const margins = [config.bundleValues, [0], [config.defaultMm]];
      const sources = [];
      for (let i = 0; i < records.length; i++) {
        ownPdf(records[i]);
        sources.push({ bytes: await verifiedBytes(directory, records[i]), marginValues: margins[i] });
      }
      const result = await bundleMarginPdfs({ sources, marginValues: config.values, title: `${project.title} - ${page.name} - All print margins` });
      imageDuplicates += result.deduplicatedImages;
      projectSavings += records.reduce((sum, record) => sum + record.bytes, 0) - result.bytes.length;
      staged.push({ target: safePath(directory, custom.path), bytes: result.bytes });
      output.marginBundles[page.id] = { path: custom.path, bytes: result.bytes.length, sha256: hash(result.bytes),
        pageCount: config.values.length, marginValues: config.values };
      for (const mm of config.values) output.modes[marginKey(mm, project)].pages[page.id].pdf = {
        bundlePath: custom.path, pageIndex: mm, pageCount: 1,
        widthMm: project.format.widthMm, heightMm: project.format.heightMm,
      };
      for (const record of records.slice(1)) removed.add(safePath(directory, record.path));
    }
    for (const mm of [0, config.defaultMm]) {
      const mode = output.modes[marginKey(mm, project)];
      ownPdf(mode.combinedPdf);
      await verifiedBytes(directory, mode.combinedPdf);
      projectSavings += mode.combinedPdf.bytes;
      removed.add(safePath(directory, mode.combinedPdf.path));
      delete mode.combinedPdf;
    }
    output.pdfPackaging = PACKAGING;
    output.bundleMarginValues = config.values;
    packagedProjects++;
    savedBytes += projectSavings;
    log(`Packaged ${project.id}: ${project.pages.length} complete margin PDFs, ${imageDuplicates} duplicate image resources removed, ${(projectSavings / 1_000_000).toFixed(2)} MB saved without changing image bytes or page geometry.`);
  }
  if (!packagedProjects) return { projects: 0, savedBytes: 0 };
  // Prepare every replacement before invalidating the old manifest. A failed
  // installation must never leave a manifest advertising a partial bundle set.
  const suffix = `.packaging-${randomUUID()}`;
  try {
    for (const item of staged) await writeFile(item.target + suffix, item.bytes);
    await rm(manifestPath);
    for (const item of staged) await rename(item.target + suffix, item.target);
    for (const target of removed) await rm(target);
    await writeFile(manifestPath + suffix, JSON.stringify(manifest, null, 2) + '\n');
    await rename(manifestPath + suffix, manifestPath);
  } finally {
    for (const item of staged) await rm(item.target + suffix, { force: true });
    await rm(manifestPath + suffix, { force: true });
  }
  return { projects: packagedProjects, savedBytes };
}

// --render keeps `npm run export -- --project=...` a complete export operation.
// The production build invokes this without --render after its existing renderer.
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const render = args.includes('--render');
  const exportArgs = args.filter(argument => argument !== '--render');
  const projects = selectProjects(await loadProjects(), exportArgs.filter(argument => argument !== '--incremental'));
  if (!render) assert(!exportArgs.includes('--incremental'), '--incremental requires --render');
  if (render) {
    const result = spawnSync(process.execPath, [path.join(ROOT, 'scripts/export-posters.mjs'), ...exportArgs], { cwd: ROOT, stdio: 'inherit' });
    if (result.status !== 0) process.exit(result.status || 1);
  }
  await packagePdfBundles({ projects });
}
