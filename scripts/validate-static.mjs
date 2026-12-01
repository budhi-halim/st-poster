import assert from 'node:assert/strict';
import { readFile, readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { DIST, exists } from './export-contract.mjs';

export async function validateStaticAssets({ allowMissingExports = false } = {}) {
  let checked = 0;
  async function checkReference(source, reference) {
    if (!reference || reference.startsWith('#') || /^(?:https?:|mailto:|tel:|data:|blob:)/.test(reference)) return;
    assert(!reference.startsWith('/'), `${source}: root-relative URL breaks GitHub project hosting: ${reference}`);
    const url = new URL(reference, pathToFileURL(source));
    assert.equal(url.protocol, 'file:', `${source}: unexpected local asset scheme`);
    let target = fileURLToPath(url);
    assert(target.startsWith(DIST + path.sep) || target === DIST, `${source}: asset leaves site output: ${reference}`);
    const relative = path.relative(DIST, target).split(path.sep).join('/');
    if (allowMissingExports && /^(?:exports|thumbnails|previews)\//.test(relative)) return;
    assert(await exists(target), `Missing asset referenced by ${path.relative(DIST, source)}: ${reference}`);
    if ((await stat(target)).isDirectory()) target = path.join(target, 'index.html');
    assert(await exists(target), `Missing linked index: ${reference}`);
    checked++;
  }
  async function visit(directory) {
    for (const item of await readdir(directory, { withFileTypes: true })) {
      const source = path.join(directory, item.name);
      if (item.isDirectory()) {
        if (!['vendor', 'exports', 'thumbnails', 'previews'].includes(item.name)) await visit(source);
        continue;
      }
      if (!/\.(?:html|css|mjs)$/.test(item.name)) continue;
      const text = await readFile(source, 'utf8');
      let references;
      if (item.name.endsWith('.html')) {
        references = [...text.matchAll(/\b(?:src|href|poster)\s*=\s*["']([^"']+)["']/g)].map(match => match[1]);
      } else if (item.name.endsWith('.css')) {
        references = [...text.matchAll(/url\(\s*["']?([^"')\s]+)["']?\s*\)/g)].map(match => match[1]);
      } else {
        // `from` requires whitespace in an import declaration. Without it,
        // poster copy such as 'are crafted from' is mistaken for a module URL.
        references = [...text.matchAll(/(?:\bfrom\s+|\bimport\s*\(\s*|\bimport\s+)["']([^"'\r\n]+)["']/g)].map(match => match[1]);
      }
      for (const reference of references) await checkReference(source, reference);
    }
  }
  await visit(DIST);
  return checked;
}
