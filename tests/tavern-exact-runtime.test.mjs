import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import movement from '../tavern/tavern-movement.js';

const page=readFileSync(new URL('../tavern/index.html',import.meta.url),'utf8');
const art=readFileSync(new URL('../tavern/tavern-interior-v1.webp',import.meta.url));

test('Tavern renders the untouched original room, and composites only isolated transparent foreground sprites',()=>{
 assert.equal(createHash('sha256').update(art).digest('hex'),'2609d75c3e72fbd1980d52ff85b360591fa2407827bfd30358851e8a853cb132');
 assert.match(page,/map\.src='\.\/tavern-interior-v1\.webp'/);
 assert.match(page,/map\.onload=\(\)=>\{if\(foregroundEngine\)foreground=foregroundEngine\.makeLayers\(map\)/);
 assert.match(page,/foregroundEngine\.draw\(g,foreground,hero,290,257\)/);
 assert.doesNotMatch(page,/geometry\.foreground|g\.clip\(/);
});

test('Tavern movement routes between true floor points without skipping blocked feet samples',()=>{
 const a={x:512,y:1290},b={x:512,y:1200};
 assert(movement.walkable(a.x,a.y));assert(movement.walkable(b.x,b.y));
 const route=movement.findPath(a,b);assert(route?.length>0);
 let from=a;
 for(const p of route){
  assert(movement.segmentOpen(from.x,from.y,p.x,p.y));from=p;
 }
 assert.deepEqual(from,b);
 const body={...a};
 movement.move(body,-2000,0);
 assert(movement.walkable(body.x,body.y));assert(body.x>0);
 assert(!movement.findPath(a,{x:-40,y:1024}));
 assert.match(page,/movement\.move\(hero,dx,dy\)/);
 assert.match(page,/movement\.findPath\(hero,p\)/);
});

test('Original quest triggers still have a nearest reachable approach through valid tapped segments',()=>{
 const trigs=[['Mara',646,468,622.5,467.5],['cellar',455,287,455,287.5],
  ['candle',545,737,545,737.5],['pantry',799,1320,800,1320],['exit',511,1398,512,1373]];
 for(const [name,tx,ty,x,y] of trigs){
  const approach={x,y},start={x:512,y:1290};
  const path=movement.findPath(start,approach);assert(path?.length,name);
  let last=start;
  for(const p of path){assert(movement.segmentOpen(last.x,last.y,p.x,p.y),name);last=p;}
  assert.deepEqual(last,approach,name);
  const distance=Math.hypot(last.x-tx,last.y-ty);
  assert(distance<136,name);
  assert(trigs.every(([other,xx,yy])=>other===name||distance<Math.hypot(last.x-xx,last.y-yy)),name);
 }
});
