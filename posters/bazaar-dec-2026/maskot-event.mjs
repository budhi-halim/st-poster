import { logo, mascot, price, esc } from '../core.mjs';
import { eventName, eventTitle, eventItems, chipOffers, freshOffers, eventDetails, eventPriceList, halalLogo } from './event-menu.mjs';

// The existing renderer's no-argument output stays unchanged for pages 3 and 4.
// Revisions are isolated to page 1 and its new Mayo copy on page 2.
const singularPieces = value => value.replace(/\bpcs\b/g, 'pc');
const selectedEventItems = mayo => eventItems.map(original => {
  const item = { ...original };
  if (item.choices) item.choices = item.choices.map(singularPieces);
  if (item.portions) item.portions = item.portions.map(singularPieces);
  if (item.id === 'parade') return {
    ...item,
    choices: item.choices.map(choice => choice === 'Tempe lada hitam' ? 'Lada hitam' : choice === 'Tempe kecombrang' ? 'Kecombrang' : choice)
  };
  if (item.id === 'katsu') return {
    ...item, portions: ['3 pc ready to eat'],
    choices: mayo ? [item.choices[0], 'Saus mayo', ...item.choices.slice(1)] : [...item.choices]
  };
  return item;
});

export function renderMaskotRevised() {
  return renderMaskotEvent({ items: selectedEventItems(false), includeFooter: false });
}
export function renderMaskotMayo() {
  return renderMaskotEvent({ items: selectedEventItems(true), includeFooter: false });
}

// Flavours apply to the Maskot variants only. The Album poster remains unchanged.
const chipFlavours = ['Original','BBQ','Cheese','Rendang','Kaffir Lime Leaves','Balado'];
function dishIcon(id) {
  const icons = {
    parade: '<path d="M6 25h36c-1 12-8 17-18 17S7 37 6 25Z"/><path d="M10 25c0-8 5-13 14-13s14 5 14 13M17 21l2-3m6 3 2-3m5 4 2-3M18 4v5m6-7v6m6-4v5"/>',
    ballen: '<circle cx="16" cy="19" r="9"/><circle cx="33" cy="20" r="9"/><circle cx="24" cy="34" r="9"/><path d="m12 16 2-2m3 8 2-2m12-5 2-2m-12 20 2-2m5 6 2-2"/>',
    katsu: '<path d="M11 12c7-7 22-6 28 3s3 20-5 24-21-1-26-9-3-13 3-18Z"/><path d="m12 17 20 17m-14-23 20 17M8 24l18 15m-10-20 2-1m9 4 2-1m-10 9 2-1"/>'
  };
  return `<svg class="em-dish-icon" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[id]}</svg>`;
}
function dish(item) {
  return `<article class="menu-item em-dish em-${item.id}" data-item="${item.id}"><div class="em-dish-heading">${dishIcon(item.id)}<h3>${esc(item.name)}</h3>${price(item.price)}</div><div class="item-copy">${eventDetails(item)}</div></article>`;
}

export function renderMaskotEvent({ items = eventItems, includeFooter = true } = {}) {
  return `
    <div class="em-rays" aria-hidden="true"></div><div class="em-dots" aria-hidden="true"></div>
    <img class="em-leaves em-leaves-top" src="assets/art/botanical-cluster.png" alt="" aria-hidden="true">
    <img class="em-leaves em-leaves-bottom" src="assets/art/botanical-cluster.png" alt="" aria-hidden="true">
    <div class="poster-content em-content">
      <header class="em-header">
        <div class="em-heading">${logo()}<p class="em-brand-title">Sweet Times</p><h1 class="em-event">${esc(eventName)}</h1>
          <div class="em-topic-lockup"><i class="em-topic-leaf" aria-hidden="true"></i><p class="em-topic">${esc(eventTitle)}</p><i class="em-topic-leaf" aria-hidden="true"></i></div>
        </div>
        <div class="em-mascot-stage">${mascot('sun','em-mascot')}<i class="em-shadow" aria-hidden="true"></i></div>
        ${halalLogo()}
      </header>
      <section class="em-menu" aria-label="Menu tempe">${items.map(dish).join('')}</section>
      <section class="em-chips" aria-label="Tempe chips"><div class="em-chips-title"><h2>Tempe<br>Chips</h2></div><div class="em-chips-main">${eventPriceList(chipOffers)}</div><p class="em-chip-variants"><strong>Varian:</strong><span>${chipFlavours.slice(0,4).map(esc).join(" · ")}<br>${chipFlavours.slice(4).map(esc).join(" · ")}</span></p></section>
      <section class="em-fresh" aria-label="Tempe higienis"><h2>Tempe<br>Higienis</h2>${eventPriceList(freshOffers)}</section>
      ${includeFooter ? '<footer class="em-footer"><small>Harga dalam ribuan rupiah</small></footer>' : ''}
    </div>`;
}
