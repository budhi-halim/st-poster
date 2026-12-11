import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Window } from 'happy-dom';
import { projects, getProject, renderPage } from '../posters/registry.mjs';
import { getMarginConfig, hasPrebuiltPng } from '../posters/margins.mjs';
import { dimensions, validateProjects } from '../scripts/export-contract.mjs';
import { assetUrl, orderedSelection, pageFilename } from '../app/download.mjs';

test('front and approved back tags share one project with explicit side labels and stable page IDs', () => {
  const project = getProject('christmas-tag');
  validateProjects(projects);
  assert.equal(projects.filter(candidate => candidate.id.startsWith('christmas-tag')).length, 1);
  assert.equal(project.title, 'Christmas Tag');
  assert.equal(project.pages.length, 27);
  assert.equal(getProject('christmas-tag-front'), project, 'old front links resolve to the merged project');
  assert.deepEqual(project.pages.slice(0, 18).map(page => [page.id, page.name, page.side]), [
    ['gilded-noel', 'Front — Gilded Noel — With Logo', 'front'],
    ['gilded-noel-tempe', 'Front — Gilded Noel — TEMPE Sweet Times', 'front'],
    ['gilded-noel-no-logo', 'Front — Gilded Noel — Without Logo', 'front'],
    ['gilded-noel-new-year', 'Front — Gilded Noel — With Logo — Happy New Year', 'front'],
    ['gilded-noel-tempe-new-year', 'Front — Gilded Noel — TEMPE Sweet Times — Happy New Year', 'front'],
    ['gilded-noel-no-logo-new-year', 'Front — Gilded Noel — Without Logo — Happy New Year', 'front'],
    ['royal-new-year', 'Front — Royal New Year — With Logo', 'front'],
    ['royal-new-year-tempe', 'Front — Royal New Year — TEMPE Sweet Times', 'front'],
    ['royal-new-year-no-logo', 'Front — Royal New Year — Without Logo', 'front'],
    ['festive-red', 'Front — Festive Red', 'front'],
    ['evergreen', 'Front — Evergreen', 'front'],
    ['midnight-gold', 'Front — Midnight Gold', 'front'],
    ['candy-ribbon', 'Front — Candy Ribbon', 'front'],
    ['peach-noel', 'Front — Peach Noel', 'front'],
    ['snowy-village', 'Front — Snowy Village', 'front'],
    ['peach-ribbon', 'Front — Peach Ribbon', 'front'],
    ['peach-celebration', 'Front — Peach Celebration', 'front'],
    ['peach-jubilee', 'Front — Peach Jubilee', 'front']
  ]);
  assert.equal(project.pages.filter(page => page.side === 'back').length, 9);
  assert(project.pages.slice(18).every(page => page.name.startsWith('Back — ')));
  assert.deepEqual(getMarginConfig(project).validationMm, [0,1,3]);
  const size = dimensions(project.format);
  assert.deepEqual([size.width, size.height], [591,827]);
});

test('mixed front and back downloads retain page identity, side labels, and direct back file paths', () => {
  const project = getProject('christmas-tag');
  const selected = orderedSelection(project, new Set(['holly-arch', 'festive-red']));
  assert.deepEqual(selected.map(page => page.id), ['festive-red', 'holly-arch']);
  assert.equal(pageFilename(project, selected[0], 1, 'pdf'), 'Christmas-Tag_10_Front-Festive-Red_1mm-margin.pdf');
  assert.equal(pageFilename(project, selected[1], 1, 'pdf'), 'Christmas-Tag_19_Back-Holly-Arch-Logo-A_1mm-margin.pdf');
  assert.equal(project.pdfPackaging, 'deduplicated');
  for (const page of project.pages) {
    assert.equal(hasPrebuiltPng(page.id, project), page.side === 'back');
    assert.equal(assetUrl(project.id, page.id, 2, 'pdf', project), `exports/christmas-tag/print/${page.id}.pdf`);
    assert.equal(assetUrl(project.id, page.id, 1, 'pdf', project), `exports/christmas-tag/margins/${page.id}.pdf`);
  }
  assert.equal(assetUrl(project.id, 'holly-arch', 0, 'png', project), 'exports/christmas-tag/none/holly-arch.png');
  assert.equal(assetUrl(project.id, 'holly-arch', 2, 'png', project), 'exports/christmas-tag/print/holly-arch.png');
});

