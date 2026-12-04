import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ROOT, DIST, exists, loadProjects, sourceFingerprint } from './export-contract.mjs';
import { vendorLibraries } from './vendor.mjs';
import { validateStaticAssets } from './validate-static.mjs';
import { hydrateExports } from './reuse-exports.mjs';
import { renderPage } from '../posters/registry.mjs';

const args = process.argv.slice(2);
const preview = args.includes('--preview');
const projectArgs = args.filter(arg => arg.startsWith('--project='));
const reuseUrl = args.find(arg => arg.startsWith('--reuse-url='))?.slice('--reuse-url='.length);
const reuseBaseline = args.find(arg => arg.startsWith('--reuse-baseline='))?.slice('--reuse-baseline='.length);
for (const argument of args) {
  if (argument !== '--preview' && !/^--(?:project|reuse-url|reuse-baseline)=.+/.test(argument)) throw new Error(`Unknown argument: ${argument}`);
}
if (preview && reuseUrl) throw new Error('Use --preview for a local source copy, or --reuse-url for a complete cached build');

await vendorLibraries();
// Preview builds retain completed exports. A production build starts clean so it
// cannot silently publish obsolete files after a page is renamed or removed.
if (!preview && !reuseUrl && !projectArgs.length) await rm(DIST, { recursive: true, force: true });
await mkdir(DIST, { recursive: true });
// Keep generated downloads for targeted/cached builds, but remove stale source.
if (!preview && (reuseUrl || projectArgs.length)) {
  for (const entry of await readdir(DIST, { withFileTypes: true })) {
    if (['exports', 'thumbnails', 'previews'].includes(entry.name)) continue;
    if (entry.name === 'data') {
      for (const item of await readdir(path.join(DIST, 'data'))) if (item !== 'export-manifest.json') await rm(path.join(DIST, 'data', item), { recursive: true, force: true });
    } else await rm(path.join(DIST, entry.name), { recursive: true, force: true });
  }
}

const directories = new Set(['app', 'assets', 'styles', 'src', 'posters', 'data', 'vendor', 'docs']);
const rootExtensions = /\.(?:html|css|m?js|svg|ico|webmanifest)$/i;
const legal = new Set(['LICENSE', 'LICENSE.txt', 'README.md', 'THIRD_PARTY_NOTICES.md']);
// Originals remain in the repository and local previews. These unused source
// copies are omitted only from deployment to keep the gallery within its
// hosting budget; rendered poster assets and print exports are unchanged.
const sourceOnlyAssets = new Set([
  'assets/brand/logo-square.jpeg',
  'assets/brand/mascot-original.jpg',
  'assets/brand/mascot-ribbon.png',
  'assets/brand/mascot-wordmark.png',
  'assets/icons/instagram.svg',
  'assets/icons/shopee.svg',
  'assets/icons/whatsapp.svg',
  'assets/photos/tempe-chips.jpeg',
  'assets/photos/tempe-higienis-assortment.jpeg',
]);
for (const entry of await readdir(ROOT, { withFileTypes: true })) {
  if ((entry.isDirectory() && directories.has(entry.name)) ||
      (entry.isFile() && (rootExtensions.test(entry.name) || legal.has(entry.name)))) {
    await cp(path.join(ROOT, entry.name), path.join(DIST, entry.name), {
      recursive: true,
      filter: source => preview || !sourceOnlyAssets.has(path.relative(ROOT, source).split(path.sep).join('/')),
    });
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
  if (reuseUrl) await hydrateExports({ url: reuseUrl, baseline: reuseBaseline, projects: await loadProjects(), renderPage });
  for (const script of ['export-posters.mjs', 'package-pdf-bundles.mjs', 'validate-exports.mjs']) {
    const extra = script === 'export-posters.mjs' ? [...projectArgs, ...(reuseUrl ? ['--incremental'] : [])] : projectArgs;
    const result = spawnSync(process.execPath, [path.join(ROOT, 'scripts', script), ...extra], { stdio: 'inherit' });
    if (result.status !== 0) process.exit(result.status || 1);
  }
  const manifest = JSON.parse(await readFile(path.join(DIST, 'data/export-manifest.json'), 'utf8'));
  console.log(`${manifest.partial ? 'Validated selected projects (partial site)' : 'Complete, validated site'}: ${DIST}`);
}
