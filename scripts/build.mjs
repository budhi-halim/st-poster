import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ROOT, DIST, exists, sourceFingerprint } from './export-contract.mjs';
import { vendorLibraries } from './vendor.mjs';
import { validateStaticAssets } from './validate-static.mjs';

const preview = process.argv.includes('--preview');
const allowedArguments = new Set(['--preview']);
for (const argument of process.argv.slice(2)) {
  if (!allowedArguments.has(argument)) throw new Error(`Unknown argument: ${argument}`);
}

await vendorLibraries();
// Preview builds retain completed exports. A production build starts clean so it
// cannot silently publish obsolete files after a page is renamed or removed.
if (!preview) await rm(DIST, { recursive: true, force: true });
await mkdir(DIST, { recursive: true });

const directories = new Set(['app', 'assets', 'styles', 'src', 'posters', 'data', 'vendor', 'docs']);
const rootExtensions = /\.(?:html|css|m?js|svg|ico|webmanifest)$/i;
const legal = new Set(['LICENSE', 'LICENSE.txt', 'README.md', 'THIRD_PARTY_NOTICES.md']);
for (const entry of await readdir(ROOT, { withFileTypes: true })) {
  if ((entry.isDirectory() && directories.has(entry.name)) ||
      (entry.isFile() && (rootExtensions.test(entry.name) || legal.has(entry.name)))) {
    await cp(path.join(ROOT, entry.name), path.join(DIST, entry.name), { recursive: true });
  }
}
await mkdir(path.join(DIST, 'data'), { recursive: true });
await writeFile(path.join(DIST, '.nojekyll'), '');
// Cache-bust the complete local module graph, not just the entry script. A
// returning visitor must never combine old viewer code with new export paths.
const revision = (await sourceFingerprint()).slice(0, 16);
async function stampReferences(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (['vendor', 'assets', 'exports', 'thumbnails', 'previews', 'docs'].includes(entry.name)) continue;
    const target = path.join(directory, entry.name);
    if (entry.isDirectory()) { await stampReferences(target); continue; }
    if (!/\.(?:mjs|html)$/.test(entry.name)) continue;
    const original = await readFile(target, 'utf8');
    const versioned = original.replace(/(['"])((?:\.{0,2}\/)?(?:[\w.-]+\/)*[\w.-]+\.(?:mjs|css|js))\1/g,
      (match, quote, relative) => `${quote}${relative}?v=${revision}${quote}`);
    await writeFile(target, versioned);
  }
}
await stampReferences(DIST);
for (const required of ['index.html', 'poster.html', 'posters/registry.mjs']) {
  if (!await exists(path.join(DIST, required))) throw new Error(`Required site source is missing: ${required}`);
}
await validateStaticAssets({ allowMissingExports: true });

if (preview) {
  console.log(`Static preview copied to ${DIST}. Existing exports were retained.`);
} else {
  for (const script of ['export-posters.mjs', 'validate-exports.mjs']) {
    const result = spawnSync(process.execPath, [path.join(ROOT, 'scripts', script)], { stdio: 'inherit' });
    if (result.status !== 0) process.exit(result.status || 1);
  }
  console.log(`Complete, validated site: ${DIST}`);
}
