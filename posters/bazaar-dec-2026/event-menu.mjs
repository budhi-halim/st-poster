import { esc, price, brand } from '../core.mjs';
import { brandIcon } from '../icons.mjs';

// Corrected event menu supplied by Sweet Times on 29 November 2026.
// This data belongs only to Maskot and Album. The other eight designs retain
// their earlier menu until the owner explicitly asks to update them.
export const eventName = 'HUT Paroki Kosambi Baru';
export const eventTitle = 'All About Tempe';
export const eventItems = [
  { id:'parade', name:'Paket Nasi Parade Tempe', price:25, description:'(Nasi + 2 lauk tempe)', choiceLabel:'Pilihan lauk:', choices:['4 pcs ballen','1 pcs katsu','Tempe lada hitam','Tempe kecombrang'], image:'parade-tempe-event' },
  { id:'ballen', name:'Tempeballen + Cheese Dip', price:25, portions:['10 pcs ready to eat','12 pcs frozen'], image:'tempeballen' },
  { id:'katsu', name:'Tempe Katsu', price:25, choiceLabel:'Pilihan topping:', choices:['Saus mentai','Bumbu tabur BBQ','Bumbu tabur Balado'], image:'tempe-katsu-event' }
];
export const chipOffers = [{label:'1 pack',price:18},{label:'2 pack',price:35},{label:'3 pack',price:50}];
export const freshOffers = [{label:'Reguler',price:12.5},{label:'GMO Free',price:14}];
export function eventChoices(item, extra='') {
  if (!item.choices) return '';
  return `<div class="event-options ${esc(extra)}"><p class="event-choice-label">${esc(item.choiceLabel)}</p><ul>${item.choices.map(choice=>`<li>${esc(choice)}</li>`).join('')}</ul></div>`;
}
export function eventDetails(item, extra='') {
  return `${item.description?`<p class="event-description">${esc(item.description)}</p>`:''}${item.portions?`<p class="event-portions">${item.portions.map(esc).join('<span class="event-portion-divider"> / </span>')}</p>`:''}${eventChoices(item,extra)}`;
}
export function eventPriceList(offers, extra='') {
  return `<dl class="event-price-list ${esc(extra)}">${offers.map(offer=>`<div><dt>${esc(offer.label)}</dt><dd>${price(offer.price)}</dd></div>`).join('')}</dl>`;
}
export function halalLogo(extra='') { return `<img class="event-halal ${esc(extra)}" src="assets/brand/halal-indonesia-black.svg" alt="Halal Indonesia">`; }
export function eventShop(extra='') { return `<a class="event-shop ${esc(extra)}" href="${brand.shopeeUrl}" aria-label="Shopee ${brand.instagram}">${brandIcon('shopee')}<span>${brand.instagram}</span></a>`; }
