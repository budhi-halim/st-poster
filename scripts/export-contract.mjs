import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { MARGIN_VALUES, getMarginConfig, marginKey } from '../posters/margins.mjs';

export const ROOT = fileURLToPath(new URL('../', import.meta.url));
export const DIST = path.join(ROOT, 'dist');
export const MODES = Object.freeze(MARGIN_VALUES.map(value => marginKey(value)));
export const DIRECT_MODES = Object.freeze(['none', 'print']);
export const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function dimensions(format) {
  for (const key of ['widthMm', 'heightMm', 'dpi']) {
    assert(Number.isFinite(format?.[key]) && format[key] > 0, `Invalid format.${key}`);
  }
  assert(Number.isFinite(format.marginMm) && format.marginMm > 0, 'marginMm must be positive');
  assert(format.marginMm * 2 < Math.min(format.widthMm, format.heightMm), 'Margin consumes the page');
  return {
    width: Math.round(format.widthMm * format.dpi / 25.4),
    height: Math.round(format.heightMm * format.dpi / 25.4),
    cssWidth: format.widthMm * 96 / 25.4,
    cssHeight: format.heightMm * 96 / 25.4,
    pointsWidth: format.widthMm * 72 / 25.4,
    pointsHeight: format.heightMm * 72 / 25.4,
  };
}

export function validateProjects(projects) {
  assert(Array.isArray(projects) && projects.length, 'Registry needs at least one project');
  const ids = new Set();
  for (const project of projects) {
    assert(SLUG.test(project.id), `Unsafe project ID: ${project.id}`);
    assert(!ids.has(project.id), `Duplicate project ID: ${project.id}`);
    ids.add(project.id);
    assert(typeof project.title === 'string' && project.title.trim(), 'Project title is required');
    dimensions(project.format);
    const margins = getMarginConfig(project);
    assert.equal(project.format.marginMm, margins.defaultMm, `${project.id}: format and default margin differ`);
    assert(margins.maxMm * 2 < Math.min(project.format.widthMm, project.format.heightMm), `${project.id}: maximum margin consumes the page`);
    assert(Array.isArray(project.margins?.validationMm ?? margins.values), `${project.id}: validationMm must be an array`);
    assert(margins.validationMm.length && margins.validationMm.every(value => margins.values.includes(value)), `${project.id}: invalid validation margins`);
    assert(new Set(margins.validationMm).size === margins.validationMm.length, `${project.id}: duplicate validation margins`);
    if (project.minTypePt !== undefined) assert(Number.isFinite(project.minTypePt) && project.minTypePt > 0, `${project.id}: invalid minimum type size`);
    if (project.stylesheets !== undefined) assert(Array.isArray(project.stylesheets) && project.stylesheets.every(value => typeof value === 'string' && /^styles\/[a-z0-9-]+\.css$/.test(value)), `${project.id}: invalid print stylesheets`);
    assert(Array.isArray(project.pages) && project.pages.length, `${project.id} needs pages`);
    const pages = new Set();
    for (const page of project.pages) {
      assert(SLUG.test(page.id), `Unsafe page ID: ${page.id}`);
      assert(!pages.has(page.id), `${project.id}: duplicate page ${page.id}`);
      assert(typeof page.name === 'string' && page.name.trim(), `${page.id}: name is required`);
      pages.add(page.id);
    }
  }
  return projects;
}

export function selectProjects(projects, args = []) {
  const selected = new Set();
  for (const argument of args) {
    assert(argument.startsWith('--project='), `Unknown export argument: ${argument}`);
    const id = argument.slice('--project='.length);
    assert(projects.some(project => project.id === id), `Unknown project: ${id}`);
    selected.add(id);
  }
  return selected.size ? projects.filter(project => selected.has(project.id)) : projects;
}

export async function loadProjects() {
  return validateProjects((await import(pathToFileURL(path.join(ROOT, 'posters/registry.mjs')).href)).projects);
}

export function safePath(directory, relative) {
  assert(typeof relative === 'string' && relative && !relative.includes('\\'), 'Expected a site-relative path');
  assert(!path.isAbsolute(relative) && !relative.split('/').includes('..'), `Unsafe output path: ${relative}`);
  const target = path.resolve(directory, relative);
  assert(target.startsWith(path.resolve(directory) + path.sep), 'Path leaves output directory');
  return target;
}

export function hash(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

export async function fileRecord(directory, relative, extra = {}) {
  const bytes = await readFile(safePath(directory, relative));
  return { path: relative, bytes: bytes.length, sha256: hash(bytes), ...extra };
}

export async function sourceFingerprint(directory = DIST) {
  const digest = createHash('sha256');
  async function visit(relative = '') {
    const entries = await readdir(path.join(directory, relative), { withFileTypes: true });
    for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name, 'en'))) {
      const name = path.posix.join(relative, entry.name);
      if (['exports', 'thumbnails', 'previews'].includes(name) || name === 'data/export-manifest.json') continue;
      if (entry.isSymbolicLink()) throw new Error(`Symlinks are not allowed in the site output: ${name}`);
      if (entry.isDirectory()) await visit(name);
      else if (entry.isFile()) digest.update(name + '\0').update(await readFile(path.join(directory, name)));
    }
  }
  await visit();
  return digest.digest('hex');
}

export async function exists(target) {
  try { await stat(target); return true; } catch (error) {
    if (error.code === 'ENOENT') return false;
    throw error;
  }
}
