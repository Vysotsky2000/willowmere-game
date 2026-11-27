import test from 'node:test';
import assert from 'node:assert/strict';
import {createCanvas,loadImage} from '@napi-rs/canvas';
import woods from '../village-2d/woodland-foliage.js';

test('village woodland foreground preserves painted bark, leaves and the surveyed gaps',async()=>{
  const map=await loadImage(new URL('../village-2d/willowmere-overworld-lamps-v2.png',import.meta.url).pathname);
  const probes={
    // Paired checks use a painted leaf or trunk and a hole within the same crop.
    'western-thicket/broadleaf':{solid:[[108,554]],clear:[[121,547],[120,565],[71,575]]},
    'north-pines/middle':{solid:[[722,65]],clear:[[709,71],[712,52]]},
    'north-pines/east-bough':{solid:[[777,126],[778,134],[784,89]],clear:[[759,117],[790,130]]},
    'southwest-home/fence-pine':{solid:[[23,817],[23,847]],clear:[[29,853],[47,847]]},
    'southwest-home/lower-bough':{solid:[[23,873],[29,885],[137,891]],clear:[[65,897],[95,897]]},
    'southwest-home/front-spruce':{solid:[[168,881],[168,911]],clear:[[186,911],[180,917]]},
    'southern-hushwood/high-pine':{solid:[[708,939],[703,892]],clear:[[723,930],[699,927]]},
    'east-bank-trees/meadow-spruce':{solid:[[1499,937],[1522,909]],clear:[[1490,934],[1492,947]]},
    'east-bank-trees/bank-bough':{solid:[[1482,914]],clear:[[1508,905],[1513,916]]},
    'east-bank-trees/high-pine':{solid:[[1488,743],[1490,771]],clear:[[1483,767]]}
  };
  const zones=new Map();
  for(const t of woods.trees){
    const w=t.rx*2,h=t.ry*2,left=t.x-t.rx,top=t.y-t.ry;
    const ctx=createCanvas(w,h).getContext('2d');ctx.drawImage(map,-left,-top);
    const raw=ctx.getImageData(0,0,w,h).data;
    const pixels=raw.slice();
    woods.rasterize(t,raw,pixels,w,h,left,top);
    let holes=0,core=0,edges=0;
    for(let i=0;i<pixels.length;i+=4){
      assert.equal((pixels[i]<<16)|(pixels[i+1]<<8)|pixels[i+2],(raw[i]<<16)|(raw[i+1]<<8)|raw[i+2]);
      if(!pixels[i+3])holes++;else if(pixels[i+3]===255)core++;else edges++;
    }
    assert.ok(holes>200&&core>150&&edges>100,t.id);
    const at=(x,y)=>pixels[((y-top)*w+x-left)*4+3];
    for(const [x,y] of probes[t.id]?.solid||[])assert.equal(at(x,y),255,t.id+' bark/leaf '+x+','+y);
    for(const [x,y] of probes[t.id]?.clear||[])assert.equal(at(x,y),0,t.id+' gap '+x+','+y);
    const zone=t.id.split('/')[0];zones.set(zone,(zones.get(zone)||0)+1);
  }
  assert.deepEqual(Object.fromEntries(zones),{
    'western-thicket':3,'north-pines':3,'southwest-home':3,'southern-hushwood':5,'east-bank-trees':5
  });
});
