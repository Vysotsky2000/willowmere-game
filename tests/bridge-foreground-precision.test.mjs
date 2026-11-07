import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {createCanvas,loadImage}=require('@napi-rs/canvas');
const source=readFileSync(new URL('../village-2d/index.html',import.meta.url),'utf8');

test('stone parapets remain physical barriers but never repaint unverified dirt over the hero',()=>{
  const bridgeSection=source.slice(source.indexOf('function drawBridgeParapetOcclusion('),source.indexOf('const raisedProps='));
  assert.ok(bridgeSection.startsWith('function drawBridgeParapetOcclusion('));
  assert.doesNotMatch(source,/function drawBarrierForeground\(/);
  assert.doesNotMatch(bridgeSection,/for\(const line of bridgeWalls\)/);
  assert.match(source,/for\(const line of \[\.\.\.bridgeWalls,\.\.\.fenceLines\]\)/,
    'wall collision strokes stay active');
  assert.match(bridgeSection,/for\(const line of fenceLines\)/,
    'existing independently masked garden fences remain');
});

test('legacy 20-pixel bridge strip would erase painted hero boots on actual map',async()=>{
  const image=await loadImage(new URL('../village-2d/willowmere-overworld-lamps-v2.png',import.meta.url).pathname);
  const hero=await loadImage(new URL('../assets/hero-walk-cloth-v2.webp',import.meta.url).pathname);
  const W=image.width,H=image.height,actor={x:1245,y:617};
  const base=createCanvas(W,H),b=base.getContext('2d');b.drawImage(image,0,0);
  const stage=createCanvas(W,H),g=stage.getContext('2d');g.drawImage(base,0,0);
  const sw=hero.width/4,sh=hero.height/3,h=49.6,w=h*sw/sh;
  g.drawImage(hero,sw,sh,sw,sh,actor.x-w/2,actor.y-h,w,h);
  const clean=g.getImageData(1220,601,50,29).data;
  // The former renderer erroneously copied this *background* quadrilateral
  // over the walker. Show why it is not an architectural alpha silhouette.
  g.save();g.beginPath();g.moveTo(1208-3,628);g.lineTo(1245+3,625);
  g.lineTo(1245+3,605);g.lineTo(1208-3,608);g.closePath();g.clip();
  g.drawImage(base,0,0);g.restore();
  const legacy=g.getImageData(1220,601,50,29).data;
  const background=b.getImageData(1220,601,50,29).data;
  let destroyed=0;
  for(let i=0;i<clean.length;i+=4){
    const character=Math.abs(clean[i]-background[i])+Math.abs(clean[i+1]-background[i+1])+Math.abs(clean[i+2]-background[i+2]);
    const after=Math.abs(legacy[i]-background[i])+Math.abs(legacy[i+1]-background[i+1])+Math.abs(legacy[i+2]-background[i+2]);
    if(character>30&&after<character*.35)destroyed++;
  }
  assert.ok(destroyed>8,`old rectangle erased ${destroyed} visible hero pixels`);
});
