import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {createHash} from 'node:crypto';
import {createCanvas,loadImage} from '@napi-rs/canvas';

async function pixels(source) {
  const image=await loadImage(source);
  const canvas=createCanvas(image.width,image.height);
  const g=canvas.getContext('2d');
  g.drawImage(image,0,0);
  return g.getImageData(0,0,image.width,image.height);
}
for(const bank of ['east','west']){
  test(bank+' painted cutouts register to original artwork and have transparent edges',async()=>{
    const east=bank==='east',dir=east?'east-village':'village-2d';
    const scope={window:{}};
    vm.runInNewContext(readFileSync(dir+'/outdoor-pieces.js','utf8'),scope);
    const pieces=scope.window.WillowmereBankPieces;
    const art=east?Buffer.from(readFileSync(dir+'/art/blackwater-row.svg','utf8').match(/webp;base64,([^"]+)/)[1],'base64'):dir+'/willowmere-overworld-lamps-v2.png';
    const original=await pixels(art);
    // Registration and decoding use the same one-time stitch as the live painter.
    scope.document={createElement:()=>createCanvas(1,1)};
    vm.runInNewContext(readFileSync('assets/outdoor-depth.js','utf8'),scope);
    const texture=await scope.window.WillowmereOutdoorDepth.loadAtlas(scope.window.WillowmereBankAtlas,async path=>{
      const xml=readFileSync(dir+'/'+path,'utf8');
      assert.ok(Buffer.byteLength(xml)<400*1024);
      return loadImage(Buffer.from(xml.match(/png;base64,([^"]+)/)[1],'base64'));
    });
    const atlas=texture.getContext('2d').getImageData(0,0,texture.width,texture.height);
    // RGBA rendered directly from the approved single-texture PNG in cb60b10.
    const expected=east?'d5f86ece351882cbaa3fa542cbbaf63fcf3c1d2a985f7251113d5017cf565a84':
      'f47e433dcedcf89e6a14ec8503b6ad0f319432539894d25ee36bbc35d656c5d3';
    assert.equal(createHash('sha256').update(atlas.data).digest('hex'),expected);
    const seen=new Set();
    for(const [name,x,y,w,h,u,v,line] of pieces){
      assert.ok(!seen.has(name));seen.add(name);
      assert.ok(x+w<=original.width&&y+h<=original.height&&u+w<=atlas.width&&v+h<=atlas.height,name);
      assert.ok(line.length&&line.every(([a,b],i)=>Number.isFinite(b)&&Number.isFinite(a)&&(!i||a>=line[i-1][0])),name);
      let opaque=0,clear=0;
      for(let j=0;j<h;j++)for(let i=0;i<w;i++){
        const p=4*((v+j)*atlas.width+u+i),q=4*((y+j)*original.width+x+i);
        if(!atlas.data[p+3])clear++;
        if(atlas.data[p+3]<200)continue;
        opaque++;
        // WebP decoders differ by a few values at chroma transitions.
        for(let c=0;c<3;c++)assert.ok(Math.abs(atlas.data[p+c]-original.data[q+c])<=(east?6:(atlas.data[p+3]===255?0:1)),name+' source registration');
      }
      assert.ok(opaque&&clear,name+' needs real paint and clear pixels');
    }
  });
}