test('every front retains exact greeting, fields, and selected branding', () => {
  const project = getProject('christmas-tag');
  const window = new Window();
  const artwork = new Set();
  for (const page of project.pages.filter(page => page.side === 'front')) {
    window.document.body.innerHTML = renderPage(project.id, page.id);
    const document = window.document;
    const royal = page.id.startsWith('royal-new-year');
    const newYearOnly = royal || page.id.endsWith('-new-year');
    const greeting = document.querySelector('[data-copy="greeting"]');
    assert.equal(greeting.textContent.replace(/\s+/g, ' ').trim(), newYearOnly ? 'Happy New Year' : 'Merry Christmas & Happy New Year', page.id);
    if (newYearOnly) {
      assert(document.querySelector(royal ? '.ctf-royal-new-year' : '.ctf-gilded-noel--new-year'), page.id);
      assert.equal(greeting.querySelector(royal ? '.rn-happy' : '.gn-happy').textContent, 'Happy', page.id);
      assert.equal(greeting.querySelector(royal ? '.rn-year' : '.gn-year').textContent, 'New Year', page.id);
      assert.equal(greeting.querySelector('.gn-merry, .gn-christmas, .gn-ampersand'), null, page.id);
    }
    assert.deepEqual([...document.querySelectorAll('.ctf-write-row > span:first-child')].map(label => label.textContent), ['To:', 'From:'], page.id);
    assert.equal(document.querySelectorAll('.ctf-write-line').length, 2, page.id);
    const noBrand = ['gilded-noel-no-logo', 'gilded-noel-no-logo-new-year', 'royal-new-year-no-logo'].includes(page.id);
    if (noBrand) {
      assert.equal(document.querySelector('.ctf-brand, .gn-tempe-brand'), null, 'The requested no-logo front must omit the brand artwork');
      assert.equal(document.querySelector('.ctf-contacts'), null, 'Unbranded tags omit the entire contact footer');
      assert(!/0852-1694-8899|sweettimes\.tempe|wa\.me/.test(document.body.innerHTML), page.id);
    } else if (['gilded-noel-tempe', 'gilded-noel-tempe-new-year', 'royal-new-year-tempe'].includes(page.id)) {
      assert.equal(document.querySelector('.ctf-brand'), null, 'TEMPE variation must not display the full leafy logo');
      assert.equal(document.querySelector('.gn-tempe-ribbon img').getAttribute('src'), 'assets/brand/logo.png');
      assert.equal(document.querySelector('.gn-tempe-name').textContent, 'Sweet Times');
      assert.equal(document.querySelector('.gn-tempe-brand').getAttribute('aria-label'), 'TEMPE Sweet Times');
    } else {
      assert.equal(document.querySelector('.ctf-brand img').getAttribute('src'), 'assets/brand/logo.png', page.id);
    }
    assert.deepEqual([...document.querySelectorAll('.ctf-contact-line')].map(link => [link.getAttribute('href'), link.textContent]), [
      ['https://wa.me/6285216948899', '0852-1694-8899'],
      ['https://www.instagram.com/sweettimes.tempe/', 'sweettimes.tempe']
    ].filter(() => !noBrand), page.id);
    artwork.add(document.querySelector('.ctf-background').getAttribute('src'));
    assert(!document.querySelector('.ct-care'), 'Back-side instructions must not be added to the fronts');
  }
  assert.equal(artwork.size, 11, 'Gilded Noel and Royal New Year each share their own artwork');
  window.happyDOM.abort();
});

test('the first nine designs use the existing artwork with edge ornament overflow', () => {
  const project = getProject('christmas-tag');
  const window = new Window();
  for (const [i,page] of project.pages.slice(0,9).entries()) {
    window.document.body.innerHTML = renderPage(project.id,page.id);
    const doc = window.document;
    if (i < 6) {
      const bleed = doc.querySelector('.gn-edge-bleed');
      assert(bleed, page.id);
      assert.equal(bleed.getAttribute('aria-hidden'),'true');
      assert.equal(bleed.querySelectorAll('.gn-edge-patch').length,5);
      for (const img of bleed.querySelectorAll('img')) {
        assert.equal(img.getAttribute('src'),'assets/christmas-tag-front/gilded-noel.jpg');
        assert.equal(img.getAttribute('alt'),'');
      }
      assert.equal(doc.querySelector('.ctf-background').getAttribute('src'),'assets/christmas-tag-front/gilded-noel.jpg');
    } else {
      assert.equal(doc.querySelector('.ctf-background').getAttribute('src'),'assets/christmas-tag-front/royal-new-year.svg');
      assert.equal(doc.querySelector('.gn-edge-bleed'),null);
    }
  }
  const royal = readFileSync(new URL('../assets/christmas-tag-front/royal-new-year.svg',import.meta.url),'utf8');
  assert(!royal.includes('clip-path="url(#inside)"'));
  assert(royal.indexOf('stroke="#87520c"') < royal.indexOf('id="rn-edge-ornaments"'));
  assert(royal.includes('translate(65 363)'));
  assert(royal.includes('M-25 1238'));
  window.happyDOM.abort();
});
