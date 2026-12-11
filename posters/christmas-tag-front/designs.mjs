// Front-side greeting and contact details follow the owner's new reference.
// Illustration assets are separate from the editable, vector print lettering.
import { gildedNoelDesigns } from './gilded-noel.mjs';
import { royalNewYearDesigns } from './royal-new-year.mjs';

export const christmasFrontCopy = Object.freeze({
  greeting: 'Merry Christmas & Happy New Year',
  to: 'To:',
  from: 'From:',
  phone: '0852-1694-8899',
  instagram: 'sweettimes.tempe'
});

const contactIcon = type => type === 'phone'
  ? `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M20.2 11.5a8.3 8.3 0 0 1-12.5 7.2L3 20l1.3-4.6a8.3 8.3 0 1 1 15.9-3.9Z"/><path d="m8.6 7.1 1.2 2.7-1.1 1c.8 1.7 2 2.9 3.8 3.8l1-1.2 2.8 1.2c-.2 1.6-1.1 2.2-2.3 2.1-3.9-.6-7-3.7-7.6-7.4-.1-1.2.7-2 2.2-2.2Z"/></svg>`
  : `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="3.5" y="3.5" width="17" height="17" rx="4.8"/><circle cx="12" cy="12" r="4"/><circle cx="17.4" cy="6.8" r=".8" fill="currentColor" stroke="none"/></svg>`;

function renderFront(id, compact = false, ribbonLayout = false) {
  return `<article class="ctf-tag ctf-${id}${ribbonLayout ? ' ctf-ribbon-layout' : ''}">
    <img class="ctf-background" src="assets/christmas-tag-front/${id}.jpg" alt="" aria-hidden="true" decoding="sync">
    <div class="ctf-brand-wrap"><span class="ctf-brand"><img src="assets/brand/logo.png" width="2048" height="1228" alt="Sweet Times" decoding="sync"></span></div>
    <h1 class="ctf-greeting" data-copy="greeting"><span class="ctf-merry">Merry</span> <span class="ctf-christmas">Christmas</span> ${compact
      ? '<span class="ctf-new-year ctf-new-year--single">&amp; Happy New Year</span>'
      : '<span class="ctf-new-year"><span class="ctf-happy">&amp; Happy</span> <span class="ctf-year">New Year</span></span>'}</h1>
    <div class="ctf-writing" aria-label="Gift recipient and sender">
      <p class="ctf-write-row"><span>${christmasFrontCopy.to}</span><span class="ctf-write-line" aria-hidden="true"></span></p>
      <p class="ctf-write-row"><span>${christmasFrontCopy.from}</span><span class="ctf-write-line" aria-hidden="true"></span></p>
    </div>
    <footer class="ctf-contacts">
      <a href="https://wa.me/6285216948899" class="ctf-contact-line">${contactIcon('phone')}<span>${christmasFrontCopy.phone}</span></a>
      <a href="https://www.instagram.com/sweettimes.tempe/" class="ctf-contact-line">${contactIcon('instagram')}<span>${christmasFrontCopy.instagram}</span></a>
    </footer>
  </article>`;
}

export const christmasFrontDesigns = [
  ...gildedNoelDesigns,
  ...royalNewYearDesigns,
  { id: 'festive-red', name: 'Festive Red', hasPhoto: false,
    description: 'Arah referensi yang disempurnakan: merah Natal, ornamen hijau, dan bidang tulis yang lebih lapang.',
    render: () => renderFront('festive-red') },
  { id: 'evergreen', name: 'Evergreen', hasPhoto: false,
    description: 'Botani Natal pada kertas gading dengan huruf hijau dan aksen emas yang lembut.',
    render: () => renderFront('evergreen') },
  { id: 'midnight-gold', name: 'Midnight Gold', hasPhoto: false,
    description: 'Biru malam, bintang emas, dan ucapan berwarna gading.',
    render: () => renderFront('midnight-gold') },
  { id: 'candy-ribbon', name: 'Candy Ribbon', hasPhoto: false,
    description: 'Bingkai merah krem dengan pita di kanan atas, menyisakan sudut kiri atas untuk lubang tag.',
    render: () => renderFront('candy-ribbon', false, true) },
  { id: 'peach-noel', name: 'Peach Noel', hasPhoto: false,
    description: 'Palet persik Sweet Times, bentuk kertas dekoratif, dan tipografi yang hangat.',
    render: () => renderFront('peach-noel') },
  { id: 'snowy-village', name: 'Snowy Village', hasPhoto: false,
    description: 'Desa musim dingin berwarna biru lembut dengan susunan ucapan yang ringkas.',
    render: () => renderFront('snowy-village', true) },
  { id: 'peach-ribbon', name: 'Peach Ribbon', hasPhoto: false,
    description: 'Variasi Candy Ribbon berwarna persik lembut dengan pita kecil di kanan atas dan sudut kiri atas yang lapang.',
    render: () => renderFront('peach-ribbon', false, true) },
  { id: 'peach-celebration', name: 'Peach Celebration', hasPhoto: false,
    description: 'Persik yang lebih meriah dengan pita merah, aksen emas, ornamen Natal, dan dekorasi hadiah di tepi.',
    render: () => renderFront('peach-celebration', false, true) },
  { id: 'peach-jubilee', name: 'Peach Jubilee', hasPhoto: false,
    description: 'Persik aprikot dengan pita burgundi, lonceng emas, dan rangkaian botani Natal yang lebih meriah.',
    render: () => renderFront('peach-jubilee', false, true) }
];
