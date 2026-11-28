import { designsA } from './bazaar-dec-2026/designs-a.mjs';
import { designsB } from './bazaar-dec-2026/designs-b.mjs';

export const designs = [...designsA, ...designsB];
// Page IDs are scoped to their project, so another collection can reuse a name.
export const collections = new Map([['bazaar-dec-2026', designs]]);
export const projects = [{
  id: 'bazaar-dec-2026',
  title: 'Bazaar Dec 2026',
  description: 'Sepuluh arah desain untuk menu Sweet Times. Delapan tanpa foto produk, dua dengan foto asli.',
  summary: 'Ten different directions for the Sweet Times menu, from quiet botanical layouts to bold typography.',
  created: '2026-11-28',
  format: {widthMm:210, heightMm:297, marginMm:8, dpi:300},
  contentNote: 'Menu dan harga mengikuti daftar yang disetujui pada 28 September 2026.',
  assetNote: 'Product photographs: original Sweet Times company profile. Brand assets are preserved.',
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
