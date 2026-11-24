import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createContext,Script} from 'node:vm';
import test from 'node:test';

const read=(path)=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const healer=read('healer/index.html');
const layout=read('indoor-layouts.js');
const geometry=read('indoor-geometry.js');
const foreground=read('healer/foreground-alpha.js');

test('healer uses painted alpha fragments, never a clipped background or a pasted wood rectangle',()=>{
  assert.doesNotMatch(healer,/wallBoards|paintWoodFace|paintWoodAndFixtures/);
  assert.doesNotMatch(layout,/wooden-plank-infill|staticRedraw|image:'boards'/);
  assert.match(healer,/g\.drawImage\(map,0,0,W,H\)/);
  assert.match(healer,/WillowmereHealerForeground\.create\(map,indoorLayout\.cutouts\)/);
  assert.match(healer,/WillowmereHealerForeground\.draw\(g,foreground,hero,290,257\)/);
  assert.doesNotMatch(healer,/geometry\.foreground\(/);
  assert.match(layout,/polygon\('stone-alcove-wall-face'/);
});

test('the solid right stone alcove is foreground alpha while only furniture bases collide',()=>{
  const context=createContext({window:{}});
  new Script(geometry,{filename:'indoor-geometry.js'}).runInContext(context);
  new Script(layout,{filename:'indoor-layouts.js'}).runInContext(context);
  new Script(foreground,{filename:'healer/foreground-alpha.js'}).runInContext(context);
  const engine=context.window.WillowmereIndoorGeometry;
  const room=engine.create(context.window.WillowmereIndoorLayouts.healer);
  const alpha=context.window.WillowmereHealerForeground;
  const wall=room.cutouts.find(piece=>piece.id==='stone-alcove-wall-face');
  assert(wall);
  assert.equal(wall.image,undefined,'no artificial texture source should replace the stone');
  assert(alpha.OUTLINES['stone-alcove-wall-face']?.length,'solid right-hand masonry must cover a hero standing behind it');
  assert(alpha.OUTLINES['right-upper-beam']?.length,'real beams still get transparent foreground silhouettes');
  assert.equal(room.walkable(850,641),false,'the workbench adjoins masonry, with no rear passage');
  assert.equal(room.walkable(685,740),true,'the floor to the left of the table remains walkable');
  assert.equal(room.walkable(850,718),false,'workbench still blocks the feet');
  assert.equal(room.walkable(370,795),true,'painted floor beside the fireplace stays open');
  assert.equal(room.walkable(180,780),false,'boots cannot enter the painted firebed');
  assert.equal(room.walkable(180,848),false,'the fireplace stones have a real collision footprint');
});
