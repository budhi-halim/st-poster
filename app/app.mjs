import { projects, getProject } from '../posters/registry.mjs';
import { esc } from '../posters/core.mjs';
import { assetUrl, downloadSelection } from './download.mjs';

const $=selector=>document.querySelector(selector);
const main=$('#main');
const dialog=$('#download-dialog');
const icons={
  arrow:'<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6"/></svg>',
  download:'<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 3v12m-4-4 4 4 4-4M4 16v4h16v-4"/></svg>',
  back:'<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m14 6-6 6 6 6"/></svg>',
  next:'<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m10 6 6 6-6 6"/></svg>',
  grid:'<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z"/></svg>',
  expand:'<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5"/></svg>'
};
let persistedMargin='print';
try{persistedMargin=localStorage.getItem('sweet-times-poster-margin')==='none'?'none':'print';}catch{}
let margin=persistedMargin;
let zoom='fit';
let resizeObserver;
let downloadState;
let downloadAbort;
let previewToken=0;
let lastDialogFocus;
let toastTimeout;

function formatName(project){const f=project.format;return f.name||((f.widthMm===210&&f.heightMm===297)?'A4':`${f.widthMm} × ${f.heightMm} mm`);}
function pixelSize(project){const f=project.format;return `${Math.round(f.widthMm/25.4*f.dpi)} × ${Math.round(f.heightMm/25.4*f.dpi)} px · ${f.dpi} DPI`;}
function marginHint(project){return margin==='print'?`${project.format.marginMm} mm · included in ${formatName(project)}`:'Off · edge to edge';}
function addedDate(project){return new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'long',year:'numeric',timeZone:'Asia/Jakarta'}).format(new Date(`${project.created}T12:00:00Z`));}

function thumb(project,page,mode=margin){return `thumbnails/${project.id}/${mode}/${page.id}.webp`;}
function route(){const p=new URLSearchParams(location.search);return {project:getProject(p.get('project')),page:p.get('page'),margin:p.get('margin')};}
function urlFor(project,page,mode=margin){const url=new URL(location.href);url.search='';url.hash='';if(project){url.searchParams.set('project',project.id);if(page)url.searchParams.set('page',page.id);url.searchParams.set('margin',mode);}return url.pathname+url.search;}
function go(project,page,{replace=false}={}){
  const previous=document.activeElement;
  const focusedId=previous?.id;
  const focusedPage=previous?.dataset?.pageButton;
  (replace?history.replaceState:history.pushState).call(history,{},'',urlFor(project,page));
  render();window.scrollTo({top:0,behavior:'instant'});
  const sameControl=focusedId?document.getElementById(focusedId):focusedPage?document.querySelector(`[data-page-button="${focusedPage}"]`):null;
  if(sameControl&&!sameControl.disabled)sameControl.focus({preventScroll:true});else main.focus({preventScroll:true});
}
function marginControl(id,compact=false,project=route().project||projects[0]){const global=id==='home-margin';return `<label class="margin-control ${compact?'compact':''}" data-margin-project="${esc(project.id)}" ${global?'data-margin-global="true"':''} for="${id}"><span><strong>Print margin</strong><small>${global?(margin==='print'?'On':'Off'):esc(marginHint(project))}</small></span><input id="${id}" type="checkbox" role="switch" data-margin-toggle ${margin==='print'?'checked':''}><span class="switch-track" aria-hidden="true"></span></label>`;}
function setMargin(value){
  margin=value;
  try{localStorage.setItem('sweet-times-poster-margin',value);}catch{}
  const r=route();
  if(r.project){const p=r.project.pages.find(p=>p.id===r.page)||r.project.pages[0];history.replaceState({},'',urlFor(r.project,p));}
  document.querySelectorAll('[data-margin-toggle]').forEach(input=>{input.checked=value==='print';const label=input.closest('.margin-control');const hint=label?.querySelector('small');const project=getProject(label?.dataset.marginProject);if(hint&&project)hint.textContent=label.dataset.marginGlobal?(margin==='print'?'On':'Off'):marginHint(project);});
  document.querySelectorAll('img[data-project][data-page]').forEach(img=>{const project=getProject(img.dataset.project),page=project?.pages.find(p=>p.id===img.dataset.page);if(page)img.src=thumb(project,page);});
  document.querySelectorAll('[data-open-project]').forEach(link=>{const project=getProject(link.dataset.openProject);const page=project?.pages.find(page=>page.id===link.dataset.openPage)||project?.pages[0];if(project&&page)link.href=urlFor(project,page);});
  if(r.project)updatePreview(r.project,r.project.pages.find(p=>p.id===r.page)||r.project.pages[0]);
  if(downloadState){downloadState.margin=value;updateDownloadSummary();}
  updateDimensions();
}
function notice(message){$('#toast').textContent=message;$('#toast').classList.add('visible');clearTimeout(toastTimeout);toastTimeout=setTimeout(()=>$('#toast').classList.remove('visible'),4500);}

