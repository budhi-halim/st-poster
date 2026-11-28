import { logo, mascot, price, esc } from '../core.mjs';
import { eventName, eventTitle, eventItems, chipOffers, freshOffers, eventDetails, eventPriceList, halalLogo, eventShop } from './event-menu.mjs';

function photo(asset, label, extra = '') {
  return `<figure class="ea-photo ${extra}"><img src="assets/products/${asset}.png" alt="${esc(label)}"></figure>`;
}
function dish(item, extra = '') {
  const details = item.portions ? `<p class="event-portions"><span>${esc(item.portions[0])} /</span><span>${esc(item.portions[1])}</span></p>` : eventDetails(item);
  return `<article class="menu-item ea-dish ${extra}" data-item="${item.id}">
    ${photo(item.image, item.name)}
    <div class="item-copy"><h3>${esc(item.name)}</h3>${details}</div>
    ${price(item.price)}
  </article>`;
}

export function renderAlbumEvent() {
  const [parade, ballen, katsu] = eventItems;
  return `
    <div class="ea-paper" aria-hidden="true"></div>
    <img class="ea-foliage ea-foliage-top" src="assets/art/botanical-cluster.png" alt="" aria-hidden="true">
    <div class="poster-content ea-content">
      <header class="ea-header">
        <div class="ea-heading"><p class="ea-event">${esc(eventName)}</p><h1 aria-label="${esc(eventTitle)}">All About<br><em>Tempe</em></h1></div>
        <div class="ea-brand-block"><div class="ea-brand-mark">${logo()}${halalLogo()}</div>${mascot('sun','ea-mascot')}</div>
      </header>
      <section class="ea-feature" aria-label="Paket Nasi Parade Tempe">${dish(parade,'ea-parade')}</section>
      <section class="ea-pair" aria-label="Tempeballen dan Tempe Katsu">${dish(ballen,'ea-ballen')}${dish(katsu,'ea-katsu')}</section>
      <section class="ea-lower" aria-label="Tempe chips dan tempe higienis">
        <article class="ea-offer ea-chips"><h2>Tempe Chips</h2><div class="ea-offer-body">${photo('tempe-chips','Tempe Chips')}${eventPriceList(chipOffers)}</div></article>
        <article class="ea-offer ea-fresh"><h2>Tempe Higienis</h2><div class="ea-offer-body">${photo('tempe-higienis','Tempe Higienis')}${eventPriceList(freshOffers)}</div></article>
      </section>
      <footer class="ea-footer">${eventShop()}<small>Harga dalam ribuan rupiah</small></footer>
    </div>`;
}
