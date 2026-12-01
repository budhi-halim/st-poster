import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rename, rm, symlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { DIST, ROOT, exists, hash, safePath, sourceFingerprint } from './export-contract.mjs';
import { getMarginConfig } from '../posters/margins.mjs';
import { projectInputFingerprint, projectRenderFingerprint } from './project-fingerprint.mjs';

export function exportRecords(project) {
  const records = new Map();
  function visit(value) {
    if (!value || typeof value !== 'object') return;
    if (typeof value.path === 'string' && Number.isInteger(value.bytes) && /^[a-f0-9]{64}$/.test(value.sha256 || '')) {
      records.set(value.path, value);
    }
    for (const child of Object.values(value)) if (child && typeof child === 'object') visit(child);
  }
  visit(project);
  return [...records.values()];
}

async function fetchBytes(url) {
  const response = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(120_000) });
  assert(response.ok, `Could not read cached exports (${response.status}): ${url}`);
  return Buffer.from(await response.arrayBuffer());
}

async function pinnedBaseline(revision, expectedSourceHash) {
  assert(/^[a-f0-9]{40}$/.test(revision || ''), 'Legacy export reuse requires a full pinned baseline commit');
  const directory = await mkdtemp(path.join(os.tmpdir(), 'sweet-times-export-baseline-'));
  try {
    const archive = spawnSync('git', ['archive', revision], { cwd: ROOT, maxBuffer: 200 * 1024 * 1024 });
    assert.equal(archive.status, 0, `Cannot read pinned baseline ${revision}: ${archive.stderr?.toString()}`);
    const unpack = spawnSync('tar', ['-x', '-C', directory], { input: archive.stdout });
    assert.equal(unpack.status, 0, 'Cannot unpack the pinned source baseline');
    await symlink(path.join(ROOT, 'node_modules'), path.join(directory, 'node_modules'), 'dir');
    // This copies/stamps source only. It never launches Chromium or rerenders
    // any old posters. The published manifest must belong to this exact source.
    const build = spawnSync(process.execPath, ['scripts/build.mjs', '--preview'], { cwd: directory, encoding: 'utf8', maxBuffer: 10 * 1024 * 1024 });
    assert.equal(build.status, 0, `Pinned source build failed: ${build.stderr || build.stdout}`);
    assert.equal(await sourceFingerprint(path.join(directory, 'dist')), expectedSourceHash,
      'Published exports do not match the pinned baseline; refusing legacy reuse');
    const registry = await import(pathToFileURL(path.join(directory, 'posters/registry.mjs')).href);
    return { directory, registry };
  } catch (error) {
    await rm(directory, { recursive: true, force: true });
    throw error;
  }
}

/** Copy only unchanged print outputs, verifying every downloaded byte. */
export async function hydrateExports({ url, baseline, projects, renderPage }) {
  const base = new URL(url.endsWith('/') ? url : `${url}/`);
  assert(['https:', 'http:'].includes(base.protocol), 'Export reuse needs an HTTP(S) site URL');
  const published = JSON.parse((await fetchBytes(new URL('data/export-manifest.json', base))).toString('utf8'));
  assert([2, 3].includes(published.version), 'Unsupported published export manifest');
  const manifestPath = path.join(DIST, 'data/export-manifest.json');
  const existing = await exists(manifestPath) ? JSON.parse(await readFile(manifestPath, 'utf8')) : null;
  const outputs = {};
  let legacy;
  let transferredBytes = 0;
  try {
    for (const project of projects) {
      const inputSha256 = await projectInputFingerprint(project, ROOT, renderPage);
      const renderSha256 = await projectRenderFingerprint(inputSha256, ROOT);
      const local = existing?.projects?.[project.id];
      if (local?.renderSha256 === renderSha256) {
        const records = exportRecords(local);
        let complete = records.length > 0;
        for (const record of records) {
          const target = safePath(DIST, record.path);
          if (!await exists(target)) { complete = false; break; }
          const bytes = await readFile(target);
          if (bytes.length !== record.bytes || hash(bytes) !== record.sha256) { complete = false; break; }
        }
        if (complete) { outputs[project.id] = local; continue; }
      }
      const candidate = published.projects?.[project.id];
      if (!candidate) continue;
      let matches = candidate.renderSha256 === renderSha256;
      let legacyMigration = false;
      if (!candidate.renderSha256 && baseline) {
        legacy ||= await pinnedBaseline(baseline, published.sourceSha256);
        const original = legacy.registry.projects.find(value => value.id === project.id);
        if (original) {
          const originalHash = await projectInputFingerprint(original, legacy.directory, legacy.registry.renderPage);
          matches = originalHash === inputSha256;
          legacyMigration = matches;
        }
      }
      if (!matches) {
        console.log(`Rebuild required for ${project.id}: print sources, assets, or renderer changed.`);
        continue;
      }
      assert.deepEqual(candidate.pageOrder, project.pages.map(page => page.id), `${project.id}: cached page order changed`);
      const records = exportRecords(candidate);
      assert(records.length, `${project.id}: cached export list is empty`);
      for (const record of records) assert(['exports', 'thumbnails', 'previews'].some(prefix => record.path.startsWith(`${prefix}/${project.id}/`)), 'Cached resource leaves its project');
      let next = 0;
      let completed = 0;
      await Promise.all(Array.from({ length: 4 }, async () => {
        while (next < records.length) {
          const record = records[next++];
          const target = safePath(DIST, record.path);
          if (await exists(target)) {
            const bytes = await readFile(target);
            if (bytes.length === record.bytes && hash(bytes) === record.sha256) { completed++; continue; }
          }
          const bytes = await fetchBytes(new URL(record.path, base));
          assert.equal(bytes.length, record.bytes, `Cached file size changed: ${record.path}`);
          assert.equal(hash(bytes), record.sha256, `Cached checksum changed: ${record.path}`);
          await mkdir(path.dirname(target), { recursive: true });
          await writeFile(`${target}.partial`, bytes);
          await rename(`${target}.partial`, target);
          transferredBytes += bytes.length;
          if (++completed % 30 === 0 || completed === records.length) console.log(`Verified cached ${project.id}: ${completed}/${records.length} files`);
        }
      }));
      const config = getMarginConfig(project);
      outputs[project.id] = { ...candidate, inputSha256, renderSha256,
        validatedMargins: config.validationMm,
        reusedFrom: { sourceSha256: published.sourceSha256, ...(legacyMigration ? { baselineCommit: baseline } : {}) } };
      console.log(`Reused ${project.id}; original print files are unchanged.`);
    }
    const manifest = { version: 3, generatedAt: new Date().toISOString(), sourceSha256: await sourceFingerprint(),
      generator: existing?.generator || published.generator,
      partial: Object.keys(outputs).length !== projects.length, projects: outputs };
    await mkdir(path.dirname(manifestPath), { recursive: true });
    await writeFile(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
    console.log(`Hydrated ${(transferredBytes / 1_000_000).toFixed(1)} MB of verified print files without rerendering them.`);
    return manifest;
  } finally {
    if (legacy) await rm(legacy.directory, { recursive: true, force: true });
  }
}
