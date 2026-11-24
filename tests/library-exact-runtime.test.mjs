import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import movement from '../house-books/library-movement.js';

const page=readFileSync(new URL('../house-books/index.html',import.meta.url),'utf8');
const art=readFileSync(new URL('../house-books/library-interior-v1.webp',import.meta.url));

test('Library renders the untouched original room, and composites only isolated transparent foreground sprites',()=>{
 assert.equal(createHash('sha256').update(art).digest('hex'),'244b17298361cdaf9e1fd35e92a2c6ee0b844b7db8ec9264a07d305a45ba7f1c');
 assert.match(page,/map\.src='\.\/library-interior-v1\.webp'/);
 assert.match(page,/map\.onload=\(\)=>\{if\(foregroundEngine\)foreground=foregroundEngine\.makeLayers\(map\)/);
 assert.match(page,/foregroundEngine\.draw\(g,foreground,hero,290,257\)/);
 assert.doesNotMatch(page,/geometry\.foreground|g\.clip\(/);
});

test('Library movement routes between true floor points without skipping blocked feet samples',()=>{
 const a={x:512,y:1276},b={x:512,y:1175};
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


test('Original Library quest anchors remain reachable through collision-checked tap paths',()=>{
 const anchors=[['curse',650,1000],['chronicle',455,758],['shelf',510,552],['archive',802,294],['leave',511,1415]];
 for(const [name,x,y] of anchors){
  const anchor={x,y},start={x:512,y:1276};
  const path=movement.findPath(start,anchor);assert(path?.length,name);
  let last=start;
  for(const p of path){assert(movement.segmentOpen(last.x,last.y,p.x,p.y),name);last=p;}
  assert.deepEqual(last,anchor,name);
 }
 assert(movement.walkable(512,1457),'player can approach the closed exit');
 assert(!movement.walkable(512,1459),'player cannot walk through the closed door');
});
