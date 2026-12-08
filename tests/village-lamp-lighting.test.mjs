import {expandVillageBoot} from '../tools/village-boot.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {createCanvas,loadImage}=require('@napi-rs/canvas');
const {create,garrickGate}=require('../village-2d/lamp-lighting.js');
const source=readFileSync(new URL('../village-2d/index.html',import.meta.url),'utf8');
const original=new URL('../village-2d/willowmere-overworld-lamps-v2.png',import.meta.url);
const lamps=create([[735,382],[782,230]],new Map([['735,382',346],['782,230',193]]));
const at=(g,x,y)=>[...g.getImageData(x,y,1,1).data];

test('restore ALL original painted light, windows and ground illumination',()=>{
  assert.match(expandVillageBoot(source),/lamp-lighting\.js\?v=tiny2/);
  assert.match(source,/for\(const light of lightSources\)/);
  assert.doesNotMatch(source,/lampLighting\.(neutralise|spill|isLampPool|glass)/);
  assert.match(source,/lampLighting\.glimmer\(ctx,now,hero,'back',visibleWorld\)/);
  assert.match(source,/lampLighting\.glimmer\(ctx,now,hero,'front',visibleWorld\)/);
  assert.match(source,/49\.6/);
});

test('tiny flicker changes only glass pixels, never the ground, tree, or nearby iron',async()=>{
  const binaryBefore=readFileSync(original);
  const image=await loadImage(original.pathname);
  const c=createCanvas(image.width,image.height),g=c.getContext('2d');
  g.drawImage(image,0,0);
  const samples=[[735,330],[737,370],[705,350],[690,420],[698,800]];
  const before=samples.map(([x,y])=>at(g,x,y));
  const bulb=at(g,735,346);
  lamps.glimmer(g,1000,{y:450},'back');
  assert.notDeepEqual(at(g,735,346),bulb,'one tiny warm flame is animated');
  samples.forEach(([x,y],i)=>assert.deepEqual(at(g,x,y),before[i],
    `no altered surrounding scenery at ${x},${y}`));
  assert.ok(binaryBefore.equals(readFileSync(original)),'source map painting unchanged');
});

test('the restored garden lamp changes only its own painted glass',async()=>{
  const image=await loadImage(original.pathname);
  function paint(restored){
    const c=createCanvas(image.width,image.height),g=c.getContext('2d');
    const shade=createCanvas(c.width,c.height),night=shade.getContext('2d');
    g.drawImage(image,0,0);night.fillStyle='rgba(3,9,27,.82)';night.fillRect(0,0,c.width,c.height);
    garrickGate(g,night,restored);
    g.drawImage(shade,0,0);
    return g;
  }
  const dark=paint(false),lit=paint(true);
  assert.ok(at(lit,980,666)[0]-at(dark,980,666)[0]>150);
  // Remove just the gate glass and compare the entire painted map, including the other door lamp.
  for(const g of [dark,lit])g.clearRect(974,660,12,12);
  assert.deepEqual(dark.getImageData(0,0,image.width,image.height).data,
                   lit.getImageData(0,0,image.width,image.height).data);
});

test('flicker is gentle, time-dependent and depth-sorted around the hero',()=>{
  const render=(now,actor,phase,view)=>{
    const canvas=createCanvas(860,500),g=canvas.getContext('2d');
    g.fillStyle='#bcb6a6';g.fillRect(0,0,860,500);
    lamps.glimmer(g,now,actor,phase,view);
    return g;
  };
  const still=at(render(0,{y:450},'back'),735,346);
  const after=at(render(900,{y:450},'back'),735,346);
  assert.notDeepEqual(still,after,'tiny living flame varies over time');
  assert.deepEqual(at(render(0,{y:450},'front'),735,346),[188,182,166,255],
    'front glimmer does not obscure a hero standing in front of the lamp');
  assert.deepEqual(at(render(0,{y:300},'front'),735,346),still,
    'light renders after the hero only when the hero stands behind it');
  assert.deepEqual(at(render(0,{y:450},'back',{left:0,right:50,top:0,bottom:50}),735,346),
    [188,182,166,255],'offscreen sources are culled');
  assert.deepEqual(at(render(0,{y:450},'back'),742,346),[188,182,166,255],
    'no outer circular glow, rectangle or spill beyond the pane');
});

test('offset panes centre the flame on the original glass and sort at the iron feet',()=>{
  const posts=[[895,277],[968,280],[1346,642]];
  const set=create(posts,new Map([['895,277',249],['968,280',249],['1346,642',628]]));
  assert.deepEqual(set.lamps.map(p=>[p.glassX,p.glassY,p.x,p.y]),
    [[892,250,895,277],[965,250,968,280],[1344,634,1346,642]]);
  const g=createCanvas(1380,700).getContext('2d');
  set.glimmer(g,900,{y:660},'back');
  assert.ok(at(g,1344,634)[3]>0);
  assert.equal(at(g,1346,628)[3],0,'iron cap stays outside the glimmer');
});
