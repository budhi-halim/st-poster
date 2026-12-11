import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import { chromium } from 'playwright';
import sharp from 'sharp';
import { assertTagEdgeBleed } from './review-tag-bleed.mjs';
import { getProject } from '../posters/registry.mjs';
import { getMarginConfig } from '../posters/margins.mjs';
const project = getProject('christmas-tag');
const ids = project.pages.slice(6,9).map(p => p.id);
assert.equal(ids.length,3);
assert(ids.every(id => id.startsWith('royal-new-year')));
const margins = getMarginConfig(project).validationMm;
assert.deepEqual(margins,[0,1,3]);
const browser = await chromium.launch({executablePath:chromium.executablePath(),headless:true,args:['--allow-file-access-from-files','--force-color-profile=srgb','--no-sandbox']});
const context = await browser.newContext({viewport:{width:1280,height:1000},deviceScaleFactor:3,colorScheme:'light',reducedMotion:'reduce'});
await context.route(/^https?:\/\//,route=>route.abort('blockedbyclient'));
const page = await context.newPage();
await page.emulateMedia({media:'print'});
await mkdir('output/royal-review',{recursive:true});
try {
  for (const mm of margins) {
    const tiles = [];
    for (const [i,id] of ids.entries()) {
      const url=pathToFileURL(path.resolve('poster.html'));
      url.search=new URLSearchParams({project:project.id,page:id,margin:String(mm)});
      await page.goto(url.href,{waitUntil:'load'});
      await page.waitForFunction(()=>window.__POSTER_READY__ || window.__POSTER_ERROR__);
      assert.equal(await page.evaluate(()=>window.__POSTER_ERROR__),null);
      assert.equal(await page.locator('.sheet').getAttribute('data-margin-mm'),String(mm));
      const image = await page.locator('.sheet').screenshot({type:'png',scale:'device',animations:'disabled'});
      await assertTagEdgeBleed(image, mm, 'royal', id);
      const tile = await sharp(image).resize(340,476,{fit:'fill'}).jpeg({quality:85}).toBuffer();
      await writeFile(`output/royal-review/${mm}mm-${i+1}-${id}.jpg`,tile);
      tiles.push({input:tile,left:i%3*352+6,top:Math.floor(i/3)*488+6});
      console.log(`REVIEW OK ${mm}mm ${i+1} ${id}`);
      if(id.startsWith('royal-new-year')){
        const stats=await page.evaluate(()=>{
          const a=document.querySelector('.artwork').getBoundingClientRect();
          return [...document.querySelectorAll('.rn-greeting span')].map(el=>{
            const r=el.getBoundingClientRect();
            const c=document.createElement('canvas').getContext('2d');
            const s=getComputedStyle(el);
            c.font=s.fontStyle+' '+s.fontWeight+' '+s.fontSize+' '+s.fontFamily;
            c.textAlign='center';
            const m=c.measureText(el.textContent);
            const x=r.left+r.width/2-a.left;
            return {text:el.textContent,left:+((x-m.actualBoundingBoxLeft)/a.width*100).toFixed(2),right:+((x+m.actualBoundingBoxRight)/a.width*100).toFixed(2)};
          });
        });
        for(const stat of stats) {
          const [min,max] = stat.text === 'Happy' ? [19,81] : [8,92];
          assert(stat.left>=min && stat.right<=max,`${mm}mm ${id} ${JSON.stringify(stat)} violates decorative clear area`);
        }
        console.log('INK '+JSON.stringify({mm,id,stats}));
      }
    }
    const contact=await sharp({create:{width:1056,height:488,channels:3,background:'#b9b4a7'}}).composite(tiles).jpeg({quality:82}).toBuffer();
    await writeFile(`output/royal-review/margin-${mm}-contact.jpg`,contact);
    console.log(`Saved contact sheet: output/royal-review/margin-${mm}-contact.jpg`);
  }
} finally {await browser.close();}
