import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';

const require=createRequire(import.meta.url);
const {createCanvas,loadImage}=require('@napi-rs/canvas');
const {create}=require('../village-2d/lamp-lighting.js');
const source=readFileSync(new URL('../village-2d/index.html',import.meta.url),'utf8');
const original=new URL('../village-2d/willowmere-overworld-lamps-v2.png',import.meta.url);
const lamps=create([[735,382],[782,230]],new Map([['735,382',346],['782,230',193]]));
const at=(g,x,y)=>[...g.getImageData(x,y,1,1).data];

test('lantern emitter is loaded by production and does not displace existing geometry',()=>{
  assert.match(source,/lamp-lighting\.js/);
  assert.match(source,/lampLighting\.neutralise\(g\)/);
  assert.match(source,/lampLighting\.isLampPool\(light\)/);
  assert.match(source,/lampLighting\.spill\(ctx,now,visibleWorld\)/);
  assert.match(source,/lampLighting\.glass\(ctx,now,hero,'back'/);
  assert.match(source,/lampLighting\.glass\(ctx,now,hero,'front'/);
  assert.match(source,/const lampLighting=window\.WillowmereLampLighting\.create\(lampPosts,lampGlassY\)/);
  assert.match(source,/const HERO_WORLD_UNITS=49\.6|heroSize\s*=\s*49\.6|49\.6/);
  assert.equal(lamps.lamps.length,2);
  assert.equal(lamps.isLampPool({x:744,y:340}),true);
  assert.equal(lamps.isLampPool({x:532,y:204}),false,'house light stays');
});

test('glass and baked halo dim, while unrelated painted world pixels stay identical',async()=>{
  const binaryBefore=readFileSync(original);
  const img=await loadImage(original.pathname);
  const c=createCanvas(img.width,img.height),g=c.getContext('2d');
  g.drawImage(img,0,0);
  const before=at(g,735,346),floorBefore=at(g,698,800),treeBefore=at(g,705,420);
  lamps.neutralise(g);
  const after=at(g,735,346);
  assert.ok(after[0]<before[0]*.75,'painted incandescent core is suppressed');
  assert.deepEqual(at(g,698,800),floorBefore,'faraway floor does not get a cutout');
  assert.deepEqual(at(g,705,420),treeBefore,'unrelated canopy unchanged');
  assert.ok(binaryBefore.equals(readFileSync(original)),'master painted image untouched');
});

test('true lamp panes glow without circular cutouts, caps, or stray floor rectangles',()=>{
  const c=createCanvas(860,500),g=c.getContext('2d');
  g.fillStyle='#121927';g.fillRect(0,0,860,500);
  const outside=at(g,751,346),cap=at(g,735,336),inside=at(g,735,347);
  lamps.glass(g,1000,{y:500},'back');
  assert.notDeepEqual(at(g,735,347),inside,'real illuminated glass is visible');
  assert.deepEqual(at(g,751,346),outside,'outside the lantern pane is untouched');
  assert.deepEqual(at(g,735,336),cap,'the iron cap is not covered by a round glow');
  assert.deepEqual(at(g,735,364),outside,'the iron shaft is not overpainted');
});

test('lamp glass changes depth phase at hero feet, and casts animated, local illumination',()=>{
  const frame=(now,actor,phase,view)=>{
    const c=createCanvas(860,500),g=c.getContext('2d');
    g.fillStyle='#101821';g.fillRect(0,0,860,500);
    lamps.glass(g,now,actor,phase,view);
    return {g,canvas:c};
  };
  const farView={left:0,right:80,top:0,bottom:80};
  assert.deepEqual(at(frame(0,{y:500},'front',farView).g,735,348),[16,24,33,255],
    'offscreen lanterns are culled');
  const behind=frame(0,{y:300},'front').g;
  const wrongPhase=frame(0,{y:300},'back').g;
  assert.notDeepEqual(at(behind,735,347),at(wrongPhase,735,347));
  const inFront=frame(0,{y:500},'back').g;
  assert.deepEqual(at(behind,735,347),at(inFront,735,347));
  const dark=frame(0,{y:500},'back').g;
  const pulse=frame(900,{y:500},'back').g;
  assert.notDeepEqual(at(dark,735,347),at(pulse,735,347),'flame pulses independently');

  const c=createCanvas(860,500),g=c.getContext('2d');
  g.fillStyle='#101821';g.fillRect(0,0,860,500);
  const distant=at(g,500,250),near=at(g,736,360);
  lamps.spill(g,250);
  assert.notDeepEqual(at(g,736,360),near,'warm light reaches nearby world');
  assert.deepEqual(at(g,500,250),distant,'no rectangular patch or remote halo');
});
