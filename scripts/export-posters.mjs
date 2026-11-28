import assert from 'node:assert/strict';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import { chromium } from 'playwright';
import sharp from 'sharp';
import { PDFDocument } from 'pdf-lib';
import { DIST, ROOT, MODES, dimensions, exists, fileRecord, loadProjects, sourceFingerprint } from './export-contract.mjs';

const projects = await loadProjects();
assert(await exists(path.join(DIST, 'poster.html')), 'Run npm run build:preview before exporting');
const manifestPath = path.join(DIST, 'data/export-manifest.json');
// A failed run must never leave a manifest advertising an incomplete export set.
await rm(manifestPath, { force: true });
const manifest = {
  version: 1,
  generatedAt: new Date().toISOString(),
  sourceSha256: await sourceFingerprint(),
  projects: {},
};

let executablePath = process.env.POSTER_CHROMIUM_EXECUTABLE;
if (!executablePath) {
  for (const candidate of [chromium.executablePath(), '/usr/bin/chromium', '/usr/bin/chromium-browser']) {
    if (!await exists(candidate)) continue;
    const probe = spawnSync(candidate, ['--version'], { timeout: 5000, encoding: 'utf8' });
    if (probe.status === 0) { executablePath = candidate; break; }
  }
}
if (!executablePath) throw new Error('Chromium is missing. Run: npx playwright install chromium');
const browser = await chromium.launch({
  executablePath, headless: true,
  args: ['--allow-file-access-from-files', '--force-color-profile=srgb', '--no-sandbox'],
});
manifest.generator = { engine: 'Chromium', version: browser.version(), rasterDpi: 300 };

function checkClose(actual, expected, label, tolerance = 0.15) {
  assert(Math.abs(actual - expected) <= tolerance, `${label}: expected ${expected.toFixed(3)}, got ${actual.toFixed(3)}`);
}

async function inspect(page) {
  return page.evaluate(() => {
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
      let minimumPt = 9.5;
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
  });
}

