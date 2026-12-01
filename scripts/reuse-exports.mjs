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

const FETCH_ATTEMPTS = 5;
const FETCH_TIMEOUT_MS = 60_000;
const MAX_RETRY_DELAY_MS = 10_000;
const TRANSIENT_NETWORK_CODES = new Set([
  'ECONNRESET', 'ECONNREFUSED', 'EPIPE', 'ETIMEDOUT', 'EAI_AGAIN', 'ENETUNREACH', 'EHOSTUNREACH',
  'UND_ERR_CONNECT_TIMEOUT', 'UND_ERR_HEADERS_TIMEOUT', 'UND_ERR_BODY_TIMEOUT', 'UND_ERR_SOCKET'
]);

function transientNetworkError(error, visited = new Set()) {
  if (!error || typeof error !== 'object' || visited.has(error)) return false;
  visited.add(error);
  return error.name === 'TimeoutError' || TRANSIENT_NETWORK_CODES.has(error.code) ||
    transientNetworkError(error.cause, visited) ||
    (Array.isArray(error.errors) && error.errors.some(child => transientNetworkError(child, visited)));
}

function retryDelay(attempt, retryAfter, now) {
  const exponential = 500 * 2 ** (attempt - 1);
  let requested = 0;
  if (retryAfter?.trim()) {
    requested = /^\d+(?:\.\d+)?$/.test(retryAfter.trim())
      ? Number(retryAfter) * 1000
      : Date.parse(retryAfter) - now();
  }
  return Math.min(MAX_RETRY_DELAY_MS, Math.max(exponential, Number.isFinite(requested) ? requested : 0));
}

/** Retry only transient transport failures; integrity checks remain with the caller. */
export async function fetchBytes(url, {
  fetchImpl = fetch,
  sleep = delay => new Promise(resolve => setTimeout(resolve, delay)),
  now = Date.now,
  warn = message => console.warn(message)
} = {}) {
  for (let attempt = 1; attempt <= FETCH_ATTEMPTS; attempt++) {
    let failure;
    let retryAfter;
    const signal = AbortSignal.timeout(FETCH_TIMEOUT_MS);
    try {
      const response = await fetchImpl(url, { cache: 'no-store', signal });
      if (response.ok) return Buffer.from(await response.arrayBuffer());
      failure = new Error(`Could not read cached exports (${response.status}): ${url}`);
      retryAfter = response.headers.get('retry-after');
      // Release the failed response before opening another connection.
      await response.body?.cancel().catch(() => {});
      if (response.status !== 408 && response.status !== 429 && !(response.status >= 500 && response.status <= 599)) {
        throw failure;
      }
    } catch (error) {
      if (error === failure || (!transientNetworkError(error) && !(signal.aborted && signal.reason?.name === 'TimeoutError'))) throw error;
      failure = error;
    }
    if (attempt === FETCH_ATTEMPTS) {
      throw new Error(`Cached export download failed after ${FETCH_ATTEMPTS} attempts: ${failure.message}`, { cause: failure });
    }
    const delay = retryDelay(attempt, retryAfter, now);
    warn(`Retrying cached export in ${delay} ms (attempt ${attempt + 1}/${FETCH_ATTEMPTS}): ${url}`);
    await sleep(delay);
  }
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
