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
 assert.equal(STOCK.length,17);
 assert.deepEqual(icons.ids,STOCK.map(({id})=>id));
 assert.equal(icons.url('toString'),null);
 const alphaHashes=new Set();
 for(const {id} of STOCK){
  const uri=icons.url(id);
  const svg=id==='wooden-shield'?page(uri.slice(1)):decodeURIComponent(uri.split(',')[1]);
  if(id==='wooden-shield'){
   assert.equal(uri,'/assets/wooden-shield-v1.svg');
   assert.match(svg,/<image\b[^>]*href="data:image\/(?:png|webp);base64,/,'shield miniature uses the actual painted combat shield');
  }else assert.match(uri,/^data:image\/svg\+xml,/);
  // Skia does not paint data-URI raster images nested inside SVG. Inspect the
  // identical embedded bytes, as the shared cutout gate does; browser QA
  // checks the wrapper itself in the actual shop and Pack.
  const embedded=id==='wooden-shield'&&svg.match(/<image\b[^>]*href="data:image\/(?:png|webp);base64,([A-Za-z0-9+/=]+)"/);
  const image=await loadImage(embedded?Buffer.from(embedded[1],'base64'):Buffer.from(svg));
  if(id!=='wooden-shield')assert.deepEqual([image.width,image.height],[64,64]);
  const g=createCanvas(44,44).getContext('2d');
  g.drawImage(image,0,0,44,44);
  const a=Buffer.from(g.getImageData(0,0,44,44).data.filter((_,i)=>i%4===3));
  assert.equal(a[0],0);assert(a.filter(k=>k>200).length>300, id);
  alphaHashes.add(createHash('sha256').update(a).digest('hex'));
 }
 assert.equal(alphaHashes.size,STOCK.length,'each silhouette differs, not only its palette');
});

test('Pack uses the same painted shield picture as Torren rather than an unrelated catalogue plate',async()=>{
 const inventory=require('../assets/willowmere-inventory.js');
 const {art,tile}=await import('../assets/collection-view.mjs');
 const item=inventory.ownedGear({shopOwned:{'wooden-shield':true}}).find(item=>item.id==='wooden-shield');
 assert.equal(item.picture,icons.url(item.id));
 const shield={...item,kind:'gear',state:'Owned'};
 assert.match(art(shield),/<img class="wc-art"[^>]*src="\/assets\/wooden-shield-v1\.svg"/);
 assert.match(tile(shield,{}),/src="\/assets\/wooden-shield-v1\.svg"/);
});

test('Shop and archive render decorative icons in stock rows, independent of disabled quest and purchase states',()=>{
 for(const file of ['shop/index.html','dist/shop/index.html']){
  const html=page(file);
  assert.ok(html.includes('/shop/stock-icons.js?v='+(file.startsWith('dist/')?'stock1':'regular-shields1')));
  assert.match(html,/icon\.className='gear-icon';icon\.alt='';icon\.width=44;icon\.height=44/);
  assert.match(html,/icon\.src=window\.WillowmereStockIcons\.url\(item\.id\)/);
  assert.match(html,/button\.disabled=isEquipped\|\|locked\|\|\(!isOwned&&gold<item\.cost\);button\.onclick=\(\)=>buy\(item\.id\);row\.append\(icon,about,button\)/);
 }
});
