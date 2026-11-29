import { designsA } from './bazaar-dec-2026/designs-a.mjs';
import { designsB } from './bazaar-dec-2026/designs-b.mjs';
import { renderMaskotEvent } from './bazaar-dec-2026/maskot-event.mjs';

const maskotVariants = [
  { id:'maskot-2', name:'Maskot — Sorotan', hasPhoto:false,
    description:'Parade Tempe menjadi kolom utama; Ballen dan Katsu bertumpuk di samping.', render:renderMaskotEvent },
  { id:'maskot-3', name:'Maskot — Kartu', hasPhoto:false,
    description:'Parade Tempe selebar poster, Ballen dan Katsu berjajar sebagai dua kartu.', render:renderMaskotEvent }
];
const allDesigns = [...designsA, ...designsB, ...maskotVariants];
const selectedIds = ['maskot', 'maskot-2', 'maskot-3', 'album'];
export const designs = [
  ...selectedIds.map(id => allDesigns.find(design => design.id === id)),
  ...allDesigns.filter(design => !selectedIds.includes(design.id))
];
// Page IDs are scoped to their project, so another collection can reuse a name.
export const collections = new Map([['bazaar-dec-2026', designs]]);
export const projects = [{
  id: 'bazaar-dec-2026',
  title: 'Bazaar Dec 2026',
  description: 'Menu Sweet Times untuk Bazaar Desember 2026.',
  summary: 'Menu Sweet Times · A4 · 12 desain',
  created: '2026-11-28',
  format: {widthMm:210, heightMm:297, marginMm:8, dpi:300},
  contentNote: 'Halaman 1–3 adalah variasi Maskot dengan menu HUT Paroki Kosambi Baru. Album tetap di halaman 4. Delapan desain lainnya mempertahankan menu sebelumnya.',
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
