// Shared New Year artwork and original Sweet Times brand treatments. All copy remains live.
const icon = kind => kind === 'phone'
  ? '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M20.2 11.5a8.3 8.3 0 0 1-12.5 7.2L3 20l1.3-4.6a8.3 8.3 0 1 1 15.9-3.9Z"/><path d="m8.6 7.1 1.2 2.7-1.1 1c.8 1.7 2 2.9 3.8 3.8l1-1.2 2.8 1.2c-.2 1.6-1.1 2.2-2.3 2.1-3.9-.6-7-3.7-7.6-7.4-.1-1.2.7-2 2.2-2.2Z"/></svg>'
  : '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="3.5" y="3.5" width="17" height="17" rx="4.8"/><circle cx="12" cy="12" r="4"/><circle cx="17.4" cy="6.8" r=".8" fill="currentColor" stroke="none"/></svg>';
function renderRoyal(branding) {
  const withLogo = branding === 'full';
  const withTempe = branding === 'tempe';
  return `<article class="ctf-tag ctf-royal-new-year${withTempe ? ' ctf-royal-new-year--tempe' : withLogo ? '' : ' ctf-royal-new-year--no-logo'}">
    <img class="ctf-background" src="assets/christmas-tag-front/royal-new-year.svg" alt="" aria-hidden="true" decoding="sync">
    ${withLogo ? "<div class=\"ctf-brand-wrap\"><span class=\"ctf-brand\"><img src=\"assets/brand/logo.png\" width=\"2048\" height=\"1228\" alt=\"Sweet Times\" decoding=\"sync\"></span></div>" : withTempe ? "<div class=\"gn-tempe-brand\" role=\"img\" aria-label=\"TEMPE Sweet Times\"><span class=\"gn-tempe-ribbon\" aria-hidden=\"true\"><img src=\"assets/brand/logo.png\" width=\"2048\" height=\"1228\" alt=\"\" decoding=\"sync\"></span><span class=\"gn-tempe-name\" aria-hidden=\"true\">Sweet Times</span></div>" : ''}
    <h1 class="rn-greeting" data-copy="greeting"><span class="rn-happy">Happy</span> <span class="rn-year">New Year</span></h1>
    <svg class="rn-swash" viewBox="0 0 600 35" aria-hidden="true" focusable="false"><path d="M4 31Q280 -16 595 24Q302 0 4 31Z" fill="#cc912c"/></svg>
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
export const royalNewYearDesigns = [
  { id:'royal-new-year', name:'Royal New Year — With Logo', hasPhoto:false, description:'Pita biru dan emas, kembang api, bintang, serta logo Sweet Times asli; tanpa ornamen Natal.', render:()=>renderRoyal('full') },
  { id:'royal-new-year-tempe', name:'Royal New Year — TEMPE Sweet Times', hasPhoto:false, description:'Desain Tahun Baru biru-emas dengan pita TEMPE asli dan tulisan Sweet Times.', render:()=>renderRoyal('tempe') },
  { id:'royal-new-year-no-logo', name:'Royal New Year — Without Logo', hasPhoto:false, description:'Desain Tahun Baru biru-emas tanpa logo, dengan ucapan yang diseimbangkan.', render:()=>renderRoyal('none') }
];
