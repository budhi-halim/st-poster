import { getProject, renderPage } from './registry.mjs';
import { esc } from './core.mjs';
import { getMarginConfig, normalizeMargin } from './margins.mjs';

window.__POSTER_READY__ = false;
window.__POSTER_ERROR__ = null;
try {
  const params = new URLSearchParams(location.search);
  const projectId = params.get('project') || 'bazaar-dec-2026';
  const project = getProject(projectId);
  if (!project) throw new Error('Proyek poster tidak ditemukan.');
  await Promise.all((project.stylesheets || []).map(href => new Promise((resolve, reject) => {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = href;
    link.onload = resolve;
    link.onerror = () => reject(new Error(`Stylesheet could not load: ${href}`));
    document.head.append(link);
  })));
  const pageId = params.get('page') || project.pages[0].id;
  const pages = pageId === 'all' ? project.pages : [project.pages.find(page=>page.id===pageId)].filter(Boolean);
  if (!pages.length) throw new Error('Halaman poster tidak ditemukan.');
  const marginConfig = getMarginConfig(project);
  const allMargins = ['all', 'custom'].includes(params.get('margin'));
  const margins = params.get('margin') === 'custom' ? marginConfig.bundleValues : allMargins ? marginConfig.values : [normalizeMargin(params.get('margin'), 0, project)];
  const { widthMm, heightMm } = project.format;
  const pageStyle = document.createElement('style');
  pageStyle.textContent = `@page{size:${widthMm}mm ${heightMm}mm;margin:0}@media print{html,body{width:${widthMm}mm;height:${allMargins || pages.length > 1 ? 'auto' : `${heightMm}mm`}}}`;
  document.head.append(pageStyle);
  for (const page of pages) {
  for (const marginMm of margins) {
  const sheet = document.createElement('article');
  sheet.className = 'sheet';
  sheet.dataset.project = projectId;
  sheet.dataset.margin = marginMm > 0 ? 'print' : 'none';
  sheet.dataset.marginMm = String(marginMm);
  sheet.setAttribute('aria-label', `${project.title} — ${page.name}`);
  sheet.style.setProperty('--page-width',`${widthMm}mm`);
  sheet.style.setProperty('--page-height',`${heightMm}mm`);
  sheet.style.setProperty('--print-margin',`${marginMm}mm`);
  // New Mayo variation inherits the original Maskot appearance without
  // affecting any existing design class or other page.
  const extraClass = projectId === 'bazaar-dec-2026' && page.id === 'maskot-mayo' ? ' design-maskot' : '';
  sheet.innerHTML = `<div class="artwork design-${esc(page.id)}${extraClass}">${renderPage(projectId,page.id)}</div>`;
  document.getElementById('poster').append(sheet);
  }
  }
  document.title = `${pages.length > 1 ? 'All pages' : pages[0].name} — ${project.title} — Sweet Times`;
  await document.fonts.ready;
  await Promise.all([...document.images].map(image=>image.decode()));
  // Font/display settlement is explicit so previews and exports use the same layout.
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  window.__POSTER_READY__ = true;
  window.parent?.postMessage({type:'sweet-times-poster-ready',page:pageId,margin:margins[0]},location.origin==='null'?'*':location.origin);
} catch (error) {
  window.__POSTER_ERROR__ = error.message;
  document.getElementById('poster').innerHTML=`<div class="poster-error">${esc(error.message)}</div>`;
  console.error(error);
}
