import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { getMarginConfig } from '../posters/margins.mjs';

export async function projectInputFingerprint(project, directory, renderPage) {
  const hash = createHash('sha256');
  const config = getMarginConfig(project);
  hash.update(JSON.stringify({ id: project.id, title: project.title, format: project.format,
    margins: config, minTypePt: project.minTypePt ?? 9.5,
    prebuiltPngPages: project.prebuiltPngPages ?? ['maskot', 'maskot-mayo'],
    pages: project.pages.map(({id, name}) => ({id, name})) }));
  const files = new Set();
  async function include(reference, parent = path.join(directory, 'poster.html')) {
    if (!reference || /^(?:https?:|data:|#|mailto:|tel:)/.test(reference)) return;
    const url = new URL(reference, pathToFileURL(parent));
    assert.equal(url.protocol, 'file:', `Unsupported print resource: ${reference}`);
    const file = fileURLToPath(url);
    const relative = path.relative(directory, file).split(path.sep).join('/');
    assert(!relative.startsWith('../') && !path.isAbsolute(relative), `Print resource leaves source: ${reference}`);
    if (files.has(relative)) return;
    files.add(relative);
    const bytes = await readFile(file);
    hash.update(relative + '\0').update(bytes);
    if (file.endsWith('.css') || file.endsWith('.svg')) {
      const text = bytes.toString('utf8');
      const references = [...text.matchAll(/url\(\s*["']?([^"')\s]+)["']?\s*\)|(?:href|src)=["']([^"']+)["']|@import\s+["']([^"']+)["']/g)];
      for (const match of references) await include(match[1] || match[2] || match[3], file);
    }
  }
  await include('styles/posters.css');
  let styles = project.stylesheets;
  if (!styles) {
    // Pinned legacy builds declared their print styles in poster.html.
    const html = await readFile(path.join(directory, 'poster.html'), 'utf8');
    styles = [...html.matchAll(/<link\b[^>]*rel="stylesheet"[^>]*href="([^"]+)"/g)]
      .map(match => match[1]).filter(value => value !== 'styles/posters.css');
  }
  hash.update(JSON.stringify(styles));
  for (const stylesheet of styles) await include(stylesheet);
  for (const page of project.pages) {
    const markup = renderPage(project.id, page.id);
    hash.update(page.id + '\0').update(markup);
    for (const match of markup.matchAll(/\b(?:src|href)=["']([^"']+)["']/g)) await include(match[1]);
  }
  return hash.digest('hex');
}

export async function projectRenderFingerprint(inputSha256, directory) {
  const hash = createHash('sha256').update(inputSha256);
  for (const relative of ['poster.html', 'posters/print.mjs', 'posters/margins.mjs',
    'scripts/export-posters.mjs', 'scripts/export-contract.mjs', 'scripts/project-fingerprint.mjs']) {
    hash.update(relative + '\0').update(await readFile(path.join(directory, relative)));
  }
  return hash.digest('hex');
}
