import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {createCanvas,loadImage} from '@napi-rs/canvas';

const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const scope={window:{}};
for(const file of ['layout','blackwater-layout']) runInNewContext(read('east-village/'+file+'.js'),scope);
const street=scope.window.WillowmereEastLayout.rooms.street;

async function pixels(id){
  const encoded=read('east-village/art/'+id+'.svg').match(/base64,([^"]+)/)[1];
  const img=await loadImage(Buffer.from(encoded,'base64'));
  const g=createCanvas(img.width,img.height).getContext('2d');
  g.drawImage(img,0,0);
  return g.getImageData(0,0,img.width,img.height);
}
test('the lane layers contain original painted pixels with transparent margins and rail gaps',async()=>{
  const source=await pixels(street.art);
  const masks=new Map();
  for(const [id,x,y,w,h] of street.buildingPieces){
    const img=await pixels(id);
    masks.set(id,{img,x,y});
    assert.deepEqual([img.width,img.height],[w,h]);
    let opaque=0;
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      const p=(j*w+i)*4;
      if(i<2||j<2||i>=w-2||j>=h-2) assert.equal(img.data[p+3],0,id+' padding');
      if(img.data[p+3]!==255)continue;
      const q=((y+j)*source.width+x+i)*4;
      for(let k=0;k<3;k++)assert.equal(img.data[p+k],source.data[q+k],id+' original paint');
      opaque++;
    }
    assert.ok(opaque>40&&opaque<w*h*.9);
  }
  for(const [id,x,y] of [['cottage-garden-rail',431,393],['cottage-door-rail',500,398],
    ['bakery-garden-rail',388,574],['bakery-sign',624,490],['cottage-roof',619,284],
    ['west-rake',374,430],['west-gable',365,455],['verge-upper',362,463],
    ['verge-middle',360,495],['verge-lower',357,506],['bakery-roof',390,448],['bakery-breadboard',508,597]]){
    const m=masks.get('brina-lane-'+id);
    assert.equal(m.img.data[((y-m.y)*m.img.width+x-m.x)*4+3],0,id+' open space');
  }
});
test('doorsteps, rear eaves and side lanes are distinct from foundations',()=>{
  const inside=(poly,x,y)=>{
    let hit=false;
    for(let i=0,j=poly.length-1;i<poly.length;j=i++){
      const [a,b]=poly[i],[c,d]=poly[j];
      if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)hit=!hit;
    }
    return hit;
  };
  const contains=(poly,[x,y])=>inside(poly,x/15.36,y/10.24);
  for(const p of [[356,504],[363,490],[369,478],[365,449],[379,429],[598,418],[591,307],[565,582],[539,447],[370,466],[673,488],[383,336],[680,396]]){
    assert.ok([street.floor,...street.laneFloor].some(poly=>contains(poly,p)),String(p));
    assert.ok(!street.obstacles.some(poly=>contains(poly,p)),String(p));
  }
  for(const p of [[351,452],[355,472],[568,550],[552,365],[506,583]]){
    assert.ok(street.obstacles.some(poly=>contains(poly,p)),String(p));
  }
});

test('all lane outfits align the planted sole and mirror only its own contacts',async()=>{
  const outfits={old:'painterly-v1',cloth:'cloth-v2',leather:'leather-v2',mail:'mail-v2'};
  let armor=0;
  class Atlas{
    get complete(){return this.src?.endsWith('.webp')||false;}
    get naturalWidth(){return this.complete?1448:0;}
    get naturalHeight(){return this.complete?1086:0;}
  }
  const globals={window:{},Image:Atlas,performance:{now:()=>0},localStorage:{getItem:()=>JSON.stringify({armor})}};
  runInNewContext(read('assets/hero-appearance-v2.js'),globals);
  const appearance=globals.window.WillowmereAppearance;
  const fallback=new Atlas();
  fallback.src='/assets/hero-walk-painterly-v1.webp';
  for(const [kind,file] of Object.entries(outfits)){
    armor={old:3,cloth:0,leather:1,mail:2}[kind];
    appearance.invalidate();
    const image=await loadImage(readFileSync(new URL('../assets/hero-walk-'+file+'.webp',import.meta.url)));
    const src=createCanvas(image.width,image.height).getContext('2d');
    src.drawImage(image,0,0);
    for(const face of ['up','down','left','right']){
      const row=face==='up'?2:face==='down'?0:1;
      for(let frame=0;frame<3;frame++){
        const sw=image.width/4,sh=image.height/3;
        const rgba=src.getImageData(frame*sw,row*sh,sw,sh).data;
        const solid=(x,y)=>rgba[(sw*y+x)*4+3]>=185;
        let bottom=sh;
        do{
          bottom--;
        }while(Array.from({length:sw},(_,x)=>solid(x,bottom)).filter(Boolean).length<3);
        for(const height of [32,42]){
          const g=createCanvas(100,100).getContext('2d'),contacts=[];
          let base;
          const ink=new Proxy(g,{get(ctx,key){
            if(key==='drawImage')return (sheet,sx,sy,swidth,sheight,x,y,w,h)=>{
              assert.ok(sheet.src.endsWith(file+'.webp'));
              const m=ctx.getTransform();
              assert.equal(Math.sign(m.a),face==='left'?-1:1);
              base=m.f+y+h*(bottom+1)/sh;
              ctx.drawImage(image,sx,sy,swidth,sheight,x,y,w,h);
            };
            if(key==='createRadialGradient')return (...args)=>{
              const m=ctx.getTransform();
              contacts.push(Math.round(sw*(.5+(m.e-50)/m.a/height)));
              return ctx.createRadialGradient(...args);
            };
            return typeof ctx[key]==='function'?ctx[key].bind(ctx):ctx[key];
          },set(ctx,key,value){ctx[key]=value;return true;}});
          appearance.draw(ink,{x:50,y:60,height,face,row,frame,fallback,grounded:true,laneFooting:true});
          assert.ok(Math.abs(base-60)<.001,kind+' '+face+' '+frame+' sole');
          assert.ok(contacts.length);
          for(const x of contacts){
            assert.ok([0,1,2,3].some(d=>solid(x,bottom-d)),kind+' '+face+' '+frame+' contact');
          }
        }
      }
    }
  }
});
