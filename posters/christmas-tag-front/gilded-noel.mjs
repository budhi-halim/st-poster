// The owner's gold-and-evergreen reference, with selectable print lettering.
// Six variants share one illustration: three branding treatments for each greeting.
const icon = kind => kind === 'phone'
  ? '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M20.2 11.5a8.3 8.3 0 0 1-12.5 7.2L3 20l1.3-4.6a8.3 8.3 0 1 1 15.9-3.9Z"/><path d="m8.6 7.1 1.2 2.7-1.1 1c.8 1.7 2 2.9 3.8 3.8l1-1.2 2.8 1.2c-.2 1.6-1.1 2.2-2.3 2.1-3.9-.6-7-3.7-7.6-7.4-.1-1.2.7-2 2.2-2.2Z"/></svg>'
  : '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="3.5" y="3.5" width="17" height="17" rx="4.8"/><circle cx="12" cy="12" r="4"/><circle cx="17.4" cy="6.8" r=".8" fill="currentColor" stroke="none"/></svg>';

// Extend the already-painted lower edge ornaments, not the whole poster.
// Coordinates refer to the existing 1000 × 1400 JPEG. Neighboring crops
// meet at the same source coordinate. No replacement artwork is needed.
const gildedArt = 'assets/christmas-tag-front/gilded-noel.jpg';
function edgePatch(name, [x,y,w,h], [sx,sy,sw,sh]) {
  const pct = (n,d) => (n/d*100).toFixed(6)+'%';
  return `<div class="gn-edge-patch gn-edge-patch--${name}" style="left:${pct(x,1000)};top:${pct(y,1400)};width:${pct(w,1000)};height:${pct(h,1400)}"><img src="${gildedArt}" alt="" decoding="sync" style="left:${pct(-sx,sw)};top:${pct(-sy,sh)};width:${pct(1000,sw)};height:${pct(1400,sh)}"></div>`;
}
function renderEdgeBleed() {
  return `<div class="gn-edge-bleed" aria-hidden="true">
    ${edgePatch('left-side', [0,690,180,490], [38,690,142,490])}
    ${edgePatch('lower-left', [0,1180,180,220], [38,1180,142,175])}
    ${edgePatch('lower-ribbon', [180,1180,330,220], [180,1180,330,175])}
    <div class="gn-edge-right">
      ${edgePatch('lower-right-inner', [710,1180,110,220], [710,1180,110,175])}
      ${edgePatch('lower-right', [820,1180,180,220], [820,1180,140,175])}
    </div>
  </div>`;
}