function projectCard(project,index=0){
  const coverPages=[
    ...(project.pages[4]?[{page:project.pages[4],position:0}]:project.pages[1]?[{page:project.pages[1],position:0}]:[]),
    {page:project.pages[0],position:1},
    ...(project.pages[4]&&project.pages[1]?[{page:project.pages[1],position:2}]:[])
  ];
  return `<article class="project-card ${index===0?'is-featured':''}" data-project-card="${project.id}">
    <a class="project-collage" href="${urlFor(project,project.pages[0])}" data-open-project="${project.id}" aria-label="Open ${esc(project.title)}">
      <span class="project-size">${esc(formatName(project))}</span>
      <div class="collage-sheets" aria-hidden="true">${coverPages.map(({page,position})=>`<img class="cover-sheet cover-${position}" src="${thumb(project,page)}" data-project="${project.id}" data-page="${page.id}" alt="" ${position===1&&index===0?'':'loading="lazy"'}>`).join('')}</div>
      <span class="collage-caption">${project.pages.length} ${project.pages.length===1?'page':'pages'}</span>
    </a>
    <div class="project-info">
      <div class="project-meta"><span>${index===0?'Latest project':'Project'}</span><time datetime="${esc(project.created)}">${addedDate(project)}</time></div>
      <h2><a href="${urlFor(project,project.pages[0])}" data-open-project="${project.id}">${esc(project.title)}</a></h2>
      <dl class="project-facts">
        <div><dt>Pages</dt><dd>${project.pages.length}</dd></div>
        <div><dt>Paper</dt><dd>${esc(formatName(project))}<small>${project.format.widthMm} × ${project.format.heightMm} mm</small></dd></div>
        <div><dt>Files</dt><dd>PDF · PNG</dd></div>
      </dl>
      <div class="project-card-actions"><a class="button primary" href="${urlFor(project,project.pages[0])}" data-open-project="${project.id}">Open project ${icons.arrow}</a><button class="button subtle" data-download-project="${project.id}">${icons.download} Download</button></div>
    </div>
  </article>`;
}
function renderHome(){
  const orderedProjects=[...projects].sort((a,b)=>b.created.localeCompare(a.created));
  document.body.classList.remove('viewer-open');
  document.title='Projects — Sweet Times';
  main.innerHTML=`<div class="library-page">
    <header class="library-heading"><div><h1 id="projects-title">Projects</h1><p class="project-count" id="project-count" role="status" aria-live="polite">${projects.length} ${projects.length===1?'project':'projects'}</p></div></header>
    <section class="projects-section" aria-labelledby="projects-title">
      <div class="library-toolbar"><label class="search-box"><span class="sr-only">Search projects</span><svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></svg><input type="search" placeholder="Search projects" id="project-search"></label>${marginControl('home-margin',true,orderedProjects[0])}</div>
      <div id="project-grid">${orderedProjects.map(projectCard).join('')}</div>
      <p class="empty-search" hidden>No projects found.</p>
    </section>
    <footer class="library-footer"><span>© 2026 Sweet Times. All rights reserved.</span><a href="LICENSE" target="_blank" rel="noopener noreferrer">Usage terms</a></footer>
  </div>`;
  $('#project-search').addEventListener('input',event=>{
    const query=event.target.value.toLowerCase().trim();
    let shown=0;
    for(const project of projects){
      const card=document.querySelector(`[data-project-card="${project.id}"]`);
      const visible=(project.title+' '+project.created).toLowerCase().includes(query);
      card.hidden=!visible;
      if(visible)shown++;
    }
    $('.empty-search').hidden=shown>0;
    $('#project-count').textContent=`${shown} ${shown===1?'project':'projects'}`;
  });
}
function renderViewer(project,page){
  document.body.classList.add('viewer-open');
  document.title=`${page.name} — ${project.title} — Sweet Times`;
  const index=project.pages.indexOf(page);
  main.innerHTML=`<div class="viewer"><div class="project-toolbar"><a href="./" class="back-projects" data-home>${icons.back} All projects</a><span class="toolbar-divider"></span><h1>${esc(project.title)}</h1><span class="toolbar-format">${formatName(project)} · ${project.pages.length} pages</span><button class="button primary toolbar-download" data-download-project="${project.id}" data-current-page="${page.id}">${icons.download}<span>Download</span></button></div><div class="viewer-layout"><aside class="page-rail" aria-label="Project pages"><div class="rail-heading"><h2>Pages</h2><span>${project.pages.length}</span></div><div class="page-list">${project.pages.map((p,i)=>`<button class="page-tile ${p.id===page.id?'selected':''}" data-page-button="${p.id}" aria-label="View page ${i+1}: ${esc(p.name)}" ${p.id===page.id?'aria-current="page"':''}><span class="rail-thumb"><img src="${thumb(project,p)}" data-project="${project.id}" data-page="${p.id}" alt="" loading="lazy"></span><span class="rail-label"><small>${String(i+1).padStart(2,'0')}</small>${esc(p.name)}</span></button>`).join('')}</div></aside><section class="preview-section" aria-label="Poster preview"><div class="preview-topline"><span id="preview-page-label">${String(index+1).padStart(2,'0')} / ${String(project.pages.length).padStart(2,'0')}</span><span class="preview-quality">${formatName(project)}</span><button class="icon-button" id="full-screen" aria-label="Enter full screen">${icons.expand}</button></div><div class="poster-stage" id="poster-stage"><div class="poster-stage-inner"><div class="poster-paper" id="poster-paper"><img id="poster-preview" alt="${esc(page.name)} — ${esc(project.title)}" draggable="false"></div><p class="preview-error" hidden>The preview could not load. <button id="retry-preview">Try again</button></p></div></div><div class="preview-controls"><div class="page-steppers"><button class="icon-button" id="previous-page" aria-label="Previous page" ${index===0?'disabled':''}>${icons.back}</button><span>${index+1} / ${project.pages.length}</span><button class="icon-button" id="next-page" aria-label="Next page" ${index===project.pages.length-1?'disabled':''}>${icons.next}</button></div><div class="zoom-controls"><button class="icon-button" id="zoom-out" aria-label="Zoom out">−</button><button class="zoom-label" id="zoom-fit" title="Fit the poster to the viewer">Fit</button><button class="icon-button" id="zoom-in" aria-label="Zoom in">+</button></div></div></section><aside class="design-details"><div class="detail-eyebrow"><span>PAGE ${String(index+1).padStart(2,'0')}</span></div><h2>${esc(page.name)}</h2><p class="design-description">${page.hasPhoto?'Product images':'No product images'}</p><div class="details-rule"></div><section aria-labelledby="print-settings-title"><h3 id="print-settings-title">Print settings</h3>${marginControl('viewer-margin')}<dl class="dimensions"><div><dt>Paper size</dt><dd>${project.format.widthMm} × ${project.format.heightMm} mm</dd></div><div><dt>Design area</dt><dd id="design-area"></dd></div></dl></section><div class="details-rule"></div><section class="export-details"><h3>Files</h3><dl><div><dt>PDF</dt><dd>${formatName(project)} document</dd></div><div><dt>PNG</dt><dd>${pixelSize(project)}</dd></div></dl></section><button class="button primary detail-download" data-download-project="${project.id}" data-current-page="${page.id}">${icons.download} Download page</button><button class="text-button" data-download-project="${project.id}">Download multiple pages</button><details class="project-notes"><summary>Project details</summary><p>Added ${addedDate(project)}</p><p>${project.pages.length} pages · ${formatName(project)}</p><p>© 2026 Sweet Times. All rights reserved.</p><a href="LICENSE" target="_blank" rel="noopener noreferrer">Usage terms</a></details></aside></div></div>`;
  document.querySelectorAll('[data-page-button]').forEach(button=>button.addEventListener('click',()=>go(project,project.pages.find(p=>p.id===button.dataset.pageButton),{replace:true})));
  $('#previous-page').addEventListener('click',()=>index>0&&go(project,project.pages[index-1],{replace:true}));
  $('#next-page').addEventListener('click',()=>index<project.pages.length-1&&go(project,project.pages[index+1],{replace:true}));
  $('#zoom-in').addEventListener('click',()=>adjustZoom(.25));$('#zoom-out').addEventListener('click',()=>adjustZoom(-.25));$('#zoom-fit').addEventListener('click',()=>{zoom='fit';applyZoom();});
  $('#full-screen').addEventListener('click',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else if($('.preview-section').requestFullscreen)await $('.preview-section').requestFullscreen();else notice('Full screen is unavailable in this browser.');}catch{notice('Full screen is unavailable in this browser.');}});
  $('#retry-preview').addEventListener('click',()=>updatePreview(project,page,true));
  resizeObserver=new ResizeObserver(()=>applyZoom());resizeObserver.observe($('#poster-stage'));
  updateDimensions();updatePreview(project,page);applyZoom();
  requestAnimationFrame(()=>{const list=$('.page-list'),tile=$('.page-tile.selected');if(!list||!tile)return;if(getComputedStyle(list).flexDirection==='row')list.scrollLeft=Math.max(0,tile.offsetLeft-list.offsetLeft-16);else list.scrollTop=Math.max(0,tile.offsetTop-list.offsetTop-16);});
}
function updateDimensions(){const project=route().project;if(!project||!$('#design-area'))return;const m=margin==='print'?project.format.marginMm:0;$('#design-area').textContent=`${project.format.widthMm-m*2} × ${project.format.heightMm-m*2} mm`;}
function updatePreview(project,page,retry=false){
  const img=$('#poster-preview');if(!img)return;
  const token=++previewToken;$('#poster-paper').classList.add('loading');$('.preview-error').hidden=true;
  img.onload=()=>{if(token===previewToken&&img.isConnected){$('#poster-paper')?.classList.remove('loading');applyZoom();}};
  img.onerror=()=>{if(token===previewToken&&img.isConnected){$('#poster-paper')?.classList.remove('loading');const error=$('.preview-error');if(error)error.hidden=false;}};
  img.src=assetUrl(project.id,page.id,margin,'png')+(retry?`?retry=${Date.now()}`:'');
}
function fitScale(){const stage=$('#poster-stage');if(!stage)return .6;const project=route().project;const w=(project?.format.widthMm||210)*96/25.4,h=(project?.format.heightMm||297)*96/25.4;return Math.max(.2,Math.min((stage.clientWidth-64)/w,(stage.clientHeight-50)/h,1));}
function applyZoom(){const paper=$('#poster-paper');if(!paper)return;const project=route().project;const scale=zoom==='fit'?fitScale():zoom;paper.style.width=`${(project?.format.widthMm||210)*96/25.4*scale}px`;paper.style.aspectRatio=`${project?.format.widthMm||210} / ${project?.format.heightMm||297}`;$('#zoom-fit').textContent=zoom==='fit'?'Fit':`${Math.round(scale*100)}%`;$('#zoom-out').disabled=scale<=.25;$('#zoom-in').disabled=scale>=2;}
function adjustZoom(delta){const current=zoom==='fit'?fitScale():zoom;zoom=Math.max(.25,Math.min(2,Math.round((current+delta)*100)/100));applyZoom();}

