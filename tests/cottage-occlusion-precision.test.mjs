import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const layout=require('../forest-cottage/cottage-geometry.js');
const indoor=require('../indoor-geometry.js');

const parts=id=>layout.cutouts.filter(piece=>piece.id===id||piece.id.startsWith(id+'-'));
const covered=(pieces,x,y)=>pieces.some(piece=>indoor.inside(piece.points,x,y));

test('cottage chair spindles, feet and rails do not fill surrounding floor',()=>{
 const chair=parts('rocking-chair');
 assert(chair.length>=9,'the two rocking rails and open spindle gaps require independent silhouettes');
 for(const [x,y] of [[800,620],[805,675],[820,690],[850,860],[886,865],[920,915]])
  assert(!covered(chair,x,y),`chair must leave empty space at ${x},${y}`);
 assert(covered(chair,875,603),'the wooden top rail must still occlude someone behind it');
 assert(covered(chair,870,760),'the padded seat must still cover the hero when appropriate');
 assert(parts('rocking-chair').some(p=>p.id==='rocking-chair-left-rocker'));
 assert(parts('rocking-chair').some(p=>p.id==='rocking-chair-right-rocker'));
});

test('fireplace mask tracks the hearth silhouette instead of repainting open floor',()=>{
 const hearth=parts('hearth');
 assert.equal(hearth.length,1);
 for(const [x,y] of [[190,530],[184,620],[193,740],[193,780],[190,822]])
  assert(!covered(hearth,x,y),`fireplace must not erase the hero on floor at ${x},${y}`);
 for(const [x,y] of [[105,520],[126,680],[126,790],[110,840]])
  assert(covered(hearth,x,y),`the painted hearth still occludes at ${x},${y}`);
});

test('physical cottage furniture rejects feet entering solid objects without blocking adjacent floor',()=>{
 const g=indoor.create(layout);
 for(const [x,y] of [[790,800],[860,780],[865,870]])
  assert(!g.walkable(x,y),`feet must not enter chair at ${x},${y}`);
 for(const [x,y] of [[725,835],[735,780],[781,925],[830,705]])
  assert(g.walkable(x,y),`floor adjacent to chair must remain walkable at ${x},${y}`);
 for(const [x,y] of [[140,760],[175,770],[150,810]])
  assert(!g.walkable(x,y),`visible fireplace cannot be traversed at ${x},${y}`);
 for(const [x,y] of [[214,755],[241,836],[204,895]])
  assert(g.walkable(x,y),`floor beside the hearth must remain open at ${x},${y}`);
});

test('bell table leaves open floor and its underside visible around the hero',()=>{
 const table=parts('blue-handbell-table');
 assert(table.length>=5);
 for(const [x,y] of [[112,1184],[115,1280],[238,1200]])
  assert(!covered(table,x,y),`table must not repaint open floor at ${x},${y}`);
 assert(covered(table,130,1080),'tabletop must remain in the foreground');
 assert(parts('blue-handbell-table').every(p=>p.depth<=1294),
  'table must stop occluding at its real feet, not extend into the floor');
});

test('right cabinet stops at its feet and cannot hide the hero on empty planks',()=>{
 const cabinet=parts('right-cabinet');
 assert(cabinet.length>=3);
 for(const [x,y] of [[880,1330],[835,1150]])
  assert(!covered(cabinet,x,y),`cabinet must not cover empty floor at ${x},${y}`);
 assert(covered(cabinet,900,1200),'the solid cabinet front still masks correctly');
 assert(cabinet.every(p=>p.depth<=1288),'cabinet depth must match its actual wooden base');
});

test('ground contacts block furniture without declaring clear front planks solid',()=>{
 const geometry=indoor.create(layout);
 assert(!geometry.walkable(900,1249),'cabinet feet remain solid');
 assert(geometry.walkable(900,1300),'clear planks in front of the cabinet remain open');
 assert(!geometry.walkable(865,870),'rocking chair rockers remain solid');
 assert(geometry.walkable(690,1050),'open planks beside the chair remain walkable');
});
