import { logo, mascot, menuList, bundleRows, bundlesBlock, slogan, contacts, footer, leaf, menuItems, itemRow } from '../core.mjs';

export const designsA = [
  {
    id:'botanica', name:'Botanica', description:'Krim hangat, garis botani, dan susunan menu klasik.', hasPhoto:false,
    render:()=>`<div class="poster-content botanica-content">
      ${leaf('botanica-leaf-a')}${leaf('botanica-leaf-b')}
      <header class="botanica-header"><p class="eyebrow">Bazaar · Desember 2026</p>${logo()}<h1>Menu</h1><div class="botanica-rule"><i></i><span>Sweet Times</span><i></i></div></header>
      ${menuList(null,'botanica-menu')}
      ${bundlesBlock('Paket Bundling','botanica-bundles')}
      ${footer('botanica-footer')}
    </div>`
  },
  {
    id:'persik', name:'Persik', description:'Lengkung persik, tipografi lembut, dan harga yang menonjol.', hasPhoto:false,
    render:()=>`<div class="poster-content persik-content">
      <header class="persik-header"><div><p class="eyebrow">Bazaar<br>Desember 2026</p><h1>Menu<span>Sweet Times</span></h1></div>${logo()}</header>
      <section class="persik-menu"><div class="persik-menu-heading"><span>Pilihan Menu</span><span>Harga</span></div>${menuList()}</section>
      <section class="persik-bundles"><div class="persik-bundle-heading"><h2>Paket<br>Bundling</h2><span>4 pilihan</span></div>${bundleRows()}</section>
      ${footer('persik-footer')}
    </div>`
  },
  {
    id:'editorial', name:'Editorial', description:'Putih bersih, serif kontras, dan detail seperti halaman majalah.', hasPhoto:false,
    render:()=>`<div class="poster-content editorial-content">
      <div class="editorial-topline"><span>SWEET TIMES</span><span>BAZAAR / DESEMBER 2026</span></div>
      <header class="editorial-header"><h1>Menu.</h1>${logo()}</header>
      ${slogan('editorial-slogan')}
      <section class="editorial-menu"><div class="editorial-section-heading"><span>01 / PILIHAN MENU</span><span>IDR</span></div>${menuList()}</section>
      <section class="editorial-bundles"><div class="editorial-section-heading"><span>02 / PAKET BUNDLING</span><span>IDR</span></div>${bundleRows()}</section>
      <footer class="editorial-footer">${contacts()}<small class="price-note">Harga dalam ribuan rupiah</small></footer>
    </div>`
  },
  {
    id:'pasar', name:'Pasar', description:'Terakota, garis struk pasar, dan tipografi tegas.', hasPhoto:false,
    render:()=>`<div class="poster-content pasar-content">
      <header class="pasar-header"><div class="pasar-topline"><span>BAZAAR DESEMBER 2026</span><span>SWEET TIMES</span></div><div class="pasar-masthead"><h1>MENU</h1>${logo()}</div>${slogan()}</header>
      <section class="pasar-main"><div class="pasar-section-label"><span>PILIHAN MENU</span><span>01—06</span></div>${menuList()}</section>
      <section class="pasar-bundles"><h2>PAKET BUNDLING</h2>${bundleRows()}</section>
      <footer class="pasar-footer">${contacts()}<small class="price-note">Harga dalam ribuan rupiah</small></footer>
    </div>`
  },
  {
    id:'matcha', name:'Matcha', description:'Bidang hijau, sudut lembut, dan komposisi geometris.', hasPhoto:false,
    render:()=>`<div class="poster-content matcha-content">
      <header class="matcha-header"><div><p class="eyebrow">Bazaar · Desember 2026</p><h1>Menu</h1>${slogan()}</div><div class="matcha-logo-wrap">${logo()}</div></header>
      <section class="matcha-menu">${menuItems.map((item,i)=>`<div class="matcha-card"><span class="matcha-index">0${i+1}</span>${itemRow(item)}</div>`).join('')}</section>
      <section class="matcha-bundles"><div class="matcha-bundle-title"><h2>Paket Bundling</h2><span>Sweet Times</span></div>${bundleRows()}</section>
      <footer class="matcha-footer">${contacts()}<small class="price-note">Harga dalam ribuan rupiah</small></footer>
    </div>`
  }
];
