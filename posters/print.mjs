import { getProject, renderPage } from './registry.mjs';
import { esc } from './core.mjs';

window.__POSTER_READY__ = false;
window.__POSTER_ERROR__ = null;
try {
  const params = new URLSearchParams(location.search);
  const projectId = params.get('project') || 'bazaar-dec-2026';
  const project = getProject(projectId);
  if (!project) throw new Error('Proyek poster tidak ditemukan.');
  const pageId = params.get('page') || project.pages[0].id;
  const page = project.pages.find(page=>page.id===pageId);
  if (!page) throw new Error('Halaman poster tidak ditemukan.');
  const margin = params.get('margin') === 'print' ? 'print' : 'none';
  const { widthMm, heightMm, marginMm } = project.format;
  const pageStyle = document.createElement('style');
  pageStyle.textContent = `@page{size:${widthMm}mm ${heightMm}mm;margin:0}@media print{html,body{width:${widthMm}mm;height:${heightMm}mm}}`;
  document.head.append(pageStyle);
  const sheet = document.createElement('article');
  sheet.className = 'sheet';
  sheet.dataset.margin = margin;
  sheet.setAttribute('aria-label', `${project.title} — ${page.name}`);
  sheet.style.setProperty('--page-width',`${widthMm}mm`);
  sheet.style.setProperty('--page-height',`${heightMm}mm`);
  sheet.style.setProperty('--print-margin',`${marginMm}mm`);
  // New Mayo variation inherits the original Maskot appearance without
  // affecting any existing design class or other page.
  const extraClass = pageId === 'maskot-mayo' ? ' design-maskot' : '';
  sheet.innerHTML = `<div class="artwork design-${esc(pageId)}${extraClass}">${renderPage(projectId,pageId)}</div>`;
  document.getElementById('poster').append(sheet);
  document.title = `${page.name} — ${project.title} — Sweet Times`;
  await document.fonts.ready;
  await Promise.all([...document.images].map(image=>image.decode()));
  // Font/display settlement is explicit so previews and exports use the same layout.
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  window.__POSTER_READY__ = true;
  window.parent?.postMessage({type:'sweet-times-poster-ready',page:pageId,margin},location.origin==='null'?'*':location.origin);
} catch (error) {
  window.__POSTER_ERROR__ = error.message;
  document.getElementById('poster').innerHTML=`<div class="poster-error">${esc(error.message)}</div>`;
  console.error(error);
}