try {
  for (const project of projects) {
    const size = dimensions(project.format);
    const result = { title: project.title, format: project.format, pageOrder: project.pages.map(p => p.id), modes: {} };
    manifest.projects[project.id] = result;
    const context = await browser.newContext({
      viewport: { width: 1280, height: Math.max(1200, Math.ceil(size.cssHeight) + 32) },
      deviceScaleFactor: project.format.dpi / 96,
      colorScheme: 'light', reducedMotion: 'reduce', locale: 'id-ID', timezoneId: 'Asia/Jakarta',
      serviceWorkers: 'block',
    });
    // Published poster inputs must be self-contained. External fonts or images
    // cannot make a later build silently differ or fail for an offline visitor.
    await context.route(/^https?:\/\//, route => route.abort('blockedbyclient'));
    const page = await context.newPage();
    await page.emulateMedia({ media: 'print' });
    let pageErrors = [];
    page.on('pageerror', error => pageErrors.push(error.message));
    page.on('requestfailed', request => pageErrors.push(`${request.url()}: ${request.failure()?.errorText}`));
    for (const mode of MODES) {
      const base = `exports/${project.id}/${mode}`;
      const thumbBase = `thumbnails/${project.id}/${mode}`;
      await mkdir(path.join(DIST, base), { recursive: true });
      await mkdir(path.join(DIST, thumbBase), { recursive: true });
      const modeResult = { marginMm: mode === 'print' ? project.format.marginMm : 0, pages: {} };
      result.modes[mode] = modeResult;
      const combined = await PDFDocument.create();
      combined.setTitle(`${project.title} - ${mode === 'print' ? 'With margins' : 'Without margins'}`);
      combined.setAuthor('Sweet Times');
      for (const design of project.pages) {
        pageErrors = [];
        const label = `${project.id}/${mode}/${design.id}`;
        const url = pathToFileURL(path.join(DIST, 'poster.html'));
        url.search = new URLSearchParams({ project: project.id, page: design.id, margin: mode }).toString();
        await page.goto(url.href, { waitUntil: 'load' });
        await page.waitForFunction(() => window.__POSTER_READY__ === true || window.__POSTER_ERROR__, null, { timeout: 45000 });
        const renderError = await page.evaluate(() => window.__POSTER_ERROR__ || null);
        assert(!renderError, `${label}: ${renderError}`);
        await page.evaluate(async () => {
          await document.fonts.ready;
          await Promise.all([...document.images].map(image => image.decode()));
          await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        });
        assert.equal(pageErrors.length, 0, `${label}: browser errors: ${pageErrors.join('; ')}`);
        const wide = await inspect(page);
        checkClose(wide.sheet.width, size.cssWidth, `${label} sheet width`);
        checkClose(wide.sheet.height, size.cssHeight, `${label} sheet height`);
        assert.equal(wide.sheet.transform, 'none', `${label}: .sheet must not be scaled`);
        assert.equal(wide.artwork.transform, 'none', `${label}: margins must reflow the design, not scale it`);
        const inset = (mode === 'print' ? project.format.marginMm : 0) * 96 / 25.4;
        for (const [side, value] of Object.entries(wide.insets)) checkClose(value, inset, `${label} ${side} margin`);
        assert.equal(wide.brokenImages.length, 0, `${label}: missing images: ${wide.brokenImages.join(', ')}`);
        assert.equal(wide.failedFonts.length, 0, `${label}: failed fonts: ${wide.failedFonts.join(', ')}`);
        assert.equal(wide.overflow.length, 0, `${label}: text outside artwork: ${wide.overflow.join(' | ')}`);
        assert.equal(wide.collisions.length, 0, `${label}: menu collisions: ${wide.collisions.join(' | ')}`);
        assert.equal(wide.smallType.length, 0, `${label}: print text is too small: ${wide.smallType.join(' | ')}`);

        // Only the gallery wrapper may react to the device. The print composition
        // must retain every element's geometry and styling at a phone viewport.
        await page.setViewportSize({ width: 390, height: 844 });
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
        const narrow = await inspect(page);
        assert.deepEqual(narrow.signature, wide.signature, `${label}: layout changes with viewport width`);
        checkClose(narrow.sheet.width, wide.sheet.width, `${label} phone sheet width`, 0.02);
        checkClose(narrow.sheet.height, wide.sheet.height, `${label} phone sheet height`, 0.02);
        await page.setViewportSize({ width: 1280, height: Math.max(1200, Math.ceil(size.cssHeight) + 32) });
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));

        const pdfPath = `${base}/${design.id}.pdf`;
        const pngPath = `${base}/${design.id}.png`;
        const thumbnailPath = `${thumbBase}/${design.id}.webp`;
        const rawPdf = await page.pdf({
          width: `${project.format.widthMm}mm`, height: `${project.format.heightMm}mm`,
          preferCSSPageSize: true, printBackground: true, tagged: true, scale: 1,
          displayHeaderFooter: false, margin: { top: 0, right: 0, bottom: 0, left: 0 },
        });
        const pdf = await PDFDocument.load(rawPdf);
        assert.equal(pdf.getPageCount(), 1, `${label}: export is not exactly one page`);
        const pdfPage = pdf.getPage(0);
        const original = pdfPage.getSize();
        checkClose(original.width, size.pointsWidth, `${label} PDF width`, 1);
        checkClose(original.height, size.pointsHeight, `${label} PDF height`, 1);
        // Chromium quantizes paper edges to device units. Normalize the media box
        // to the exact physical size, without scaling any text or artwork.
        pdfPage.translateContent(0, size.pointsHeight - original.height);
        pdfPage.setMediaBox(0, 0, size.pointsWidth, size.pointsHeight);
        pdfPage.setCropBox(0, 0, size.pointsWidth, size.pointsHeight);
        pdf.setTitle(`${project.title} - ${design.name}`);
        pdf.setAuthor('Sweet Times');
        pdf.setSubject(`${project.format.widthMm} x ${project.format.heightMm} mm; ${modeResult.marginMm} mm margins`);
        pdf.setProducer('Sweet Times Poster - HTML/CSS print pipeline');
        await writeFile(path.join(DIST, pdfPath), await pdf.save());
        const copiedPages = await combined.copyPages(pdf, [0]);
        combined.addPage(copiedPages[0]);

        const screenshot = await page.locator('.sheet').screenshot({ type: 'png', animations: 'disabled', scale: 'device' });
        // The fixed device scale is independent of the viewer's screen/zoom.
        // Normalize fractional CSS-pixel edge rounding to standard print pixels.
        const raster = await sharp(screenshot)
          .resize(size.width, size.height, { fit: 'fill', kernel: 'lanczos3' })
          .withMetadata({ density: project.format.dpi })
          .png({ compressionLevel: 9, palette: false }).toBuffer();
        await writeFile(path.join(DIST, pngPath), raster);
        const thumbnail = await sharp(raster).resize({ width: 600 }).webp({ quality: 88 }).toBuffer();
        await writeFile(path.join(DIST, thumbnailPath), thumbnail);
        const thumbInfo = await sharp(thumbnail).metadata();
        modeResult.pages[design.id] = {
          name: design.name,
          pdf: await fileRecord(DIST, pdfPath, { pageCount: 1, widthMm: project.format.widthMm, heightMm: project.format.heightMm }),
          png: await fileRecord(DIST, pngPath, { width: size.width, height: size.height, dpi: project.format.dpi }),
          thumbnail: await fileRecord(DIST, thumbnailPath, { width: thumbInfo.width, height: thumbInfo.height }),
        };
        console.log(`Rendered ${label}: ${size.width} x ${size.height} PNG + vector PDF`);
      }
      const combinedPath = `${base}/all.pdf`;
      await writeFile(path.join(DIST, combinedPath), await combined.save());
      modeResult.combinedPdf = await fileRecord(DIST, combinedPath, { pageCount: project.pages.length });
    }
    await context.close();
  }
  // Inputs may not change halfway through a render (for example in a live edit).
  assert.equal(await sourceFingerprint(), manifest.sourceSha256, 'Site inputs changed during export. Rebuild after edits finish.');
  await mkdir(path.dirname(manifestPath), { recursive: true });
  await writeFile(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
  console.log(`Saved export manifest for ${projects.length} project(s).`);
} finally {
  await browser.close();
}