function render(){
  ++previewToken;
  if(dialog.open){downloadAbort?.abort();dialog.close();}
  resizeObserver?.disconnect();
  const r=route();if(r.margin==='none'||r.margin==='print')margin=r.margin;
  if(r.project){const p=r.project.pages.find(p=>p.id===r.page)||r.project.pages[0];if(p.id!==r.page)history.replaceState({},'',urlFor(r.project,p));renderViewer(r.project,p);}else renderHome();
  bindCommon();
}
function bindCommon(){
  document.querySelectorAll('[data-open-project]').forEach(link=>link.addEventListener('click',event=>{if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;event.preventDefault();const project=getProject(link.dataset.openProject);go(project,project.pages.find(p=>p.id===link.dataset.openPage)||project.pages[0]);}));
  document.querySelectorAll('[data-home]').forEach(link=>link.addEventListener('click',event=>{if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;event.preventDefault();go();}));
  document.querySelectorAll('[data-margin-toggle]').forEach(input=>input.addEventListener('change',()=>setMargin(input.checked?'print':'none')));
  document.querySelectorAll('[data-download-project]').forEach(button=>button.addEventListener('click',()=>openDownload(getProject(button.dataset.downloadProject),button.dataset.currentPage)));
}
function openDownload(project,currentPage){
  lastDialogFocus=document.activeElement;
  downloadState={project,selected:new Set(currentPage?[currentPage]:project.pages.map(p=>p.id)),format:'pdf',packaging:'combined',margin,busy:false};
  $('#download-title').textContent=project.title;
  $('#download-body').innerHTML=`<div class="download-settings"><fieldset class="format-field"><legend>File format</legend><div class="format-options"><label><input type="radio" name="format" value="pdf" checked><span><strong>PDF</strong><small>For printing</small></span></label><label><input type="radio" name="format" value="png"><span><strong>PNG</strong><small>${project.format.dpi} DPI image</small></span></label></div></fieldset>${marginControl('download-margin',true,project)}<fieldset class="page-selection"><legend>Pages</legend><div class="selection-heading"><span id="selection-count"></span><button type="button" class="text-button" id="select-all">Select all</button><button type="button" class="text-button" id="clear-selection">Clear</button></div><div class="selection-grid">${project.pages.map((page,i)=>`<label class="selection-item"><input type="checkbox" name="pages" value="${page.id}" ${downloadState.selected.has(page.id)?'checked':''}><span class="selection-index">${String(i+1).padStart(2,'0')}</span><span>${esc(page.name)}</span>${page.hasPhoto?'<small>Images</small>':''}</label>`).join('')}</div></fieldset><fieldset class="pdf-packaging" id="pdf-packaging"><legend>PDF arrangement</legend><label><input type="radio" name="packaging" value="combined" checked><span>One PDF with multiple pages</span></label><label><input type="radio" name="packaging" value="separate"><span>One PDF per page, in a ZIP file</span></label></fieldset><p class="png-packaging" id="png-packaging" hidden>Multiple PNG pages are delivered together in a ZIP file.</p><p class="resolution-note">${formatName(project)} · ${project.format.widthMm} × ${project.format.heightMm} mm<span>PNG: ${pixelSize(project)}</span></p></div><div class="download-footer"><p id="download-status" role="status" aria-live="polite"></p><div><button type="button" class="button subtle" id="cancel-download">Cancel</button><button type="button" class="button primary" id="start-download">${icons.download}<span>Download</span></button></div></div>`;
  dialog.querySelectorAll('[name="format"]').forEach(input=>input.addEventListener('change',()=>{downloadState.format=input.value;updateDownloadSummary();}));
  dialog.querySelectorAll('[name="packaging"]').forEach(input=>input.addEventListener('change',()=>{downloadState.packaging=input.value;updateDownloadSummary();}));
  dialog.querySelectorAll('[name="pages"]').forEach(input=>input.addEventListener('change',()=>{input.checked?downloadState.selected.add(input.value):downloadState.selected.delete(input.value);updateDownloadSummary();}));
  $('#select-all').addEventListener('click',()=>{project.pages.forEach(p=>downloadState.selected.add(p.id));dialog.querySelectorAll('[name="pages"]').forEach(i=>i.checked=true);updateDownloadSummary();});
  $('#clear-selection').addEventListener('click',()=>{downloadState.selected.clear();dialog.querySelectorAll('[name="pages"]').forEach(i=>i.checked=false);updateDownloadSummary();});
  $('#download-margin').addEventListener('change',event=>setMargin(event.target.checked?'print':'none'));
  $('#cancel-download').addEventListener('click',()=>{downloadAbort?.abort();dialog.close();});
  $('#start-download').addEventListener('click',startDownload);
  updateDownloadSummary();dialog.showModal();
}
function updateDownloadSummary(){if(!downloadState)return;const {selected,format}=downloadState;$('#selection-count').textContent=`${selected.size} of ${downloadState.project.pages.length} selected`;$('#pdf-packaging').hidden=format!=='pdf'||selected.size<2;$('#png-packaging').hidden=format!=='png'||selected.size<2;$('#start-download').disabled=!selected.size||downloadState.busy;if(!downloadState.busy){$('#start-download span').textContent=selected.size?`Download ${selected.size===1?'page':`${selected.size} pages`}`:'Choose pages';$('#download-status').textContent=margin==='print'?`${downloadState.project.format.marginMm} mm equal margins · included in ${formatName(downloadState.project)}`:'Edge to edge · no added margin';}}
async function startDownload(){
  if(!downloadState||downloadState.busy||!downloadState.selected.size)return;
  const state=downloadState;state.busy=true;downloadAbort=new AbortController();
  dialog.querySelectorAll('fieldset input,fieldset button,[data-margin-toggle]').forEach(input=>input.disabled=true);updateDownloadSummary();$('#download-status').classList.remove('error');$('#start-download span').textContent='Preparing…';
  try{await downloadSelection({...state,onProgress:text=>{if(downloadState===state)$('#download-status').textContent=text;},signal:downloadAbort.signal});if(downloadState===state){$('#download-status').textContent='Your download is ready.';notice('Download ready.');}}
  catch(error){if(error.name!=='AbortError'&&downloadState===state){$('#download-status').textContent=error.message;$('#download-status').classList.add('error');}}
  finally{if(downloadState===state){state.busy=false;dialog.querySelectorAll('fieldset input,fieldset button,[data-margin-toggle]').forEach(input=>input.disabled=false);$('#start-download').disabled=!state.selected.size;$('#start-download span').textContent='Download again';}}
}
dialog.addEventListener('click',event=>{if(event.target===dialog){const box=dialog.getBoundingClientRect();if(event.clientX<box.left||event.clientX>box.right||event.clientY<box.top||event.clientY>box.bottom){downloadAbort?.abort();dialog.close();}}});
dialog.addEventListener('cancel',()=>downloadAbort?.abort());
dialog.addEventListener('close',()=>{downloadAbort?.abort();downloadState=null;lastDialogFocus?.focus();});
window.addEventListener('popstate',render);
document.addEventListener('keydown',event=>{if(dialog.open||['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName))return;const r=route();if(!r.project)return;const i=r.project.pages.findIndex(p=>p.id===r.page);if(event.key==='ArrowLeft'&&i>0){event.preventDefault();go(r.project,r.project.pages[i-1],{replace:true});}else if(event.key==='ArrowRight'&&i<r.project.pages.length-1){event.preventDefault();go(r.project,r.project.pages[i+1],{replace:true});}});
render();
