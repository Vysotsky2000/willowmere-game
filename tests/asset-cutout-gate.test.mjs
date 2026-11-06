import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {inspectPixels,inventoryDecision,findArtwork} from '../tools/assets/check-cutouts.mjs';

function image(width=80,height=80){
  const data=new Uint8ClampedArray(width*height*4);
  return {width,height,data,rect(x0,y0,x1,y1,r=145,g=69,b=41){
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
      const p=(y*width+x)*4;data.set([r,g,b,255],p);
    }
  }};
}

test('a cutout building with roof, chimney, and transparent surroundings is accepted',()=>{
  const art=image();
  art.rect(20,30,58,65);
  for(let y=12;y<31;y++)art.rect(39-(y-12),y,39+(y-12),y,127,61,95);
  art.rect(25,8,31,22,124,116,103);
  const result=inspectPixels(art,'building');
  assert.deepEqual(result.errors,[]);
});

test('image backgrounds with opaque rectangular crops are rejected even with padding',()=>{
  const art=image();art.rect(4,5,75,74,98,124,70);
  assert.match(inspectPixels(art,'building').errors.join(' '),/near-rectangular/);
});

test('cutouts must have a transparent safety margin',()=>{
  const art=image();art.rect(0,15,17,60);
  assert.match(inspectPixels(art,'prop').errors.join(' '),/border/);
});

test('a wide strip of grass attached underneath a house is rejected',()=>{
  const art=image();art.rect(23,20,55,56,140,69,50);
  for(let y=12;y<22;y++)art.rect(39-(y-12),y,39+(y-12),y,115,58,86);
  art.rect(7,57,71,68,31,124,35);
  assert.match(inspectPixels(art,'building').errors.join(' '),/grassy-green shelf/);
});

test('existing art is protected by its exact hash; all new or modified files require review',()=>{
  const baseline=new Map([['assets/known.webp','abc']]);
  assert.equal(inventoryDecision('assets/known.webp','abc',baseline,false),'legacy');
  assert.equal(inventoryDecision('assets/known.webp','changed',baseline,false),'missing');
  assert.equal(inventoryDecision('assets/new.webp','new',baseline,false),'missing');
  assert.equal(inventoryDecision('assets/new.webp','new',baseline,true),'review');
});

test('asset inventory covers the live map, images in game folders, and SVG sprites',()=>{
  const files=findArtwork();
  assert.ok(files.includes('village-2d/willowmere-overworld-lamps-v2.png'));
  assert.ok(files.includes('assets/hollow-pilgrim-v1.svg'));
  assert.ok(files.includes('healer/healer-house-v1.webp'));
  assert.ok(!files.some(f=>f.startsWith('migration-source/')));
});

test('the repository-wide cutout manifest actually passes its gate',()=>{
  const run=spawnSync(process.execPath,['tools/assets/check-cutouts.mjs'],{
    cwd:new URL('../',import.meta.url),encoding:'utf8'
  });
  assert.equal(run.status,0,run.stderr+'\n'+run.stdout);
  assert.match(run.stdout,/0 problems/);
});
