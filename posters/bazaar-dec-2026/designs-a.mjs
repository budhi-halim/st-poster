import { logo, menuList, bundlesBlock, bundleRows, slogan, contacts, footer, art, menuItems, itemRow } from '../core.mjs';

const indexedMenu = extra => `<div class="menu-list ${extra}">${menuItems.map((item,i)=>`<div class="menu-entry"><span class="item-index">0${i+1}</span>${itemRow(item)}</div>`).join('')}</div>`;
const date = '<p class="eyebrow">Bazaar · Desember 2026</p>';

export const designsA = [
  {
    id:'botanica', name:'Botanica', description:'Botani hijau dan kertas gading.', hasPhoto:false,
    render:()=>`<div class="poster-content botanica-content">
      ${art('botanical-cluster','botanica-leaves-top')}${art('botanical-cluster','botanica-leaves-bottom')}
      <div class="botanica-frame" aria-hidden="true"></div>
      <header class="botanica-header">${logo()}${date}<h1>Menu</h1></header>
      ${indexedMenu('botanica-menu')}
      ${bundlesBlock('Paket Bundling','botanica-bundles')}
      ${footer('botanica-footer',true)}
    </div>`
  },
  {
    id:'persik', name:'Persik', description:'Keramik terakota dan kertas persik.', hasPhoto:false,
    render:()=>`<div class="poster-content persik-content">
      <header class="persik-header"><div>${date}<h1>Daftar<br><em>menu.</em></h1></div><div class="persik-brand">${logo()}</div></header>
      <section class="persik-menu">${menuItems.map((item,i)=>`<div class="persik-card"><span class="item-index">0${i+1}</span>${itemRow(item)}</div>`).join('')}</section>
      <section class="persik-bundles"><h2>Paket Bundling</h2>${bundleRows()}</section>
      ${footer('persik-footer')}
    </div>`
  },
  {
    id:'editorial', name:'Editorial', description:'Ilustrasi botani tinta dan tipografi serif.', hasPhoto:false,
    render:()=>`<div class="poster-content editorial-content">
      <div class="editorial-topline">${date}<span>SWEET TIMES</span></div>
      <header class="editorial-header"><h1>Menu.</h1>${logo()}</header>
      <section class="editorial-main"><div class="editorial-art" aria-hidden="true">${art('botanical-engraving','editorial-plant')}<span class="editorial-ring"></span></div>${indexedMenu('editorial-menu')}</section>
      <section class="editorial-bundles"><h2>Paket Bundling</h2>${bundleRows()}</section>
      ${footer('editorial-footer',true)}
    </div>`
  },
  {
    id:'pasar', name:'Pasar', description:'Anyaman rotan, kertas, dan terakota.', hasPhoto:false,
    render:()=>`<div class="poster-content pasar-content">
      <header class="pasar-header">${date}<div class="pasar-masthead"><h1>MENU</h1><div class="pasar-logo">${logo()}</div></div>${slogan()}</header>
      <section class="pasar-main">${menuItems.map((item,i)=>`<div class="pasar-entry"><span class="item-index">0${i+1}</span>${itemRow(item)}</div>`).join('')}</section>
      <section class="pasar-bundles"><h2>PAKET BUNDLING</h2>${bundleRows()}</section>
      <footer class="pasar-footer">${contacts()}<small class="price-note">Harga dalam ribuan rupiah</small></footer>
    </div>`
  },
  {
    id:'matcha', name:'Matcha', description:'Daun kedelai, hijau tua, dan panel gading.', hasPhoto:false,
    render:()=>`<div class="poster-content matcha-content">
      ${art('botanical-cluster','matcha-leaves-one')}${art('botanical-cluster','matcha-leaves-two')}
      <header class="matcha-header"><div>${date}<h1>Menu</h1>${slogan()}</div><div class="matcha-brand">${logo()}</div></header>
      <section class="matcha-panel">${menuList(null,'matcha-menu')}</section>
      <section class="matcha-bundles"><h2>Paket Bundling</h2>${bundleRows()}</section>
      <footer class="matcha-footer">${contacts()}<small class="price-note">Harga dalam ribuan rupiah</small></footer>
    </div>`
  }
];
