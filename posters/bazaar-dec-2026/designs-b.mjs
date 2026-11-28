import { logo, mascot, menuList, bundleRows, bundlesBlock, footer, contacts, slogan } from '../core.mjs';

/**
 * Designs 06–10. All measurements belong to the printed artboard.
 * The parent .artwork changes from 210×297 mm to 194×281 mm when margins
 * are enabled; grids and spacing reflow within that fixed physical area.
 */
export const designsB = [
  {
    id: 'malam', name: 'Malam', hasPhoto: false,
    description: 'Espresso, tembaga, dan garis Art Deco dengan daftar menu yang lapang.',
    render: () => `
      <div class="night-ornament night-ornament-top" aria-hidden="true"></div>
      <div class="night-ornament night-ornament-bottom" aria-hidden="true"></div>
      <div class="poster-content night-content">
        <header class="night-header">
          ${logo()}
          <div class="night-title"><p class="eyebrow">Bazaar Dec 2026</p><h1>Menu</h1></div>
        </header>
        <section class="night-menu" aria-label="Menu satuan">${menuList()}</section>
        <section class="bundles night-bundles"><div class="night-section-heading"><span aria-hidden="true"></span><h2>Paket Bundling</h2><span aria-hidden="true"></span></div>${bundleRows()}</section>
        ${footer('night-footer')}
      </div>`
  },
  {
    id: 'kertas', name: 'Kertas', hasPhoto: false,
    description: 'Komposisi kertas bertumpuk, cap tanggal, dan kolom bundling yang terpisah.',
    render: () => `
      <div class="paper-edge" aria-hidden="true"></div>
      <div class="poster-content paper-content">
        <header class="paper-header">
          <div><p class="eyebrow">Bazaar Dec 2026</p><h1>Daftar<br><em>menu.</em></h1></div>
          <div class="paper-brand">${logo()}<span class="paper-stamp">SWEET TIMES<br><strong>12 / 2026</strong></span></div>
        </header>
        <div class="paper-columns">
          <section class="paper-menu-sheet" aria-label="Menu satuan"><div class="paper-tape" aria-hidden="true"></div>${menuList()}</section>
          <section class="bundles paper-bundles"><span class="paper-section-label">PAKET</span><h2>Bundling</h2>${bundleRows()}</section>
        </div>
        ${footer('paper-footer')}
      </div>`
  },
  {
    id: 'maskot', name: 'Maskot', hasPhoto: false,
    description: 'Maskot asli, tipografi besar, dan kartu menu berwarna persik serta vanila.',
    render: () => `
      <div class="play-sun" aria-hidden="true"></div>
      <div class="poster-content play-content">
        <header class="play-header">
          <div class="play-title">${logo()}<h1>MENU</h1><p class="eyebrow">Bazaar Dec 2026</p></div>
          ${mascot('sun', 'play-mascot')}
        </header>
        <section class="play-menu" aria-label="Menu satuan">${menuList()}</section>
        ${bundlesBlock('Paket Bundling', 'play-bundles')}
        ${footer('play-footer')}
      </div>`
  },
  {
    id: 'etalase', name: 'Etalase', hasPhoto: true,
    description: 'Foto asli Tempe Chips, kolom bundling, dan menu dengan nuansa sage.',
    render: () => `
      <div class="poster-content display-content">
        <header class="display-header">${logo()}<div><p class="eyebrow">Bazaar Dec 2026</p><h1>Menu</h1></div></header>
        <div class="display-columns">
          <div class="display-left">
            <figure class="display-photo"><img src="assets/photos/tempe-chips.jpeg" alt="Foto asli Tempe Chips Sweet Times dengan kemasannya"><figcaption>Tempe Chips <span>Sweet Times</span></figcaption></figure>
            <section class="bundles display-bundles"><h2>Paket<br>Bundling</h2>${bundleRows()}</section>
          </div>
          <section class="display-menu" aria-label="Menu satuan"><p class="display-section-label">MENU SATUAN</p>${menuList()}</section>
        </div>
        ${footer('display-footer')}
      </div>`
  },
  {
    id: 'album', name: 'Album', hasPhoto: true,
    description: 'Katalog editorial dengan foto asli tempe higienis dan aksen merah bata.',
    render: () => `
      <div class="poster-content album-content">
        <header class="album-header">
          <div class="album-topline">${logo()}<div class="album-issue"><span>BAZAAR</span><strong>DEC 2026</strong></div></div>
          <div class="album-feature"><div class="album-title"><span class="album-kicker">SWEET TIMES</span><h1>Daftar<br>menu.</h1></div><figure class="album-photo"><img src="assets/photos/tempe-higienis-assortment.jpeg" alt="Foto asli aneka kemasan tempe higienis Sweet Times"><figcaption>Tempe Higienis / Sweet Times</figcaption></figure></div>
        </header>
        <section class="album-menu" aria-label="Menu satuan">${menuList()}</section>
        <section class="bundles album-bundles"><div class="album-bundle-title"><h2>Paket Bundling</h2><span aria-hidden="true">04</span></div>${bundleRows()}</section>
        <footer class="poster-footer album-footer">${slogan()}${contacts()}<small class="price-note">Harga dalam ribuan rupiah</small></footer>
      </div>`
  }
];
