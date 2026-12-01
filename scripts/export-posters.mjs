import assert from 'node:assert/strict';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import { chromium } from 'playwright';
import sharp from 'sharp';
import { PDFDocument } from 'pdf-lib';
import { DIST, ROOT, DIRECT_MODES, dimensions, exists, fileRecord, loadProjects, selectProjects, sourceFingerprint } from './export-contract.mjs';
import { getMarginConfig, bundlePageIndex, hasPrebuiltPng, marginKey, normalizeMargin } from '../posters/margins.mjs';
import { projectInputFingerprint, projectRenderFingerprint } from './project-fingerprint.mjs';
import { renderPage } from '../posters/registry.mjs';

const projects = await loadProjects();
const args = process.argv.slice(2);
const incremental = args.includes('--incremental');
let selectedProjects = selectProjects(projects, args.filter(arg => arg !== '--incremental'));
assert(await exists(path.join(DIST, 'poster.html')), 'Run npm run build:preview before exporting');
const manifestPath = path.join(DIST, 'data/export-manifest.json');
let previousManifest;
if ((incremental || selectedProjects.length < projects.length) && await exists(manifestPath)) {
  previousManifest = JSON.parse(await readFile(manifestPath, 'utf8'));
}
const fingerprints = new Map();
for (const project of projects) {
  const inputSha256 = await projectInputFingerprint(project, ROOT, renderPage);
  fingerprints.set(project.id, { inputSha256, renderSha256: await projectRenderFingerprint(inputSha256, ROOT) });
}
if (incremental) selectedProjects = selectedProjects.filter(project => previousManifest?.projects?.[project.id]?.renderSha256 !== fingerprints.get(project.id).renderSha256);
// A failed run must never leave a manifest advertising an incomplete export set.
await rm(manifestPath, { force: true });
const manifest = {
  version: 3,
  generatedAt: new Date().toISOString(),
  sourceSha256: await sourceFingerprint(),
  projects: {},
};
for (const project of projects.filter(project => !selectedProjects.includes(project))) {
  const previous = previousManifest?.projects?.[project.id];
  if (!previous) continue; // Project-targeted local QA may intentionally be partial.
  assert.equal(previous.renderSha256, fingerprints.get(project.id).renderSha256, `${project.id}: print inputs changed; include this project in the rebuild`);
  manifest.projects[project.id] = previous;
  console.log(`Retained verified exports for ${project.id}; print inputs are unchanged.`);
}

let executablePath = process.env.POSTER_CHROMIUM_EXECUTABLE;
if (!executablePath) {
  for (const candidate of [chromium.executablePath(), '/usr/bin/chromium', '/usr/bin/chromium-browser']) {
    if (!await exists(candidate)) continue;
    const probe = spawnSync(candidate, ['--version'], { timeout: 5000, encoding: 'utf8' });
    if (probe.status === 0) { executablePath = candidate; break; }
  }
}
if (selectedProjects.length && !executablePath) throw new Error('Chromium is missing. Run: npx playwright install chromium');
const browser = selectedProjects.length ? await chromium.launch({
  executablePath, headless: true,
  args: ['--allow-file-access-from-files', '--force-color-profile=srgb', '--no-sandbox'],
}) : null;
manifest.generator = browser ? { engine: 'Chromium', version: browser.version(), rasterDpi: 300 } : previousManifest?.generator;

function checkClose(actual, expected, label, tolerance = 0.15) {
  assert(Math.abs(actual - expected) <= tolerance, `${label}: expected ${expected.toFixed(3)}, got ${actual.toFixed(3)}`);
}

