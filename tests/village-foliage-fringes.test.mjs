import test from 'node:test';
import assert from 'node:assert/strict';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import foliage from '../village-2d/foliage-fringes.js';

const cases=[
  {x:165,y:578,rx:44,ry:59,clear:[193,535],pine:true},
  {x:372,y:545,rx:26,ry:28,clear:[381,552],shrub:true},
  {x:660,y:302,rx:65,ry:53,clear:[598,301]},
  {x:753,y:651,rx:105,ry:83,clear:[759,569]},
  {x:435,y:699,rx:49,ry:38,clear:[476,687]},
  {x:815,y:790,rx:62,ry:85,clear:[791,741],pine:true},
  {x:946,y:789,rx:66,ry:84,clear:[937,864],pine:true}
];

test('surveyed tree fringes stay inside painted leaf pixels, with a single inward rim',async()=>{
  const painting=await loadImage(new URL('../village-2d/willowmere-overworld-lamps-v2.png',import.meta.url).pathname);
  for(const t of cases){
    const left=t.x-t.rx,top=t.y-t.ry,w=2*t.rx,h=2*t.ry;
    const g=createCanvas(w,h).getContext('2d');
    g.drawImage(painting,-left,-top);
    const rgba=g.getImageData(0,0,w,h).data;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const i=(y*w+x)*4,r=rgba[i],green=rgba[i+1],b=rgba[i+2];
      const leaf=t.pine
        ? green>27 && green>r+12 && b>r+19 && b>green*.78
        : r>68 && r-green>17 && b-green>11 && b>r*.68;
      const inCrown=((x-t.rx)/t.rx)**2+((y-t.ry)/t.ry)**2<1;
      const groundGreen=green>40&&green>r*1.14&&green>b*.72&&green-r>7;
      const groundGold=r>90&&green>65&&r>b*1.25&&green>b*1.2;
      rgba[i+3]=(leaf||(t.shrub&&(groundGreen||groundGold)))&&inCrown?255:0;
    }
    const original=rgba.slice();
    const alphaAt=(pixels,x,y)=>x>=0&&x<w&&y>=0&&y<h?pixels[(y*w+x)*4+3]:0;
    const ex=t.clear[0]-left,ey=t.clear[1]-top;
    assert.equal(alphaAt(original,ex,ey),255,'legacy colour match at '+t.clear);
    if(t.shrub){
      // Only the flowering head of the healer's briar rises above the walker.
      for(let i=0;i<rgba.length;i+=4){
        const r=rgba[i],g=rgba[i+1],b=rgba[i+2];
        if(!(r>68&&r-g>17&&b-g>11&&b>r*.68))rgba[i+3]=0;
      }
    }
    foliage.refine(foliage.outlines[t.x],rgba,w,h,left,top);
    assert.equal(alphaAt(rgba,ex,ey),0,'non-crown detail stays clear at '+t.clear);
    let edges=0,core=0;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const i=(y*w+x)*4,alpha=rgba[i+3];
      assert.ok(rgba[i]===original[i]&&rgba[i+1]===original[i+1]&&rgba[i+2]===original[i+2]);
      assert.ok(alpha<=original[i+3],'no growth into the original holes');
      if(!alpha)continue;
      let hasGap=false;
      for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)
        if(alphaAt(rgba,x+dx,y+dy)===0)hasGap=true;
      assert.equal(alpha<255,hasGap,'only the one-pixel fringe loses opacity');
      if(hasGap)edges++;else core++;
    }
    assert.ok(edges>100&&core>(t.shrub?50:500),'each crown retains a core and a feathered edge');
  }
});
