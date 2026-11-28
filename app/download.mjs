// Download assets are built from the fixed print artboard, never from the visible preview.
export function safeFilename(text) { return String(text).normalize('NFKD').replace(/[^a-zA-Z0-9._-]+/g,'-').replace(/^-+|-+$/g,''); }
export function orderedSelection(project, selected) { return project.pages.filter(page=>selected.has(page.id)); }
export function assetUrl(projectId, pageId, margin, extension) {
  return `exports/${encodeURIComponent(projectId)}/${margin==='print'?'print':'none'}/${encodeURIComponent(pageId)}.${extension}`;
}
export function pageFilename(project, page, margin, extension) {
  const index=String(project.pages.indexOf(page)+1).padStart(2,'0');
  return `${safeFilename(project.title)}_${index}_${safeFilename(page.name)}_${margin==='print'?'with-margin':'no-margin'}.${extension}`;
}
async function fetchBytes(url, signal) {
  const response = await fetch(new URL(url,document.baseURI), {signal});
  if(!response.ok) throw new Error(`The full-resolution file is unavailable (${response.status}). Please try again after the project has finished publishing.`);
  return new Uint8Array(await response.arrayBuffer());
}
function saveBlob(blob, filename) {
  const link=document.createElement('a');
  const url=URL.createObjectURL(blob);
  link.href=url;link.download=filename;document.body.append(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),60000);
}
async function zipFiles(files, signal) {
  if(!window.fflate?.zip)throw new Error('The ZIP library could not load. Refresh this page and try again.');
  return new Promise((resolve,reject)=>{
    if(signal?.aborted){reject(new DOMException('Cancelled','AbortError'));return;}
    let terminate;
    const onAbort=()=>{terminate?.();reject(new DOMException('Cancelled','AbortError'));};
    terminate=window.fflate.zip(files,{level:0},(error,data)=>{signal?.removeEventListener('abort',onAbort);error?reject(error):resolve(data);});
    signal?.addEventListener('abort',onAbort,{once:true});
  });
}
export async function downloadSelection({project,selected,format,packaging,margin,onProgress=()=>{},signal}) {
  const pages=orderedSelection(project,selected);
  if(!pages.length)throw new Error('Select at least one page.');
  const suffix=margin==='print'?'with-margin':'no-margin';
  const stem=`${safeFilename(project.title)}_${suffix}`;
  if(pages.length===1){
    onProgress(`Preparing ${pages[0].name}…`);
    const data=await fetchBytes(assetUrl(project.id,pages[0].id,margin,format),signal);
    if(signal?.aborted)throw new DOMException('Cancelled','AbortError');
    saveBlob(new Blob([data],{type:format==='pdf'?'application/pdf':'image/png'}),pageFilename(project,pages[0],margin,format));
    return;
  }
  if(format==='pdf'&&packaging==='combined'&&pages.length===project.pages.length){
    onProgress(`Preparing one PDF with ${pages.length} pages…`);
    const data=await fetchBytes(`exports/${encodeURIComponent(project.id)}/${margin}/all.pdf`,signal);
    if(signal?.aborted)throw new DOMException('Cancelled','AbortError');
    saveBlob(new Blob([data],{type:'application/pdf'}),`${stem}_all-pages.pdf`);return;
  }
  // Fetch sequentially to keep phone memory and network use predictable.
  const files=[];
  for(let i=0;i<pages.length;i++){
    onProgress(`Preparing page ${i+1} of ${pages.length}…`);
    files.push({page:pages[i],bytes:await fetchBytes(assetUrl(project.id,pages[i].id,margin,format),signal)});
  }
  if(signal?.aborted)throw new DOMException('Cancelled','AbortError');
  if(format==='pdf'&&packaging==='combined'){
    if(!window.PDFLib?.PDFDocument)throw new Error('The PDF library could not load. Refresh this page and try again.');
    onProgress('Combining selected pages…');
    const combined=await window.PDFLib.PDFDocument.create();
    for(const {bytes} of files){
      if(signal?.aborted)throw new DOMException('Cancelled','AbortError');
      const source=await window.PDFLib.PDFDocument.load(bytes);
      const copied=await combined.copyPages(source,source.getPageIndices());copied.forEach(page=>combined.addPage(page));
      await new Promise(resolve=>setTimeout(resolve,0));
    }
    combined.setTitle(`${project.title} — selected designs`);combined.setAuthor('Sweet Times');
    const data=await combined.save();
    if(signal?.aborted)throw new DOMException('Cancelled','AbortError');
    saveBlob(new Blob([data],{type:'application/pdf'}),`${stem}_selected-pages.pdf`);
  } else {
    onProgress(`Packing ${pages.length} ${format.toUpperCase()} files…`);
    const entries=Object.fromEntries(files.map(({page,bytes})=>[pageFilename(project,page,margin,format),bytes]));
    const data=await zipFiles(entries,signal);
    if(signal?.aborted)throw new DOMException('Cancelled','AbortError');
    saveBlob(new Blob([data],{type:'application/zip'}),`${stem}_${format.toUpperCase()}.zip`);
  }
}