async function inspect(page, baseMinimumPt = 9.5) {
  return page.evaluate(baseMinimumPt => {
    const sheet = document.querySelector('.sheet');
    const artwork = document.querySelector('.artwork');
    if (!sheet || !artwork) throw new Error('Poster requires .sheet and .artwork');
    const sr = sheet.getBoundingClientRect();
    const ar = artwork.getBoundingClientRect();
    const visible = element => {
      const style = getComputedStyle(element);
      return style.display !== 'none' && style.visibility !== 'hidden' && element.getClientRects().length;
    };
    const ignored = element => element.closest('[aria-hidden="true"], [data-export-ignore], script, style');
    const overflow = [];
    const collisions = [];
    const smallType = [];
    const typeFloors = [
      ['.menu-item h3', 14],
      ['.menu-item p, .bundle-item p', 11],
      ['.bundle-item h3', 11.5],
      ['.contacts, .price small', 10.5],
      ['.eyebrow, .price-note, .contact-qr span', 10],
      ['.slogan', 11],
    ];
    const walker = document.createTreeWalker(artwork, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      if (!node.textContent.trim() || !visible(node.parentElement) || ignored(node.parentElement)) continue;
      const style = getComputedStyle(node.parentElement);
      let minimumPt = baseMinimumPt;
      for (const [selector, floor] of typeFloors) {
        if (node.parentElement.closest(selector)) minimumPt = Math.max(minimumPt, floor);
      }
      if (node.parentElement.closest('.menu-item h3') && style.fontFamily.includes('Cormorant Garamond')) minimumPt = Math.max(minimumPt, 17);
      // CSS uses 96 px per inch; print points use 72. Check authored physical
      // sizes rather than the gallery preview, browser zoom, or PNG resolution.
      const actualPt = parseFloat(style.fontSize) * 72 / 96;
      if (actualPt < minimumPt - 0.05) {
        smallType.push(`${node.textContent.trim().slice(0, 65)}: ${actualPt.toFixed(2)} pt (minimum ${minimumPt} pt)`);
      }
      const range = document.createRange(); range.selectNodeContents(node);
      for (const rect of range.getClientRects()) {
        if (rect.width && rect.height && (rect.left < ar.left - 0.8 || rect.top < ar.top - 0.8 || rect.right > ar.right + 0.8 || rect.bottom > ar.bottom + 0.8)) {
          overflow.push(node.textContent.trim().slice(0, 100)); break;
        }
      }
    }
    for (const row of artwork.querySelectorAll('.menu-item, .bundle-item')) {
      if (!visible(row)) continue;
      const copy = row.querySelector('.item-copy');
      const price = row.querySelector('.price');
      if (!copy || !price) continue;
      const pr = price.getBoundingClientRect();
      const rr = row.getBoundingClientRect();
      const cr = copy.getBoundingClientRect();
      if (cr.top < rr.top - 0.8 || cr.bottom > rr.bottom + 0.8) {
        collisions.push(`${copy.textContent.trim().slice(0, 65)} leaves its menu row`);
      }
      const words = document.createTreeWalker(copy, NodeFilter.SHOW_TEXT);
      let word;
      while ((word = words.nextNode())) {
        if (!word.textContent.trim() || !visible(word.parentElement)) continue;
        const range = document.createRange(); range.selectNodeContents(word);
        for (const r of range.getClientRects()) {
          if (r.width && r.height && r.right > pr.left + 0.8 && r.left < pr.right - 0.8 && r.top < pr.bottom - 0.8 && r.bottom > pr.top + 0.8) {
            collisions.push(`${word.textContent.trim().slice(0, 65)} touches its price`); break;
          }
          // Font em boxes can extend a little above a valid tight line-height.
          // Use the copy block vertically and line advances horizontally.
          if (r.width && r.height && (r.left < rr.left - 0.8 || r.right > rr.right + 0.8)) {
            collisions.push(`${word.textContent.trim().slice(0, 65)} leaves its menu row`); break;
          }
        }
      }
    }
    const signature = [...sheet.querySelectorAll('*')].filter(visible).map(element => {
      const r = element.getBoundingClientRect(); const s = getComputedStyle(element);
      return [element.tagName, element.className?.baseVal ?? element.className,
        ...[r.x - sr.x, r.y - sr.y, r.width, r.height].map(n => Math.round(n * 100) / 100),
        s.fontFamily, s.fontSize, s.fontWeight, s.lineHeight, s.letterSpacing,
        s.color, s.backgroundColor, s.backgroundImage, s.borderRadius,
        s.display, s.gridTemplateColumns, s.transform, s.opacity];
    });
    return {
      sheet: { x: sr.x, y: sr.y, width: sr.width, height: sr.height, transform: getComputedStyle(sheet).transform },
      artwork: { width: ar.width, height: ar.height, transform: getComputedStyle(artwork).transform },
      insets: { left: ar.left - sr.left, right: sr.right - ar.right, top: ar.top - sr.top, bottom: sr.bottom - ar.bottom },
      overflow, collisions, smallType,
      brokenImages: [...sheet.querySelectorAll('img')].filter(i => !i.complete || i.naturalWidth === 0).map(i => i.getAttribute('src')),
      failedFonts: [...document.fonts].filter(f => f.status === 'error').map(f => f.family),
      signature,
    };
  }, baseMinimumPt);
}

