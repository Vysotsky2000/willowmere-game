import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createCanvas,loadImage} from '@napi-rs/canvas';

const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const raster=async name=>loadImage(Buffer.from(read('east-village/art/'+name+'.svg').match(/base64,([^"]+)/)[1],'base64'));
const {pieces,refOrigin,refScale}=JSON.parse(read('tools/assets/blackwater-foreground-contours.json'));
const bytes=async name=>{
  const image=await raster(name),c=createCanvas(image.width,image.height),g=c.getContext('2d');
  g.drawImage(image,0,0);
  return g.getImageData(0,0,c.width,c.height);
};
const pixel=(p,x,y)=>Array.from(p.data.subarray(4*(y*p.width+x),4*(y*p.width+x)+4));

test('Blackwater foreground matches source paint and never fills the gaps in the rails',async()=>{
  const base=await bytes('blackwater-row'),masks={};
  for(const {id,bounds:[x,y,w,h]} of pieces){
    const mask=masks[id]=await bytes(id);
    assert.deepEqual([mask.width,mask.height],[w,h]);
    let opaque=0;
    for(let py=0;py<h;py++)for(let px=0;px<w;px++){
      const got=pixel(mask,px,py);
      if(px<2||px>=w-2||py<2||py>=h-2)assert.equal(got[3],0,id+' touches its padded border');
      if(got[3]===255){opaque++;assert.deepEqual(got,pixel(base,x+px,y+py),id+' changes the original paint');}
    }
    assert.ok(opaque>40&&opaque<w*h*.4,id+' must be a sparse alpha stencil, not a crop');
  }
  const shadeAt=(id,rx,ry)=>{
    const {bounds:[x,y]}=pieces.find(p=>p.id===id);
    return pixel(masks[id],Math.round(refOrigin[0]+rx/refScale)-x,Math.round(refOrigin[1]+ry/refScale)-y)[3];
  };
  assert.equal(shadeAt('culvert-post',477,135),0,'air beside the hanging lamp must stay transparent');
  assert.equal(shadeAt('culvert-rail-center',216,192),0,'road between two western boards must stay transparent');
  assert.equal(shadeAt('culvert-rail-bend',548,273),0,'gap behind bend boards must stay transparent');
  assert.equal(shadeAt('culvert-rail-east',729,381),0,'gap behind eastern boards must stay transparent');
});
