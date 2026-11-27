import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import test from 'node:test';
const require=createRequire(import.meta.url);
const {loadImage,createCanvas}=require('@napi-rs/canvas');
const {STOCK}=require('../assets/willowmere-inventory.js');
const icons=require('../shop/stock-icons.js');
const page=(name)=>readFileSync(new URL('../'+name,import.meta.url),'utf8');

test('Every Worn Shield stock entry has its own painterly miniature with usable 44px alpha',async()=>{
 assert.equal(STOCK.length,16);
 assert.deepEqual(icons.ids,STOCK.map(({id})=>id));
 assert.equal(icons.url('toString'),null);
 const alphaHashes=new Set();
 for(const {id} of STOCK){
  const uri=icons.url(id);assert.match(uri,/^data:image\/svg\+xml,/);
  const svg=decodeURIComponent(uri.split(',')[1]);
  const image=await loadImage(Buffer.from(svg));
  assert.deepEqual([image.width,image.height],[64,64]);
  const g=createCanvas(44,44).getContext('2d');
  g.drawImage(image,0,0,44,44);
  const a=Buffer.from(g.getImageData(0,0,44,44).data.filter((_,i)=>i%4===3));
  assert.equal(a[0],0);assert(a.filter(k=>k>200).length>300, id);
  alphaHashes.add(createHash('sha256').update(a).digest('hex'));
 }
 assert.equal(alphaHashes.size,STOCK.length,'each silhouette differs, not only its palette');
});

test('Shop and archive render decorative icons in stock rows, independent of disabled quest and purchase states',()=>{
 for(const file of ['shop/index.html','dist/shop/index.html']){
  const html=page(file);
  assert.ok(html.includes('/shop/stock-icons.js?v='+(file.startsWith('dist/')?'stock1':'greatswords1')));
  assert.match(html,/icon\.className='gear-icon';icon\.alt='';icon\.width=44;icon\.height=44/);
  assert.match(html,/icon\.src=window\.WillowmereStockIcons\.url\(item\.id\)/);
  assert.match(html,/button\.disabled=isEquipped\|\|locked\|\|\(!isOwned&&gold<item\.cost\);button\.onclick=\(\)=>buy\(item\.id\);row\.append\(icon,about,button\)/);
 }
});
