import test from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';
import { getProject, renderPage } from '../posters/registry.mjs';
import { getMarginConfig } from '../posters/margins.mjs';
import { dimensions, validateProjects } from '../scripts/export-contract.mjs';

test('front and approved back tags are separate collections with the same physical format', () => {
  const front = getProject('christmas-tag-front');
  const back = getProject('christmas-tag');
  validateProjects([front, back]);
  assert.equal(front.title, 'Christmas Tag — Front');
  assert.equal(back.title, 'Christmas Tag — Back');
  assert.equal(front.pages.length, 6);
  assert.equal(back.pages.length, 9);
  assert.deepEqual(front.format, back.format);
  assert.deepEqual(getMarginConfig(front), getMarginConfig(back));
  assert.deepEqual(getMarginConfig(front).validationMm, [0,1,3]);
  assert.deepEqual(front.pages.map(page => page.id), ['festive-red','evergreen','midnight-gold','candy-ribbon','peach-noel','snowy-village']);
  const size = dimensions(front.format);
  assert.deepEqual([size.width, size.height], [591,827]);
});

test('every front retains exact greeting, original branding, writable fields, and reference contacts', () => {
  const project = getProject('christmas-tag-front');
  const window = new Window();
  const artwork = new Set();
  for (const page of project.pages) {
    window.document.body.innerHTML = renderPage(project.id, page.id);
    const document = window.document;
    assert.equal(document.querySelector('[data-copy="greeting"]').textContent.replace(/\s+/g, ' ').trim(), 'Merry Christmas & Happy New Year', page.id);
    assert.deepEqual([...document.querySelectorAll('.ctf-write-row > span:first-child')].map(label => label.textContent), ['To:', 'From:'], page.id);
    assert.equal(document.querySelectorAll('.ctf-write-line').length, 2, page.id);
    assert.equal(document.querySelector('.ctf-brand img').getAttribute('src'), 'assets/brand/logo.png', page.id);
    assert.deepEqual([...document.querySelectorAll('.ctf-contact-line')].map(link => [link.getAttribute('href'), link.textContent]), [
      ['https://wa.me/6285216948899', '0852-1694-8899'],
      ['https://www.instagram.com/sweettimes.tempe/', 'sweettimes.tempe']
    ], page.id);
    artwork.add(document.querySelector('.ctf-background').getAttribute('src'));
    assert(!document.querySelector('.ct-care'), 'Back-side instructions must not be added to the fronts');
  }
  assert.equal(artwork.size, 6);
  window.happyDOM.abort();
});
