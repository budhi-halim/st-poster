import { brandIcon } from './icons.mjs';

// All menu prices and descriptions come from the menu approved on 28 September 2026.
// Keep content separate from the artwork so every design stays in sync.
export const menuItems = [
  { id: 'parade', name: 'Paket Nasi Parade Tempe', short: 'Parade Tempe', price: 35, description: 'Tempe katsu, tempe lada hitam,\ntempe kecombrang' },
  { id: 'ballen', name: 'Tempeballen + Cheese Dip', short: 'Tempeballen', price: 27, description: 'Ready to eat 10 pcs / frozen 12 pcs' },
  { id: 'kwa', name: 'Tempe-Kwa', short: 'Tempe-Kwa', price: 35, description: '100 g' },
  { id: 'chips', name: 'Tempe Chips', short: 'Tempe Chips', price: 20, description: 'Original · BBQ · Cheese · Rendang\nDaun Jeruk · Balado' },
  { id: 'regular', name: 'Tempe Higienis Reguler', short: 'Tempe Higienis', price: 15, description: '' },
  { id: 'gmo', name: 'Tempe Higienis GMO Free', short: 'GMO Free', price: 16, description: '' }
];

export const bundles = [
  { id: 'parade-chips', name: 'Paket Nasi Parade Tempe\n+ 1 pack Tempe Chips', price: 50, description: '' },
  { id: 'double-ballen', name: '2 pack Tempeballen', price: 50, description: 'Ready to eat / frozen' },
  { id: 'kwa-chips', name: 'Tempe-Kwa\n+ 1 pack Tempe Chips', price: 50, description: '' },
  { id: 'triple-chips', name: '3 pack Tempe Chips', price: 55, description: '' }
];

export const brand = Object.freeze({
  name: 'Sweet Times', slogan: 'Pilihan Cerdas Pecinta #Superfood',
  instagram: 'sweettimes.tempe', instagramUrl: 'https://www.instagram.com/sweettimes.tempe',
  whatsapp: '0852-1694-8899', whatsappUrl: 'https://wa.me/6285216948899',
  linksUrl: 'https://stsweettimes.github.io/links/',
  shopeeUrl: 'https://shopee.co.id/sweettimes.tempe',
  blibliUrl: 'https://blibli.onelink.me/GNtk/kedgl0xv'
});

export const esc = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const lines = text => esc(text).replaceAll('\n', '<br>');
export function logo(extra = '') { return `<img class="brand-logo ${esc(extra)}" src="assets/brand/logo.png" alt="Sweet Times">`; }
export function mascot(variant = 'sun', extra = '') { return `<img class="brand-mascot ${esc(extra)}" src="assets/brand/mascot-${esc(variant)}.png" alt="Maskot Sweet Times">`; }
export function price(value) { return `<span class="price">${value}<small>K</small></span>`; }
export function itemRow(item, extra = '') {
  return `<div class="menu-item ${esc(extra)}" data-item="${item.id}"><div class="item-copy"><h3>${esc(item.name)}</h3>${item.description ? `<p>${lines(item.description)}</p>` : ''}</div>${price(item.price)}</div>`;
}
export function menuList(ids, extra = '') {
  const items = ids ? ids.map(id => menuItems.find(item => item.id === id)) : menuItems;
  return `<div class="menu-list ${esc(extra)}">${items.map(item => itemRow(item)).join('')}</div>`;
}
export function bundleRows(extra = '') {
  return `<div class="bundle-grid ${esc(extra)}">${bundles.map((item, i) => `<div class="bundle-item" data-bundle="${item.id}"><span class="bundle-number">0${i+1}</span><div class="item-copy"><h3>${lines(item.name)}</h3>${item.description ? `<p>${esc(item.description)}</p>` : ''}</div>${price(item.price)}</div>`).join('')}</div>`;
}
export function bundlesBlock(title = 'Paket Bundling', extra = '') { return `<section class="bundles ${esc(extra)}"><h2>${esc(title)}</h2>${bundleRows()}</section>`; }
export function slogan(extra = '') { return `<p class="slogan ${esc(extra)}">Pilihan Cerdas Pecinta <strong>#Superfood</strong></p>`; }
export function contacts(extra = '') {
  return `<div class="contacts ${esc(extra)}"><a href="${brand.whatsappUrl}" aria-label="WhatsApp ${brand.whatsapp}">${brandIcon('whatsapp')}<span>${brand.whatsapp}</span></a><a href="${brand.instagramUrl}" aria-label="Instagram ${brand.instagram}">${brandIcon('instagram')}<span>@${brand.instagram}</span></a><a href="${brand.shopeeUrl}" aria-label="Shopee ${brand.instagram}">${brandIcon('shopee')}<span>${brand.instagram}</span></a></div>`;
}
export function qr(extra = '') { return `<a class="contact-qr ${esc(extra)}" href="${brand.linksUrl}" aria-label="Kontak dan toko Sweet Times"><img src="assets/icons/contact-qr.svg" alt="Kode QR kontak Sweet Times"><span>Kontak &amp; toko</span></a>`; }
export function art(name, extra = '') { return `<img class="poster-art ${esc(extra)}" src="assets/art/${esc(name)}.png" alt="" aria-hidden="true">`; }
export function footer(extra = '', withQR = false) { return `<footer class="poster-footer ${esc(extra)}${withQR ? ' with-qr' : ''}"><div class="footer-copy">${slogan()}${contacts()}<small class="price-note">Harga dalam ribuan rupiah</small></div>${withQR ? qr() : ''}</footer>`; }
export function leaf(extra = '') {
  return `<svg class="botanical ${esc(extra)}" viewBox="0 0 180 320" fill="none" aria-hidden="true"><path d="M75 306C87 213 104 126 140 18" stroke="currentColor" stroke-width="2"/><path d="M97 208C21 210 6 164 10 135C67 138 93 160 97 208ZM110 163C164 160 183 123 177 94C127 97 108 124 110 163ZM124 110C62 102 48 67 52 43C106 50 124 75 124 110ZM137 67C170 47 169 19 160 2C135 24 132 44 137 67ZM87 259C150 247 168 215 164 185C105 193 87 225 87 259Z" fill="currentColor" fill-opacity=".18" stroke="currentColor" stroke-width="1.2"/><path d="M12 138L94 205M176 96L112 161M54 46L122 108M163 187L89 257" stroke="currentColor" stroke-opacity=".55"/></svg>`;
}