function renderGildedNoel(branding, newYearOnly = false) {
  const withLogo = branding === 'full';
  const withTempe = branding === 'tempe';
  const suffix = (withLogo ? 'logo' : withTempe ? 'tempe' : 'greeting') + (newYearOnly ? '-new-year' : '');
  return `<article class="ctf-tag ctf-gilded-noel${withTempe ? ' ctf-gilded-noel--tempe' : withLogo ? '' : ' ctf-gilded-noel--no-logo'}${newYearOnly ? ' ctf-gilded-noel--new-year' : ''}">
    <img class="ctf-background" src="assets/christmas-tag-front/gilded-noel.jpg" alt="" aria-hidden="true" decoding="sync">
    ${renderEdgeBleed()}
    ${withLogo ? "<div class=\"ctf-brand-wrap\"><span class=\"ctf-brand\"><img src=\"assets/brand/logo.png\" width=\"2048\" height=\"1228\" alt=\"Sweet Times\" decoding=\"sync\"></span></div>" : withTempe ? "<div class=\"gn-tempe-brand\" role=\"img\" aria-label=\"TEMPE Sweet Times\"><span class=\"gn-tempe-ribbon\" aria-hidden=\"true\"><img src=\"assets/brand/logo.png\" width=\"2048\" height=\"1228\" alt=\"\" decoding=\"sync\"></span><span class=\"gn-tempe-name\" aria-hidden=\"true\">Sweet Times</span></div>" : ''}
    <h1 class="gn-greeting" data-copy="greeting">${newYearOnly ? '<span class="gn-happy">Happy</span> <span class="gn-year">New Year</span>' : '<span class="gn-merry">Merry</span> <span class="gn-christmas">Christmas</span> <span class="gn-ampersand">&amp;</span> <span class="gn-new-year">Happy New Year</span>'}</h1>
    <svg class="gn-flourish" viewBox="0 0 180 70" aria-hidden="true" focusable="false"><defs><linearGradient id="gn-gold-${suffix}" x1="0" x2="1" y1="0" y2=".2"><stop stop-color="#9e6b08"/><stop offset=".32" stop-color="#ecc864"/><stop offset=".57" stop-color="#b77e0c"/><stop offset=".8" stop-color="#f7d979"/><stop offset="1" stop-color="#c69218"/></linearGradient></defs><path fill="url(#gn-gold-${suffix})" d="M1 40C42 19 94-5 135 8c27 9 40 27 35 44-5 16-25 21-37 11-8-7-7-18 1-22 9-5 18 3 14 10-2 3-6 4-9 2 1 6 10 8 16 2 9-11-1-25-18-30C100 12 49 23 1 40Z"/></svg>
    <div class="ctf-writing" aria-label="Gift recipient and sender">
      <p class="ctf-write-row"><span>To:</span><span class="ctf-write-line" aria-hidden="true"></span></p>
      <p class="ctf-write-row"><span>From:</span><span class="ctf-write-line" aria-hidden="true"></span></p>
    </div>
    ${withLogo || withTempe ? `<footer class="ctf-contacts">
      <a class="ctf-contact-line" href="https://wa.me/6285216948899">${icon('phone')}<span>0852-1694-8899</span></a>
      <a class="ctf-contact-line" href="https://www.instagram.com/sweettimes.tempe/">${icon('instagram')}<span>sweettimes.tempe</span></a>
    </footer>` : ''}
  </article>`;
}

export const gildedNoelDesigns = [
  { id: 'gilded-noel', name: 'Gilded Noel — With Logo', hasPhoto: false,
    description: 'Mengikuti referensi emas dan pinus dengan lampu hangat, ornamen merah, logo Sweet Times asli, dan kontak yang lebih besar.',
    render: () => renderGildedNoel('full') },
  { id: 'gilded-noel-tempe', name: 'Gilded Noel — TEMPE Sweet Times', hasPhoto: false,
    description: 'Pita TEMPE asli dari logo lengkap, dengan Sweet Times dalam font Playlist Script dari situs resmi.',
    render: () => renderGildedNoel('tempe') },
  { id: 'gilded-noel-no-logo', name: 'Gilded Noel — Without Logo', hasPhoto: false,
    description: 'Variasi referensi tanpa logo; ucapan diperbesar dan digeser ke atas untuk mengisi ruang dengan seimbang.',
    render: () => renderGildedNoel('none') },
  { id: 'gilded-noel-new-year', name: 'Gilded Noel — With Logo — Happy New Year', hasPhoto: false,
    description: 'Ilustrasi dan logo asli yang sama, dengan ucapan Happy New Year saja dalam dua baris.',
    render: () => renderGildedNoel('full', true) },
  { id: 'gilded-noel-tempe-new-year', name: 'Gilded Noel — TEMPE Sweet Times — Happy New Year', hasPhoto: false,
    description: 'Pita TEMPE dan Sweet Times yang diperkecil, dengan ucapan Happy New Year saja.',
    render: () => renderGildedNoel('tempe', true) },
  { id: 'gilded-noel-no-logo-new-year', name: 'Gilded Noel — Without Logo — Happy New Year', hasPhoto: false,
    description: 'Variasi tanpa logo dengan ucapan Happy New Year saja yang diperbesar dan diseimbangkan.',
    render: () => renderGildedNoel('none', true) }
];
