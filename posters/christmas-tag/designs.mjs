// The user's reference copy is deliberately unchanged across every tag.
export const christmasCopy = Object.freeze({
  main: 'The Christmas wreath and stars are crafted from Sweet Times fresh tempeh.',
  refrigeration: 'Keep refrigerated.',
  freshness: 'Best consumed within one week.',
  closing: 'Enjoy your Sweet Times'
});

const mainLines = {
  reference: [
    'The Christmas wreath and stars',
    'are crafted from',
    '<span class="ct-brand">Sweet Times</span> fresh tempeh.'
  ],
  standard: [
    'The Christmas wreath',
    'and stars are crafted from',
    '<span class="ct-brand">Sweet Times</span> fresh tempeh.'
  ],
  ribbon: [
    'The Christmas wreath',
    'and stars are crafted',
    'from <span class="ct-brand">Sweet Times</span>',
    'fresh tempeh.'
  ]
};

// These simple storage symbols remain vector paths in the print PDF.
const storageDivider = () => `<svg class="ct-divider" viewBox="0 0 200 28" fill="none" aria-hidden="true" focusable="false">
  <g stroke="currentColor" stroke-width="1.05" stroke-linecap="round" stroke-linejoin="round">
    <path d="M0 14H65 M135 14H200"/>
    <path d="M88 2V26 M77.61 8L98.39 20 M77.61 20L98.39 8 M84.5 4.5L88 8L91.5 4.5 M84.5 23.5L88 20L91.5 23.5 M78.03 12.28L82.81 11L81.53 6.22 M94.47 21.78L93.19 17L97.97 15.72 M78.03 15.72L82.81 17L81.53 21.78 M94.47 6.22L93.19 11L97.97 12.28"/>
    <rect x="108" y="1.5" width="15" height="25" rx="2"/>
    <path d="M108 11H123 M111 5V8 M111 14V19"/>
  </g>
</svg>`;

function renderTag(id, lines = 'standard') {
  return `<article class="ct-tag ct-${id}">
    <img class="ct-background" src="assets/christmas-tag/${id}.jpg" alt="" aria-hidden="true" decoding="sync">
    <p class="ct-main" data-copy="main">${mainLines[lines].map(line => `<span class="ct-line">${line}</span>`).join(' ')}</p>
    ${storageDivider()}
    <p class="ct-care" data-copy="care"><span class="ct-line">${christmasCopy.refrigeration}</span> <span class="ct-line">${christmasCopy.freshness}</span></p>
    <p class="ct-closing" data-copy="closing">${christmasCopy.closing}</p>
  </article>`;
}

export const christmasDesigns = [
  // Original design 4 comes first. Each variation adds only an absolutely
  // positioned logo to the identical Holly Arch markup and background.
  ...[
    { id: 'holly-arch', label: 'A', widthMm: 20, centerY: 18.5, position: 'atas' },
    { id: 'holly-arch-logo-b', label: 'B', widthMm: 24, centerY: 18.5, position: 'atas' },
    { id: 'holly-arch-logo-c', label: 'C', widthMm: 20, centerY: 21.5, position: 'bawah' },
    { id: 'holly-arch-logo-d', label: 'D', widthMm: 24, centerY: 21.5, position: 'bawah' }
  ].map(({ id, label, widthMm, centerY, position }) => ({
    id, name: `Holly Arch — Logo ${label}`, hasPhoto: false,
    description: `Logo Sweet Times ${widthMm} mm, posisi ${position}, rata tengah. Komposisi Holly Arch tetap.`,
    render: () => renderTag('holly-arch').replace('</article>',
      `<span class="ct-logo" style="--ct-logo-width:${widthMm}mm;--ct-logo-y:${centerY}%"><img src="assets/brand/logo.png" width="2048" height="1228" alt="Sweet Times" decoding="sync"></span></article>`)
  })),
  {
    id: 'reference-botanical', name: 'Botanical Reference', hasPhoto: false,
    description: 'Rekreasi referensi: dedaunan di tepi, kertas krem, huruf hijau dan aksen emas.',
    render: () => renderTag('reference-botanical', 'reference')
  },
  {
    id: 'wreath-seal', name: 'Wreath Seal', hasPhoto: false,
    description: 'Lingkar pinus kecil dan tipografi serif yang tenang pada bidang krem.',
    render: () => renderTag('wreath-seal')
  },
  {
    id: 'nordic-stars', name: 'Nordic Stars', hasPhoto: false,
    description: 'Bintang gantung emas dengan teks rata kiri dan aksen pinus kecil.',
    render: () => renderTag('nordic-stars')
  },
  {
    id: 'ribbon-corner', name: 'Ribbon Corner', hasPhoto: false,
    description: 'Pita merah anggur yang ramping dengan susunan teks editorial rata kiri.',
    render: () => renderTag('ribbon-corner', 'ribbon')
  },
  {
    id: 'midnight-star', name: 'Midnight Star', hasPhoto: false,
    description: 'Latar hijau pinus gelap, satu bintang emas, dan huruf berwarna gading.',
    render: () => renderTag('midnight-star')
  }
];
