// Original QR files supplied by the owner. Each decoded BPJPH URL contains
// the certificate number listed here; preserve the entire square and quiet zone.
export const halalCertificates = Object.freeze([
  { suffix: '524', id: 'ID31110019371010524' },
  { suffix: '825', id: 'ID31410025626320825' },
  { suffix: '826', id: 'ID31110079383030826' }
]);

const botanicalSprig = position => `<svg class="hp-sprig hp-sprig--${position}" viewBox="0 0 240 420" fill="none" aria-hidden="true" focusable="false">
  <path class="hp-stem" d="M38 413C77 329 154 226 172 27"/>
  <g class="hp-leaves">
    <path d="M80 332C19 337 0 294 8 254C56 251 91 282 80 332Z"/>
    <path d="M104 290C108 228 156 202 202 211C205 256 166 295 104 290Z"/>
    <path d="M130 234C67 231 45 187 55 145C108 151 140 188 130 234Z"/>
    <path d="M151 174C155 119 190 92 230 98C232 143 199 176 151 174Z"/>
    <path d="M166 115C112 109 88 69 100 31C146 37 173 73 166 115Z"/>
    <path d="M171 57C156 27 168 7 190 2C205 28 199 48 171 57Z"/>
  </g>
  <g class="hp-veins">
    <path d="M80 332L22 269M104 290L188 226M130 234L69 162M151 174L218 112M166 115L112 46M171 57L187 15"/>
  </g>
  <g class="hp-seeds"><ellipse cx="70" cy="365" rx="13" ry="22" transform="rotate(39 70 365)"/><ellipse cx="92" cy="347" rx="10" ry="18" transform="rotate(48 92 347)"/></g>
</svg>`;

const certificateCards = () => halalCertificates.map(({ suffix, id }) => {
  const href = `https://bpjph.halal.go.id/sertifikat/sertifikat?pagination%5Bpage%5D=1&amp;pagination%5BperPage%5D=1000&amp;filter%5BNoSertifikat%5D=${id}`;
  return `<figure class="hp-qr-card" data-certificate="${id}">
    <a href="${href}" aria-label="Sertifikat halal ${id}" target="_blank" rel="noopener noreferrer"><img class="hp-qr-image" src="assets/halal-poster/${suffix}.webp" width="1600" height="1600" alt="QR sertifikat halal ${id}" decoding="sync"></a>
    <figcaption>${id}</figcaption>
  </figure>`;
}).join('');

function renderHalal(theme, logoLevel) {
  const variantClass = logoLevel ? ` hp-classic--level-${logoLevel.level}` : '';
  const logoSizes = logoLevel ? ` style="--hp-classic-brand-width:${logoLevel.brandWidthMm}mm;--hp-classic-halal-height:${logoLevel.halalHeightMm}mm"` : '';
  return `<article class="hp-poster hp-${theme}${variantClass}"${logoSizes}>
    <div class="hp-decoration" aria-hidden="true">${['tl','tr','bl','br'].map(botanicalSprig).join('')}</div>
    <div class="hp-layout">
      <div class="hp-brand"><img src="assets/brand/logo.png" width="2048" height="1228" alt="Sweet Times" decoding="sync"></div>
      <header class="hp-heading"><h1><span>BERSERTIFIKAT</span> <strong>HALAL</strong></h1></header>
      <div class="hp-cert-mark"><img src="assets/brand/halal-indonesia-black.svg" width="657" height="1175" alt="Halal Indonesia" decoding="sync"></div>
      <section class="hp-certificates" aria-label="Tiga sertifikat halal Sweet Times">
        <div class="hp-certificates-heading"><h2>Sertifikat Halal</h2><p>Pindai untuk verifikasi</p></div>
        <div class="hp-qr-grid">${certificateCards()}</div>
      </section>
    </div>
  </article>`;
}

// Visible Sweet Times width and complete Halal mark height, in millimetres.
// Levels only change the two logos; the original composition remains page 1.
export const classicLogoLevels = Object.freeze([
  { level: 1, brandWidthMm: 100, halalHeightMm: 90 },
  { level: 2, brandWidthMm: 84, halalHeightMm: 102 },
  { level: 3, brandWidthMm: 68, halalHeightMm: 114 }
]);

export const halalDesigns = [
  { id: 'klasik', name: 'Klasik', hasPhoto: false,
    description: 'Komposisi asli: logo Sweet Times selebar 116 mm dan logo Halal setinggi 78 mm.',
    render: () => renderHalal('classic') },
  ...classicLogoLevels.map(logoLevel => ({
    id: `klasik-level-${logoLevel.level}`, name: `Klasik — Level ${logoLevel.level}`, hasPhoto: false,
    description: `Logo Sweet Times selebar ${logoLevel.brandWidthMm} mm dan logo Halal setinggi ${logoLevel.halalHeightMm} mm.`,
    render: () => renderHalal('classic', logoLevel)
  })),
  { id: 'alam', name: 'Alam', hasPhoto: false,
    description: 'Hijau alami dengan dedaunan, bidang gading, dan kedua logo berukuran besar.',
    render: () => renderHalal('nature') },
  { id: 'persik-modern', name: 'Persik Modern', hasPhoto: false,
    description: 'Warna persik Sweet Times, bentuk grafis sederhana, dan susunan dua logo yang tegas.',
    render: () => renderHalal('modern') }
];
