import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createContext,Script} from 'node:vm';
import test from 'node:test';

const read=(path)=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const healer=read('healer/index.html');
const layout=read('indoor-layouts.js');
const geometry=read('indoor-geometry.js');

test('healer draws only the original painted alcove without a pasted wood rectangle',()=>{
  assert.doesNotMatch(healer,/wallBoards|paintWoodFace|paintWoodAndFixtures/);
  assert.doesNotMatch(layout,/wooden-plank-infill|staticRedraw|image:'boards'/);
  assert.match(healer,/g\.drawImage\(map,0,0,W,H\)/);
  assert.match(healer,/geometry\.foreground\(g,map,hero,290,257\)/);
  assert.match(layout,/polygon\('stone-alcove-wall-face'/);
});

test('painted stone alcove retains selective hero occlusion without changing walking boundaries',()=>{
  const context=createContext({window:{}});
  new Script(geometry,{filename:'indoor-geometry.js'}).runInContext(context);
  new Script(layout,{filename:'indoor-layouts.js'}).runInContext(context);
  const engine=context.window.WillowmereIndoorGeometry;
  const room=engine.create(context.window.WillowmereIndoorLayouts.healer);
  const wall=room.cutouts.find(piece=>piece.id==='stone-alcove-wall-face');
  assert(wall);
  assert.equal(wall.image,undefined,'no artificial texture source should replace the stone');
  assert.equal(wall.depth,room.cutouts.find(piece=>piece.id==='right-upper-beam').depth);
  assert.equal(room.walkable(850,641),true,'floor behind the workbench remains passable');
  assert.equal(room.walkable(850,718),false,'workbench still blocks the feet');
  const calls=[];
  const canvas={save(){},restore(){},beginPath(){},rect(){},moveTo(){},lineTo(){},closePath(){},clip(){},drawImage(image){calls.push(image);}};
  const map={complete:true,naturalWidth:1122,naturalHeight:1402};
  room.foreground(canvas,map,{x:850,y:640},290,257);
  assert(calls.includes(map),'the original wall art should mask a hero behind the alcove');
  assert(calls.every(image=>image===map),'the foreground must never use replacement wall textures');
});
