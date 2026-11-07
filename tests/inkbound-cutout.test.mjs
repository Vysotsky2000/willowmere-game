import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {loadImage,createCanvas}=require('@napi-rs/canvas');

const relative='../house-books/inkbound-librarian-cutout-v2.svg';

test('the Inkbound Librarian combat image has real alpha, not a library backdrop',async()=>{
  const svg=readFileSync(new URL(relative,import.meta.url),'utf8');
  const embedded=svg.match(/href="data:image\/webp;base64,([A-Za-z0-9+/=]+)"/);
  assert.ok(embedded,'expect the original transparent WebP packed for the text-only publisher');
  const img=await loadImage(Buffer.from(embedded[1],'base64'));
  const canvas=createCanvas(img.width,img.height),ctx=canvas.getContext('2d');
  ctx.drawImage(img,0,0);
  const {data}=ctx.getImageData(0,0,img.width,img.height);
  const alpha=(x,y)=>data[(y*img.width+x)*4+3];
  for(const [x,y] of [[0,0],[img.width-1,0],[0,img.height-1],[img.width-1,img.height-1],[8,Math.floor(img.height/2)]])
    assert.ok(alpha(x,y)<24,`unexpected backdrop at ${x},${y}`);
  assert.ok(alpha(Math.floor(img.width/2),Math.floor(img.height/2))>220,'character torso should be opaque');
  const transparent=data.filter((_,index)=>index%4===3&&data[index]<24).length/(data.length/4);
  assert.ok(transparent>.25,'scenery should not fill most of the image');
});

test('combat uses the alpha cutout, while dialogue keeps the original illustrated portrait',()=>{
  const combat=readFileSync(new URL('../combat/index.html',import.meta.url),'utf8');
  const archivedCombat=readFileSync(new URL('../dist/combat/index.html',import.meta.url),'utf8');
  const library=readFileSync(new URL('../house-books/index.html',import.meta.url),'utf8');
  assert.match(combat,/image\('ink-wraith','\/house-books\/inkbound-librarian-cutout-v2\.svg'\)/);
  assert.match(archivedCombat,/image\('ink-wraith','\/house-books\/inkbound-librarian-cutout-v2\.svg'\)/);
  assert.match(library,/inkArt='\.\/inkbound-librarian-v1\.webp'/);
});