async function ready(page, url, label) {
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__POSTER_READY__ === true || window.__POSTER_ERROR__, null, { timeout: 45000 });
  const renderError = await page.evaluate(() => window.__POSTER_ERROR__ || null);
  assert(!renderError, `${label}: ${renderError}`);
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].map(image => image.decode()));
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
}

function normalizePdfPage(pdfPage, size, label) {
  const original = pdfPage.getSize();
  checkClose(original.width, size.pointsWidth, `${label} PDF width`, 1);
  checkClose(original.height, size.pointsHeight, `${label} PDF height`, 1);
  pdfPage.translateContent(0, size.pointsHeight - original.height);
  pdfPage.setMediaBox(0, 0, size.pointsWidth, size.pointsHeight);
  pdfPage.setCropBox(0, 0, size.pointsWidth, size.pointsHeight);
}

try {
  for (const project of selectedProjects) {
    const size = dimensions(project.format);
    const config = getMarginConfig(project);
    for (const directory of ['exports', 'thumbnails', 'previews']) {
      await rm(path.join(DIST, directory, project.id), { recursive: true, force: true });
    }
    const modes = config.values.map(value => marginKey(value, project));
    const { inputSha256, renderSha256 } = fingerprints.get(project.id);
    const result = { title: project.title, format: project.format, pageOrder: project.pages.map(p => p.id),
      inputSha256, renderSha256,
      marginValues: config.values, bundleMarginValues: config.bundleValues,
      validatedMargins: config.validationMm, marginBundles: {}, modes: {} };
    manifest.projects[project.id] = result;
    for (const mode of modes) {
      result.modes[mode] = { marginMm: normalizeMargin(mode, undefined, project), pages: {} };
      for (const directory of ['thumbnails', 'previews', ...(DIRECT_MODES.includes(mode) ? ['exports'] : [])]) {
        await mkdir(path.join(DIST, directory, project.id, mode), { recursive: true });
      }
    }
    await mkdir(path.join(DIST, 'exports', project.id, 'margins'), { recursive: true });
    const context = await browser.newContext({
      viewport: { width: 1280, height: Math.max(1200, Math.ceil(size.cssHeight) + 32) },
      deviceScaleFactor: Math.max(project.format.dpi / 96, 1400 / size.cssWidth),
      colorScheme: 'light', reducedMotion: 'reduce', locale: 'id-ID', timezoneId: 'Asia/Jakarta',
      serviceWorkers: 'block',
    });
    await context.route(/^https?:\/\//, route => route.abort('blockedbyclient'));
    const page = await context.newPage();
    await page.emulateMedia({ media: 'print' });
    let pageErrors = [];
    page.on('pageerror', error => pageErrors.push(error.message));
    page.on('requestfailed', request => pageErrors.push(`${request.url()}: ${request.failure()?.errorText}`));
    for (const design of project.pages) {
      // One Chromium print shares fonts and source artwork across the project's
      // custom margins instead of duplicating image-heavy standalone PDFs.
      const url = pathToFileURL(path.join(DIST, 'poster.html'));
      url.search = new URLSearchParams({ project: project.id, page: design.id, margin: 'custom' }).toString();
      pageErrors = [];
      await ready(page, url.href, `${project.id}/${design.id}/margins`);
      assert.equal(pageErrors.length, 0, pageErrors.join('; '));
      const rawPdf = await page.pdf({
        width: `${project.format.widthMm}mm`, height: `${project.format.heightMm}mm`,
        preferCSSPageSize: true, printBackground: true, tagged: true, scale: 1,
        displayHeaderFooter: false, margin: { top: 0, right: 0, bottom: 0, left: 0 },
      });
      const bundle = await PDFDocument.load(rawPdf);
      assert.equal(bundle.getPageCount(), config.bundleValues.length, `${design.id}: wrong margin bundle page count`);
      bundle.getPages().forEach((pdfPage, index) => normalizePdfPage(pdfPage, size, `${design.id}/${config.bundleValues[index]}mm`));
      bundle.setTitle(`${project.title} - ${design.name} - Custom print margins`);
      bundle.setAuthor('Sweet Times');
      bundle.setSubject(`Margins per side, in page order: ${config.bundleValues.join(', ')} mm.`);
      bundle.setProducer('Sweet Times Poster - HTML/CSS print pipeline');
      const bundlePath = `exports/${project.id}/margins/${design.id}.pdf`;
      await writeFile(path.join(DIST, bundlePath), await bundle.save());
      result.marginBundles[design.id] = await fileRecord(DIST, bundlePath, { pageCount: config.bundleValues.length, marginValues: config.bundleValues });
      console.log(`Bundled ${project.id}/${design.id}: ${(result.marginBundles[design.id].bytes / 1000000).toFixed(1)} MB, ${config.bundleValues.length} vector pages`);

      for (const marginMm of config.values) {
        const mode = marginKey(marginMm, project);
        const label = `${project.id}/${mode}/${design.id}`;
        const modeResult = result.modes[mode];
        url.search = new URLSearchParams({ project: project.id, page: design.id, margin: mode }).toString();
        pageErrors = [];
        await ready(page, url.href, label);
        assert.equal(pageErrors.length, 0, `${label}: browser errors: ${pageErrors.join('; ')}`);
        const shouldValidate = config.validationMm.includes(marginMm);
        if (shouldValidate) {
        const wide = await inspect(page, project.minTypePt ?? 9.5);
        checkClose(wide.sheet.width, size.cssWidth, `${label} sheet width`);
        checkClose(wide.sheet.height, size.cssHeight, `${label} sheet height`);
        assert.equal(wide.sheet.transform, 'none', `${label}: .sheet must not be scaled`);
        assert.equal(wide.artwork.transform, 'none', `${label}: margins must reflow the design, not scale it`);
        const inset = marginMm * 96 / 25.4;
        for (const [side, value] of Object.entries(wide.insets)) checkClose(value, inset, `${label} ${side} margin`);
        assert.equal(wide.brokenImages.length, 0, `${label}: missing images: ${wide.brokenImages.join(', ')}`);
        assert.equal(wide.failedFonts.length, 0, `${label}: failed fonts: ${wide.failedFonts.join(', ')}`);
        assert.equal(wide.overflow.length, 0, `${label}: text outside artwork: ${wide.overflow.join(' | ')}`);
        assert.equal(wide.collisions.length, 0, `${label}: menu collisions: ${wide.collisions.join(' | ')}`);
        assert.equal(wide.smallType.length, 0, `${label}: print text is too small: ${wide.smallType.join(' | ')}`);

        await page.setViewportSize({ width: 390, height: 844 });
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
        const narrow = await inspect(page, project.minTypePt ?? 9.5);
        assert.deepEqual(narrow.signature, wide.signature, `${label}: layout changes with viewport width`);
        checkClose(narrow.sheet.width, wide.sheet.width, `${label} phone sheet width`, 0.02);
        checkClose(narrow.sheet.height, wide.sheet.height, `${label} phone sheet height`, 0.02);
        await page.setViewportSize({ width: 1280, height: Math.max(1200, Math.ceil(size.cssHeight) + 32) });
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));

        }
        const screenshot = await page.locator('.sheet').screenshot({ type: 'png', animations: 'disabled', scale: 'device' });
        const previewPath = `previews/${project.id}/${mode}/${design.id}.webp`;
        const thumbnailPath = `thumbnails/${project.id}/${mode}/${design.id}.webp`;
        await writeFile(path.join(DIST, previewPath), await sharp(screenshot).resize({ width: 1400 }).webp({ quality: 90 }).toBuffer());
        await writeFile(path.join(DIST, thumbnailPath), await sharp(screenshot).resize({ width: 600 }).webp({ quality: 88 }).toBuffer());
        const previewInfo = await sharp(path.join(DIST, previewPath)).metadata();
        const thumbInfo = await sharp(path.join(DIST, thumbnailPath)).metadata();
        const records = {
          name: design.name,
          pdf: { bundlePath, pageIndex: bundlePageIndex(marginMm, project), pageCount: 1, widthMm: project.format.widthMm, heightMm: project.format.heightMm },
          png: { derivedFrom: 'pdf', width: size.width, height: size.height, dpi: project.format.dpi },
          preview: await fileRecord(DIST, previewPath, { width: previewInfo.width, height: previewInfo.height }),
          thumbnail: await fileRecord(DIST, thumbnailPath, { width: thumbInfo.width, height: thumbInfo.height }),
        };
        if (DIRECT_MODES.includes(mode)) {
          const base = `exports/${project.id}/${mode}`;
          const pdfPath = `${base}/${design.id}.pdf`;
          const pngPath = `${base}/${design.id}.png`;
          const rawSingle = await page.pdf({ preferCSSPageSize: true, printBackground: true, tagged: true, scale: 1, margin: { top: 0, right: 0, bottom: 0, left: 0 } });
          const pdf = await PDFDocument.load(rawSingle);
          assert.equal(pdf.getPageCount(), 1, `${label}: direct PDF must have one page`);
          normalizePdfPage(pdf.getPage(0), size, label);
          pdf.setTitle(`${project.title} - ${design.name}`);
          pdf.setAuthor('Sweet Times');
          pdf.setSubject(`${project.format.widthMm} x ${project.format.heightMm} mm; ${marginMm} mm per side`);
          pdf.setProducer('Sweet Times Poster - HTML/CSS print pipeline');
          await writeFile(path.join(DIST, pdfPath), await pdf.save());
          records.pdf = await fileRecord(DIST, pdfPath, { pageCount: 1, widthMm: project.format.widthMm, heightMm: project.format.heightMm });
          if (hasPrebuiltPng(design.id, project)) {
            const raster = await sharp(screenshot)
              .resize(size.width, size.height, { fit: 'fill', kernel: 'lanczos3' })
              .withMetadata({ density: project.format.dpi })
              .png({ compressionLevel: 9, palette: false }).toBuffer();
            await writeFile(path.join(DIST, pngPath), raster);
            records.png = await fileRecord(DIST, pngPath, { width: size.width, height: size.height, dpi: project.format.dpi });
          }
        }
        modeResult.pages[design.id] = records;
        console.log(`${shouldValidate ? 'Verified' : 'Exported (layout checks skipped)'} ${label}: ${marginMm} mm per side, 1400px preview, vector PDF${DIRECT_MODES.includes(mode) && hasPrebuiltPng(design.id, project) ? ' + 300-DPI PNG' : ' + on-demand PNG'}`);
      }
    }
    // Common all-page downloads are also printed in one pass, allowing
    // Chromium to share the source imagery across the thirteen designs.
    for (const mode of DIRECT_MODES) {
      const url = pathToFileURL(path.join(DIST, 'poster.html'));
      url.search = new URLSearchParams({ project: project.id, page: 'all', margin: mode }).toString();
      await ready(page, url.href, `${project.id}/${mode}/all`);
      const raw = await page.pdf({ preferCSSPageSize: true, printBackground: true, tagged: true, scale: 1, margin: { top: 0, right: 0, bottom: 0, left: 0 } });
      const pdf = await PDFDocument.load(raw);
      assert.equal(pdf.getPageCount(), project.pages.length, `${project.id}/${mode}: wrong all-page count`);
      pdf.getPages().forEach((pdfPage, index) => normalizePdfPage(pdfPage, size, `${project.id}/${mode}/all/${index}`));
      pdf.setTitle(`${project.title} - ${normalizeMargin(mode, undefined, project)} mm margins per side`);
      pdf.setAuthor('Sweet Times');
      const combinedPath = `exports/${project.id}/${mode}/all.pdf`;
      await writeFile(path.join(DIST, combinedPath), await pdf.save());
      result.modes[mode].combinedPdf = await fileRecord(DIST, combinedPath, { pageCount: project.pages.length });
      console.log(`Combined ${project.id}/${mode}: ${(result.modes[mode].combinedPdf.bytes / 1000000).toFixed(1)} MB`);
    }
    await context.close();
  }
  assert.equal(await sourceFingerprint(), manifest.sourceSha256, 'Site inputs changed during export. Rebuild after edits finish.');
  // Registry order governs the manifest, including projects retained from cache.
  manifest.projects = Object.fromEntries(projects.filter(project => manifest.projects[project.id]).map(project => [project.id, manifest.projects[project.id]]));
  manifest.partial = Object.keys(manifest.projects).length !== projects.length;
  await mkdir(path.dirname(manifestPath), { recursive: true });
  await writeFile(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
  console.log(`Saved export manifest for ${Object.keys(manifest.projects).length} project(s)${manifest.partial ? ' (partial local build)' : ''}.`);
} finally {
  await browser?.close();
}
