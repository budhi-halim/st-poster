import { logo, mascot, menuItems, menuList, bundleRows, bundlesBlock, footer, contacts, slogan, price, esc, lines } from '../core.mjs';

const ART = {
  botanical: 'assets/art/botanical-cluster.png',
};
const FOOD = {
  parade: 'parade-tempe', ballen: 'tempeballen', kwa: 'tempe-kwa',
  chips: 'tempe-chips', regular: 'tempe-higienis', gmo: 'tempe-higienis'
};

function foliage(extra = '') {
  return `<img class="b-foliage ${extra}" src="${ART.botanical}" alt="" aria-hidden="true">`;
}
function flourish(extra = '') {
  return `<svg class="b-flourish ${extra}" viewBox="0 0 240 38" fill="none" aria-hidden="true"><path d="M2 19H73C85 19 86 6 74 6C63 6 62 20 77 27C93 35 111 25 120 10C129 25 147 35 163 27C178 20 177 6 166 6C154 6 155 19 167 19H238M100 22C106 36 116 34 120 27C124 34 134 36 140 22M110 14C115 14 120 8 120 3C120 8 125 14 130 14" stroke="currentColor" stroke-width="1.2"/><path d="M120 8L125 18L120 25L115 18Z" fill="currentColor"/><circle cx="8" cy="19" r="2.5" fill="currentColor"/><circle cx="232" cy="19" r="2.5" fill="currentColor"/></svg>`;
}
function categoryIcon(id, extra='') {
  const paths = {
    parade: '<path d="M6 25h36c-1 12-8 17-18 17S7 37 6 25Z"/><path d="M10 25c0-8 5-13 14-13s14 5 14 13M17 21l2-3m6 3 2-3m5 4 2-3M18 4v5m6-7v6m6-4v5"/>',
    ballen: '<circle cx="16" cy="19" r="9"/><circle cx="33" cy="20" r="9"/><circle cx="24" cy="34" r="9"/><path d="m12 16 2-2m3 8 2-2m12-5 2-2m-12 20 2-2m5 6 2-2"/>',
    kwa: '<path d="m12 8 25 3 4 24-28 6-6-24Z"/><path d="m15 16 18 3m-17 5 18 3m-16 5 13 2M8 17l30 18M12 8l1 33"/>',
    chips: '<path d="M14 9C22 2 37 5 38 16c2 9-5 20-13 19C13 32 6 17 14 9Z"/><path d="M10 19C0 25 10 43 22 42c7 0 14-6 15-13M16 13l12 15m-5-17 9 10m-18 3 7 8"/>',
    regular: '<path d="m6 17 23-9 14 9-24 11Z"/><path d="M6 17v17l13 8V28m0 14 24-10V17M12 24l2 2m10 6 3-1m7-4 3-1m-12-8 2-1m6-1 2 1"/>',
    gmo: '<path d="m6 19 20-8 16 8-23 10Z"/><path d="M6 19v14l13 9V29m0 13 23-10V19M12 25l2 2m10 6 3-1m7-4 3-1M30 11c1-6 7-9 13-8-1 7-6 11-13 8Z"/>'
  };
  return `<svg class="category-icon ${extra}" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[id] || paths.regular}</svg>`;
}
function itemName(name) { return esc(name).replace('GMO Free', '<span class="b-nowrap">GMO Free</span>').replace('Cheese Dip', '<span class="b-nowrap">Cheese Dip</span>'); }
function photoDescription(item) {
  // Keep portions and flavour names together at the fixed printed column width.
  if (item.id === 'parade') return lines(item.description.replace(', ', ',\n'));
  if (item.id === 'ballen') return lines(item.description.replace(' / ', ' /\n'));
  if (item.id === 'chips') return lines(item.description.replace(' · Cheese', '\nCheese'));
  return lines(item.description);
}
function illustratedMenu(extra='') {
  return `<div class="menu-list ${extra}">${menuItems.map((item, i) => `<div class="menu-item" data-item="${item.id}"><span class="menu-emblem">${categoryIcon(item.id)}<span>0${i+1}</span></span><div class="item-copy"><h3>${itemName(item.name)}</h3>${item.description ? `<p>${lines(item.description)}</p>` : ''}</div>${price(item.price)}</div>`).join('')}</div>`;
}
function photoMenu(extra='') {
  return `<div class="menu-list ${extra}">${menuItems.map((item,i)=>`<article class="menu-item" data-item="${item.id}"><figure class="product-visual"><span class="product-halo" aria-hidden="true"></span><img src="assets/products/${FOOD[item.id]}.png" alt="${esc(item.name)}"><span class="product-index" aria-hidden="true">0${i+1}</span></figure><div class="item-copy"><h3>${itemName(item.name)}</h3>${item.description ? `<p>${photoDescription(item)}</p>` : ''}</div>${price(item.price)}</article>`).join('')}</div>`;
}

