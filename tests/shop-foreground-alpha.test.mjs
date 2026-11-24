import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {createCanvas,loadImage,Path2D}=require('@napi-rs/canvas');
globalThis.Path2D=Path2D;
const {CUTOUTS,makeLayers}=require('../shop/foreground-alpha.js');
const root=new URL('../',import.meta.url);
const scene=await loadImage(new URL('shop/village-outfitter-v1.webp',root));
const layers=makeLayers(scene,createCanvas);
const byName=Object.fromEntries(layers.map(x=>[x.id,x]));
const sample=(layer,x,y)=>[...layer.canvas.getContext('2d').getImageData(x-layer.x,y-layer.y,1,1).data];
const alpha=(layer,x,y)=>sample(layer,x,y)[3];
const original=(x,y)=>{const c=createCanvas(1,1),ctx=c.getContext('2d');ctx.drawImage(scene,x,y,1,1,0,0,1,1);return [...ctx.getImageData(0,0,1,1).data];};

test('all Worn Shield foreground layers are independent real-alpha bitmaps',()=>{
  assert.deepEqual(Object.keys(byName),['counter','swords','barrel','shelves','cloaks','west-timber-wall','east-timber-wall','south-west-facade','south-east-facade','south-entrance-timber']);
  assert.equal(CUTOUTS.length,layers.length);
  for(const layer of layers){
    const data=layer.canvas.getContext('2d').getImageData(0,0,layer.canvas.width,layer.canvas.height).data;
    let opaque=0,transparent=0;
    for(let i=3;i<data.length;i+=4){if(data[i]>250)opaque++;if(data[i]===0)transparent++;}
    assert.ok(opaque>1000,layer.id+' contains the painted furniture');
    assert.ok(transparent>100,layer.id+' has real alpha gaps, not a rectangular floor crop');
    for(const [x,y] of [[0,0],[layer.canvas.width-1,0],[0,layer.canvas.height-1],[layer.canvas.width-1,layer.canvas.height-1]])
      assert.equal(data[(y*layer.canvas.width+x)*4+3],0,layer.id+' keeps transparent corners');
  }
});

test('alpha masks keep sword gaps and counter floor truly transparent',()=>{
  const clear=[['counter',590,385],['counter',400,310],['swords',210,315],['swords',270,310],['barrel',69,296],['shelves',860,290],['cloaks',851,433]];
  for(const [id,x,y] of clear)assert.equal(alpha(byName[id],x,y),0,id+' empty space '+x+','+y);
  const solid=[['counter',560,290],['swords',243,315],['swords',140,378],['barrel',91,353],['shelves',820,145],['shelves',773,305],['cloaks',883,350],['cloaks',942,355]];
  for(const [id,x,y] of solid){
    assert.equal(alpha(byName[id],x,y),255,id+' visible paint '+x+','+y);
    assert.deepEqual(sample(byName[id],x,y),original(x,y),id+' preserves the original painted pixel');
  }
});

test('feet ordering hides only actual opaque object pixels, not adjacent floor',()=>{
  const counter=byName.counter;
  const render=(feet,shift=0)=>{
    const c=createCanvas(1024,1024),g=c.getContext('2d');
    g.translate(shift,0);g.drawImage(scene,0,0);
    g.fillStyle='#ff00ff';g.fillRect(530,270,140,130);
    if(feet<counter.feet)g.drawImage(counter.canvas,counter.x,counter.y);
    const sampleAt=(x,y)=>[...g.getImageData(x+shift,y,1,1).data];
    return {masked:sampleAt(560,290),clear:sampleAt(590,385)};
  };
  for(const shift of [0,36]){
    assert.deepEqual(render(350,shift).masked,original(560,290),'back: furniture over hero');
    assert.deepEqual(render(350,shift).clear,[255,0,255,255],'back: floor gaps cannot erase hero');
    assert.deepEqual(render(450,shift).masked,[255,0,255,255],'front: hero above counter');
  }
});

test('both shipped shop renderers use the transparent layer, never background repaint',()=>{
  const code=readFileSync(new URL('shop/foreground-alpha.js',root),'utf8');
  const distCode=readFileSync(new URL('dist/shop/foreground-alpha.js',root),'utf8');
  assert.equal(distCode,code,'dist and source use the same cutout extraction');
  for(const p of ['shop/index.html','dist/shop/index.html']){
    const html=readFileSync(new URL(p,root),'utf8');
    assert.match(html,/src="\.\/foreground-alpha\.js"/);
    assert.match(html,/WillowmereShopForeground\.makeLayers\(bg\)/);
    assert.match(html,/fore\.draw\(g,foreground,hero\)/);
    assert.match(code,/if\(part\.always\|\|hero\.y<part\.feet\)/,'feet control which isolated pieces cover the hero');
    assert.doesNotMatch(html,/drawForeground\(b,poly\)/,'old polygon-scene redraw removed');
    assert.doesNotMatch(html,/g\.clip\(\);g\.drawImage\(bg/,'old scene replay removed');
  }
});
