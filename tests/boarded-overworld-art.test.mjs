import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';

const require=createRequire(import.meta.url);
const {createCanvas,loadImage}=require('@napi-rs/canvas');
const file=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8');

test('overworld planks are a real alpha cutout without any scene rectangle',async()=>{
  const xml=file('assets/boarded-door-planks-v1.svg');
  const encoded=xml.match(/data:image\/webp;base64,([A-Za-z0-9+/=]+)/)?.[1];
  assert.ok(encoded,'actual painterly raster should be embedded in a text-safe SVG envelope');
  const art=await loadImage(Buffer.from(encoded,'base64'));
  const g=createCanvas(art.width,art.height).getContext('2d');g.drawImage(art,0,0);
  const rgba=g.getImageData(0,0,art.width,art.height).data;
  let visible=0;for(let i=3;i<rgba.length;i+=4)if(rgba[i]>24)visible++;
  assert.ok(visible>15000);
  for(const [x,y] of [[0,0],[art.width-1,0],[0,art.height-1],[art.width-1,art.height-1]])
    assert.equal(rgba[(y*art.width+x)*4+3],0,'corners stay truly transparent');
  const review=JSON.parse(file('assets/cutout-review.json')).assets.find(x=>x.path==='assets/boarded-door-planks-v1.svg');
  assert.equal(review.role,'cutout');assert.equal(review.kind,'prop');
  assert.equal(review.review.noTerrain,true);
});

test('painted boards belong to doorways and vanish when each is opened',()=>{
  const html=file('village-2d/index.html');
  const start=html.indexOf('function drawBoardedDoors()');
  const block=html.slice(start,start+1000);
  assert.match(html,/boarded-door-planks-v1\.svg/);
  assert.match(block,/id:'tavern',x:573,y:230/);
  assert.match(block,/id:'shop',x:613,y:723/);
  assert.match(block,/!doorIsOpen\(state,door\.id\)/);
  assert.match(html,/drawBoardedDoors\(\)/);
  assert.match(block,/ctx\.filter='brightness/);
});
