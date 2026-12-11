import assert from 'node:assert/strict';
import sharp from 'sharp';

// Measure the rendered printable edges and physical white margins at 0/1/3 mm.
export async function assertTagEdgeBleed(screenshot, mm, theme, id) {
  const {data,info:{width,height,channels}} = await sharp(screenshot)
    .removeAlpha().toColourspace('srgb').raw().toBuffer({resolveWithObject:true});
  const x0 = width*mm/50, y0 = height*mm/70;
  const w = width-2*x0, h = height-2*y0;
  function fraction([l,t,r,b], predicate) {
    let n=0, hits=0;
    for (let y=Math.max(0,Math.ceil(t)); y<Math.min(height,Math.floor(b)); y++) {
      for (let x=Math.max(0,Math.ceil(l)); x<Math.min(width,Math.floor(r)); x++) {
        const k=(y*width+x)*channels;
        n++;
        if (predicate(data[k],data[k+1],data[k+2])) hits++;
      }
    }
    assert(n>0,'empty edge sample');
    return hits/n;
  }
  const area = ([l,t,r,b]) => [x0+l*w,y0+t*h,x0+r*w,y0+b*h];
  const saturated = (r,g,b) => Math.max(r,g,b)-Math.min(r,g,b)>45 && Math.min(r,g,b)<195;
  const zones = theme==='gilded' ? {
    left:[.005,.58,.018,.89], right:[.982,.89,.995,.985],
    bottomLeft:[.04,.982,.32,.995], bottomRight:[.82,.982,.97,.995]
  } : {
    left:[.005,.9,.018,.985], right:[.982,.92,.995,.985],
    bottom:[.15,.982,.85,.995]
  };
  const stats = {};
  for (const [name,zone] of Object.entries(zones)) {
    const f=fraction(area(zone),saturated);
    stats[name]=Number(f.toFixed(3));
    assert(f>.025,`${mm}mm ${id}: ornament does not reach ${name} printable edge (${f})`);
  }
  if (mm>0) {
    const white = (r,g,b)=>Math.min(r,g,b)>=250;
    const margins = [[0,0,width,y0/2],[0,height-y0/2,width,height],
      [0,0,x0/2,height],[width-x0/2,0,width,height]];
    for (const box of margins) assert(fraction(box,white)>.999,
      `${mm}mm ${id}: ornament enters the physical print margin`);
  }
  console.log('EDGE BLEED '+JSON.stringify({mm,id,stats}));
}
