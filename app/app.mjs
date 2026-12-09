import { projects, getProject } from '../posters/registry.mjs';
import { esc } from '../posters/core.mjs';
import { normalizeMargin, marginKey } from '../posters/margins.mjs';
import { downloadSelection } from './download.mjs';
import { createViewer } from './viewer.mjs';
import { marginControls, bindMarginControls, updateMarginControls } from './margin-controls.mjs';
import { versioned } from './version.mjs';
import { createProjectMarginPreferences, formatName, formatDescription, physicalSize, pixelSize } from './project-settings.mjs';

const $=selector=>document.querySelector(selector);
const main=$('#main');
const dialog=$('#download-dialog');
const icons={
  arrow:'<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6"/></svg>',
  download:'<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 3v12m-4-4 4 4 4-4M4 16v4h16v-4"/></svg>'
};
let storage;
try { storage=localStorage; } catch {}
const marginPreferences=createProjectMarginPreferences(storage);
let margin;
let viewer;
let downloadState;
let downloadAbort;
let lastDialogFocus;
let toastTimeout;
function addedDate(project){return new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'long',year:'numeric',timeZone:'Asia/Jakarta'}).format(new Date(`${project.created}T12:00:00Z`));}
function currentMargin(project){return viewer?.project.id===project.id?margin:marginPreferences.get(project).margin;}
function thumb(project,page,mode=currentMargin(project)){return versioned(`thumbnails/${project.id}/${marginKey(mode,project)}/${page.id}.webp`);}
function route(){const p=new URLSearchParams(location.search),project=getProject(p.get('project'));return {project,page:p.get('page'),legacyProject:project&&p.get('project')!==project.id,margin:project?normalizeMargin(p.has('margin')?p.get('margin'):undefined,marginPreferences.get(project).margin,project):undefined};}
function urlFor(project,page,mode){const url=new URL(location.href);url.search='';url.hash='';if(project){url.searchParams.set('project',project.id);if(page)url.searchParams.set('page',page.id);url.searchParams.set('margin',marginKey(mode??currentMargin(project),project));}return url.pathname+url.search;}
function go(project,page,{replace=false,source='navigation'}={}){
  if(project&&viewer?.project.id===project.id){
    if(route().page!==page.id)(replace?history.replaceState:history.pushState).call(history,{},'',urlFor(project,page));
    viewer.setPage(page,{source});
    return;
  }
  (replace?history.replaceState:history.pushState).call(history,{},'',urlFor(project,page));
  render();window.scrollTo({top:0,behavior:'instant'});main.focus({preventScroll:true});
}
function marginControl(id,compact=false,project,value=currentMargin(project)){return marginControls(id,value,{compact,project});}
function syncHomeMarginControl(){
  const input=$('#home-margin');if(!input)return;
  input.checked=projects.some(project=>marginPreferences.get(project).margin>0);
  const label=input.closest('.margin-control');
  label.querySelector('strong').textContent='Print margins';
  label.querySelector('[data-margin-hint]').textContent=input.checked?'Per-project settings':'Off · edge to edge';
}
function refreshProjectLinks(projectId){
  document.querySelectorAll('img[data-project][data-page]').forEach(img=>{if(projectId&&img.dataset.project!==projectId)return;const project=getProject(img.dataset.project),page=project?.pages.find(p=>p.id===img.dataset.page);if(page)img.src=thumb(project,page);});
  document.querySelectorAll('[data-open-project]').forEach(link=>{if(projectId&&link.dataset.openProject!==projectId)return;const project=getProject(link.dataset.openProject);const page=project?.pages.find(page=>page.id===link.dataset.openPage)||project?.pages[0];if(project&&page)link.href=urlFor(project,page);});
}
function setHomeMargins(enabled){
  for(const project of projects)marginPreferences.set(project,enabled?marginPreferences.get(project).lastNonzero:0);
  refreshProjectLinks();syncHomeMarginControl();
}
function setMargin(value,project=viewer?.project||downloadState?.project){
  if(!project)return;
  const settings=marginPreferences.set(project,value);
  if(viewer?.project.id===project.id){
    margin=settings.margin;
    const r=route(),page=project.pages.find(page=>page.id===r.page)||project.pages[0];
    history.replaceState({},'',urlFor(project,page,margin));
    viewer.setMargin(margin);
  }
  refreshProjectLinks(project.id);syncHomeMarginControl();
  if(downloadState?.project.id===project.id){downloadState.margin=settings.margin;updateMarginControls(settings.margin,dialog,project);updateDownloadSummary();}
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
        <div><dt>Paper</dt><dd>${esc(formatName(project))}${formatName(project)===physicalSize(project)?'':`<small>${physicalSize(project)}</small>`}</dd></div>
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
      <div class="library-toolbar"><label class="search-box"><span class="sr-only">Search projects</span><svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></svg><input type="search" placeholder="Search projects" id="project-search"></label>${marginControls('home-margin',projects.some(project=>marginPreferences.get(project).margin>0)?1:0,{compact:true})}</div>
      <div id="project-grid">${orderedProjects.map(projectCard).join('')}</div>
      <p class="empty-search" hidden>No projects found.</p>
    </section>
    <footer class="library-footer"><span>© 2026 Sweet Times. All rights reserved.</span><a href="LICENSE" target="_blank" rel="noopener noreferrer">Usage terms</a></footer>
  </div>`;
  syncHomeMarginControl();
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
function render(){
  const r=route();
  if(dialog.open){downloadAbort?.abort();dialog.close();}
  main.querySelectorAll('dialog[open]').forEach(openDialog=>openDialog.close());
  if(r.project)margin=marginPreferences.set(r.project,r.margin).margin;
  const page=r.project?.pages.find(p=>p.id===r.page)||r.project?.pages[0];
  if(r.project&&(r.legacyProject||page.id!==r.page))history.replaceState({},'',urlFor(r.project,page,margin));
  if(r.project&&viewer?.project.id===r.project.id){
    viewer.setMargin(margin);viewer.setPage(page,{source:'history'});return;
  }
  viewer?.destroy();viewer=null;
  if(r.project){
    viewer=createViewer({main,project:r.project,page,margin,onNavigate:(next,options)=>go(r.project,next,options),onMargin:value=>setMargin(value,r.project),onNotice:notice,getPreviousMargin:()=>marginPreferences.get(r.project).lastNonzero});
  }else renderHome();
  bindCommon();
}
function bindCommon(){
  main.querySelectorAll('[data-open-project]').forEach(link=>link.addEventListener('click',event=>{if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;event.preventDefault();const project=getProject(link.dataset.openProject);go(project,project.pages.find(p=>p.id===link.dataset.openPage)||project.pages[0]);}));
  main.querySelectorAll('[data-home]').forEach(link=>link.addEventListener('click',event=>{if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;event.preventDefault();go();}));
  if(!viewer)bindMarginControls(main,value=>setHomeMargins(value>0),()=>1);
  main.querySelectorAll('[data-download-project]').forEach(button=>button.addEventListener('click',()=>openDownload(getProject(button.dataset.downloadProject),button.dataset.currentPage)));
}
function openDownload(project,currentPage){
  lastDialogFocus=document.activeElement;
  downloadState={project,selected:new Set(currentPage?[currentPage]:project.pages.map(p=>p.id)),format:'pdf',packaging:'combined',margin:currentMargin(project),busy:false};
  $('#download-title').textContent=project.title;
  $('#download-body').innerHTML=`<div class="download-settings"><fieldset class="format-field"><legend>File format</legend><div class="format-options"><label><input type="radio" name="format" value="pdf" checked><span><strong>PDF</strong><small>For printing</small></span></label><label><input type="radio" name="format" value="png"><span><strong>PNG</strong><small>${project.format.dpi} DPI image</small></span></label></div></fieldset>${marginControl('download-margin',false,project)}<fieldset class="page-selection"><legend>Pages</legend><div class="selection-heading"><span id="selection-count"></span><button type="button" class="text-button" id="select-all">Select all</button><button type="button" class="text-button" id="clear-selection">Clear</button></div><div class="selection-grid">${project.pages.map((page,i)=>`<label class="selection-item"><input type="checkbox" name="pages" value="${page.id}" ${downloadState.selected.has(page.id)?'checked':''}><span class="selection-index">${String(i+1).padStart(2,'0')}</span><span>${esc(page.name)}</span>${page.hasPhoto?'<small>Images</small>':''}</label>`).join('')}</div></fieldset><fieldset class="pdf-packaging" id="pdf-packaging"><legend>PDF arrangement</legend><label><input type="radio" name="packaging" value="combined" checked><span>One PDF with multiple pages</span></label><label><input type="radio" name="packaging" value="separate"><span>One PDF per page, in a ZIP file</span></label></fieldset><p class="png-packaging" id="png-packaging" hidden>Multiple PNG pages are delivered together in a ZIP file.</p><p class="resolution-note">${esc(formatDescription(project))}<span>PNG: ${pixelSize(project)}</span></p></div><div class="download-footer"><p id="download-status" role="status" aria-live="polite"></p><div><button type="button" class="button subtle" id="cancel-download">Cancel</button><button type="button" class="button primary" id="start-download">${icons.download}<span>Download</span></button></div></div>`;
  dialog.querySelectorAll('[name="format"]').forEach(input=>input.addEventListener('change',()=>{downloadState.format=input.value;updateDownloadSummary();}));
  dialog.querySelectorAll('[name="packaging"]').forEach(input=>input.addEventListener('change',()=>{downloadState.packaging=input.value;updateDownloadSummary();}));
  dialog.querySelectorAll('[name="pages"]').forEach(input=>input.addEventListener('change',()=>{input.checked?downloadState.selected.add(input.value):downloadState.selected.delete(input.value);updateDownloadSummary();}));
  $('#select-all').addEventListener('click',()=>{project.pages.forEach(p=>downloadState.selected.add(p.id));dialog.querySelectorAll('[name="pages"]').forEach(i=>i.checked=true);updateDownloadSummary();});
  $('#clear-selection').addEventListener('click',()=>{downloadState.selected.clear();dialog.querySelectorAll('[name="pages"]').forEach(i=>i.checked=false);updateDownloadSummary();});
  bindMarginControls($('#download-body'),value=>setMargin(value,project),()=>marginPreferences.get(project).lastNonzero,project);
  $('#cancel-download').addEventListener('click',()=>{downloadAbort?.abort();dialog.close();});
  $('#start-download').addEventListener('click',startDownload);
  updateDownloadSummary();dialog.showModal();
}
function updateDownloadSummary(){if(!downloadState)return;const {selected,format,project,margin:downloadMargin}=downloadState;$('#selection-count').textContent=`${selected.size} of ${project.pages.length} selected`;$('#pdf-packaging').hidden=format!=='pdf'||selected.size<2;$('#png-packaging').hidden=format!=='png'||selected.size<2;$('#start-download').disabled=!selected.size||downloadState.busy;if(!downloadState.busy){$('#start-download span').textContent=selected.size?`Download ${selected.size===1?'page':`${selected.size} pages`}`:'Choose pages';$('#download-status').textContent=downloadMargin>0?`${downloadMargin} mm per side · Paper stays ${physicalSize(project)}`:'Edge to edge · no added margin';}}
async function startDownload(){
  if(!downloadState||downloadState.busy||!downloadState.selected.size)return;
  const state=downloadState;state.busy=true;downloadAbort=new AbortController();
  dialog.querySelectorAll('fieldset input,fieldset button,[data-margin-toggle],[data-margin-range],[data-margin-number]').forEach(input=>input.disabled=true);updateDownloadSummary();$('#download-status').classList.remove('error');$('#start-download span').textContent='Preparing…';
  try{await downloadSelection({...state,onProgress:text=>{if(downloadState===state)$('#download-status').textContent=text;},signal:downloadAbort.signal});if(downloadState===state){$('#download-status').textContent='Your download is ready.';notice('Download ready.');}}
  catch(error){if(error.name!=='AbortError'&&downloadState===state){$('#download-status').textContent=error.message;$('#download-status').classList.add('error');}}
  finally{if(downloadState===state){state.busy=false;dialog.querySelectorAll('fieldset input,fieldset button,[data-margin-toggle],[data-margin-range],[data-margin-number]').forEach(input=>input.disabled=false);$('#start-download').disabled=!state.selected.size;$('#start-download span').textContent='Download again';}}
}
dialog.addEventListener('click',event=>{if(event.target===dialog){const box=dialog.getBoundingClientRect();if(event.clientX<box.left||event.clientX>box.right||event.clientY<box.top||event.clientY>box.bottom){downloadAbort?.abort();dialog.close();}}});
dialog.addEventListener('cancel',()=>downloadAbort?.abort());
dialog.addEventListener('close',()=>{downloadAbort?.abort();downloadState=null;if(lastDialogFocus?.isConnected)lastDialogFocus.focus({preventScroll:true});});
window.addEventListener('popstate',render);
render();
