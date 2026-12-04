import { designsA } from './bazaar-dec-2026/designs-a.mjs';
import { designsB } from './bazaar-dec-2026/designs-b.mjs';
import { renderMaskotEvent, renderMaskotRevised, renderMaskotMayo } from './bazaar-dec-2026/maskot-event.mjs';
import { christmasDesigns } from './christmas-tag/designs.mjs';
import { halalDesigns } from './halal-poster/designs.mjs';

const maskotVariants = [
  { id:'maskot-2', name:'Maskot — Sorotan', hasPhoto:false,
    description:'Parade Tempe menjadi kolom utama; Ballen dan Katsu bertumpuk di samping.', render:renderMaskotEvent },
  { id:'maskot-3', name:'Maskot — Kartu', hasPhoto:false,
    description:'Parade Tempe selebar poster, Ballen dan Katsu berjajar sebagai dua kartu.', render:renderMaskotEvent }
];
const mayoDesign = {
  id: 'maskot-mayo', name: 'Maskot — Mayo', hasPhoto: false,
  description: 'Salinan desain Maskot dengan tambahan Saus mayo untuk Tempe Katsu.',
  render: renderMaskotMayo
};
const allDesigns = [...designsA, ...designsB, ...maskotVariants, mayoDesign];
const selectedIds = ['maskot', 'maskot-mayo', 'maskot-2', 'maskot-3', 'album'];
export const designs = [
  ...selectedIds.map(id => {
    const design = allDesigns.find(design => design.id === id);
    return id === 'maskot' ? { ...design, render: renderMaskotRevised } : design;
  }),
  ...allDesigns.filter(design => !selectedIds.includes(design.id))
];
// Page IDs are scoped to their project, so another collection can reuse a name.
export const collections = new Map([['bazaar-dec-2026', designs], ['christmas-tag', christmasDesigns], ['halal-poster', halalDesigns]]);
export const projects = [{
  id: 'halal-poster',
  title: 'Halal Poster',
  description: 'Poster sertifikasi halal Sweet Times dengan tiga kode QR sertifikat.',
  summary: 'Sertifikasi halal Sweet Times · A4 · 6 desain',
  created: '2026-12-04',
  format: {name:'A4', widthMm:210, heightMm:297, marginMm:4, dpi:300},
  margins: {defaultMm:4, maxMm:10, validationMm:[0,1,5,10]},
  prebuiltPngPages: [],
  pdfPackaging: 'project-margins',
  stylesheets: ['styles/halal-poster.css','styles/halal-nature.css','styles/halal-classic.css','styles/halal-modern.css'],
  contentNote: 'Klasik berada di halaman 1, diikuti tiga level ukuran logo. Alam dan Persik Modern berada di halaman 5–6. Semua desain memuat logo Sweet Times, logo Halal Indonesia, serta ketiga kode QR dan nomor sertifikat.',
  assetNote: 'Logo Sweet Times dan vektor Halal Indonesia yang sudah ada. Tiga gambar QR asli dari pemilik; nomor sertifikat telah dicocokkan dengan isi QR. Ornamen berupa vektor dan CSS.',
  pages: halalDesigns.map(({id,name,description,hasPhoto})=>({id,name,description,hasPhoto}))
}, {
  id: 'christmas-tag',
  title: 'Christmas Tag',
  description: 'Empat variasi logo Holly Arch di awal, diikuti lima desain tag Natal lainnya.',
  summary: 'Christmas gift tags · 5 × 7 cm · 9 halaman',
  created: '2026-12-01',
  format: {name:'Gift tag', widthMm:50, heightMm:70, marginMm:2, dpi:300},
  margins: {defaultMm:2, maxMm:3, validationMm:[0,1,3]},
  prebuiltPngPages: 'all',
  minTypePt: 7.5,
  stylesheets: ['styles/christmas-tag.css'],
  contentNote: 'Halaman 1–4 adalah Holly Arch (semula desain 4) dengan variasi ukuran dan posisi logo Sweet Times. Teks dan komposisi tetap. Lima desain lainnya berada di halaman 5–9 tanpa perubahan.',
  assetNote: 'Ilustrasi dekoratif dibuat dengan AI. Tipografi dan simbol penyimpanan dirender terpisah agar tetap tajam saat dicetak.',
  pages: christmasDesigns.map(({id,name,description,hasPhoto})=>({id,name,description,hasPhoto}))
}, {
  id: 'bazaar-dec-2026',
  title: 'Bazaar Dec 2026',
  description: 'Menu Sweet Times untuk Bazaar Desember 2026.',
  summary: 'Menu Sweet Times · A4 · 13 desain',
  created: '2026-11-28',
  format: {widthMm:210, heightMm:297, marginMm:4, dpi:300},
  stylesheets: ['styles/designs-a.css','styles/designs-b.css','styles/maskot-event.css','styles/maskot-layouts.css','styles/album-event.css'],
  contentNote: 'Halaman 1 adalah Maskot revisi. Halaman 2 adalah salinannya dengan tambahan Saus mayo. Sebelas desain lainnya digeser ke halaman 3–13 tanpa perubahan.',
  assetNote: 'Logo dan maskot asli Sweet Times. Ilustrasi dekoratif dibuat dengan AI. Visual makanan dibuat dengan AI dari deskripsi menu; keripik dan tempe menggunakan foto Sweet Times sebagai referensi.',
  pages: designs.map(({id, name, description, hasPhoto})=>({id,name,description,hasPhoto}))
}];

export function getProject(id) { return projects.find(project=>project.id===id); }
export function renderPage(projectId, pageId) {
  const project = getProject(projectId);
  if (!project || !project.pages.some(page=>page.id===pageId)) throw new Error('Halaman poster tidak ditemukan.');
  const design = collections.get(projectId)?.find(page=>page.id===pageId);
  if (!design) throw new Error('Desain poster tidak tersedia.');
  return design.render();
}
