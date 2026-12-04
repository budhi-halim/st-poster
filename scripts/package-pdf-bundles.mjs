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

export async function bundleMarginPdfs({ sources, marginValues, title }) {
  const output = await PDFDocument.create();
  const pages = new Map();
  let originalDate;
  for (const source of sources) {
    const document = await PDFDocument.load(source.bytes, { updateMetadata: false });
    assert.equal(document.getPageCount(), source.marginValues.length, 'Source PDF has an unexpected page count');
    originalDate ||= document.getCreationDate() || new Date(0);
    const copies = await output.copyPages(document, document.getPageIndices());
    for (const [index, mm] of source.marginValues.entries()) {
      assert(!pages.has(mm), `Duplicate margin page: ${mm}`);
      pages.set(mm, copies[index]);
    }
  }
  assert.equal(pages.size, marginValues.length, 'Source PDFs have missing or extra margins');
  for (const mm of marginValues) {
    assert(pages.has(mm), `Missing margin page: ${mm}`);
    output.addPage(pages.get(mm));
  }
  output.setTitle(title);
  output.setAuthor('Sweet Times');
  output.setSubject(`Margins per side, in page order: ${marginValues.join(', ')} mm.`);
  output.setCreator('Sweet Times Poster');
  output.setProducer('Sweet Times Poster - lossless margin packaging');
  output.setCreationDate(originalDate);
  output.setModificationDate(originalDate);
  const deduplicatedImages = deduplicatePdfImages(output);
  const bytes = await output.save({ useObjectStreams: true, addDefaultPage: false, updateFieldAppearances: false });
  return { bytes, deduplicatedImages };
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
  const selected = projects.filter(project => project.pdfPackaging === PACKAGING);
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