/** Editable HTML/CSS compositions; only the artwork inset responds to print margins. */
export const designsB = [
  {
    id:'malam', name:'Malam', hasPhoto:false,
    description:'Menu espresso bertekstur dengan ornamen tembaga, botani bercahaya, dan lambang menu bergaya ukiran.',
    render:()=>`
      <div class="night-frame" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
      ${foliage('night-foliage-top')}${foliage('night-foliage-bottom')}
      <div class="night-halo" aria-hidden="true"></div>
      <div class="poster-content night-content">
        <header class="night-header"><p class="eyebrow">Bazaar · Desember 2026</p><div class="night-brand-medallion">${logo()}</div><div class="night-title">${flourish()}<h1>Menu</h1>${flourish()}</div></header>
        <section class="night-menu" aria-label="Menu satuan">${illustratedMenu()}</section>
        <section class="bundles night-bundles"><div class="night-section-heading"><span aria-hidden="true">✦</span><h2>Paket Bundling</h2><span aria-hidden="true">✦</span></div>${bundleRows()}</section>
        ${footer('night-footer')}
      </div>`
  },
  {
    id:'kertas',name:'Kertas',hasPhoto:false,
    description:'Kolase kertas bertekstur, sobekan halus, lapisan botani, dan tiket bundling dengan kedalaman visual.',
    render:()=>`
      <div class="paper-back-sheet" aria-hidden="true"></div><div class="paper-grid-sheet" aria-hidden="true"></div>
      ${foliage('paper-foliage-top')}${foliage('paper-foliage-bottom')}
      <div class="poster-content paper-content">
        <header class="paper-header"><div class="paper-title"><p class="eyebrow">Bazaar · Desember 2026</p><h1>Daftar<br><em>menu.</em></h1><span class="paper-small-rule" aria-hidden="true"></span></div><div class="paper-brand"><div class="paper-brand-note">${logo()}</div><span class="paper-stamp">SWEET TIMES<br><strong>12 / 2026</strong></span></div></header>
        <section class="paper-menu-sheet" aria-label="Menu satuan"><span class="paper-tape tape-one" aria-hidden="true"></span><span class="paper-tape tape-two" aria-hidden="true"></span><div class="paper-menu-topline"><span>PILIHAN MENU</span><span>01 — 06</span></div>${illustratedMenu()}<div class="paper-sheet-shadow" aria-hidden="true"></div></section>
        <section class="bundles paper-bundles"><div class="paper-bundle-heading"><h2>Paket Bundling</h2><span aria-hidden="true">✦</span></div>${bundleRows()}</section>
        ${footer('paper-footer')}
      </div>`
  },
  {
    id:'maskot',name:'Maskot',hasPhoto:false,
    description:'Maskot asli menjadi karakter utama di antara pita menu, stiker ilustrasi, dan lapisan persik serta madu.',
    render:()=>`
      <div class="play-ray-field" aria-hidden="true"></div><div class="play-dots" aria-hidden="true"></div>
      ${foliage('play-foliage-one')}${foliage('play-foliage-two')}
      <div class="poster-content play-content">
        <header class="play-header"><div class="play-title">${logo()}<p class="eyebrow">Bazaar · Desember 2026</p><h1>MENU</h1></div><div class="play-mascot-stage"><span class="play-sticker-star star-one" aria-hidden="true">✦</span><span class="play-sticker-star star-two" aria-hidden="true">✦</span>${mascot('sun','play-mascot')}<span class="play-stage-shadow" aria-hidden="true"></span></div></header>
        <section class="play-menu" aria-label="Menu satuan">${illustratedMenu()}</section>
        <section class="bundles play-bundles"><div class="play-bundle-heading"><h2>Paket Bundling</h2><span aria-hidden="true">✦</span></div>${bundleRows()}</section>
        ${footer('play-footer')}
      </div>`
  },
  {
    id:'etalase',name:'Etalase',hasPhoto:true,
    description:'Enam pilihan menu ditampilkan dengan ilustrasi fotografis hidangan, latar botani, dan palet sage hangat.',
    render:()=>`
      ${foliage('display-foliage-top')}${foliage('display-foliage-bottom')}
      <div class="poster-content display-content">
        <header class="display-header"><div class="display-heading-left"><p class="eyebrow">Bazaar<br>Desember 2026</p><h1>Menu</h1></div><div class="display-logo-plaque">${logo()}</div></header>
        <section class="display-menu" aria-label="Menu satuan">${photoMenu()}</section>
        <section class="bundles display-bundles"><div class="display-bundle-heading"><h2>Paket Bundling</h2>${flourish()}</div>${bundleRows()}</section>
        ${footer('display-footer')}
      </div>`
  },
  {
    id:'album',name:'Album',hasPhoto:true,
    description:'Jurnal menu dengan enam ilustrasi fotografis hidangan, kertas hangat, cap merah bata, dan komposisi editorial.',
    render:()=>`
      <div class="album-back-paper" aria-hidden="true"></div>${foliage('album-foliage-top')}${foliage('album-foliage-bottom')}
      <div class="poster-content album-content">
        <header class="album-header"><div class="album-title"><p class="eyebrow">Bazaar · Desember 2026</p><h1>Daftar<br><em>menu.</em></h1></div><div class="album-brand">${logo()}<div class="album-seal" aria-hidden="true"><span>SWEET TIMES</span><strong>12<br>2026</strong></div></div></header>
        <section class="album-menu" aria-label="Menu satuan">${photoMenu()}</section>
        <section class="bundles album-bundles"><div class="album-bundle-title"><h2>Paket Bundling</h2><span aria-hidden="true">01 — 04</span></div>${bundleRows()}</section>
        <footer class="poster-footer album-footer">${slogan()}${contacts()}<small class="price-note">Harga dalam ribuan rupiah</small></footer>
      </div>`
  }
];
