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
 assert(chair.length>=8,'a single filled chair outline hides the character through empty air');
 for(const [x,y] of [[800,620],[805,675],[820,690],[850,860]])
  assert(!covered(chair,x,y),`chair must leave empty space at ${x},${y}`);
 assert(covered(chair,870,610),'the wooden top rail must still occlude someone behind it');
 assert(covered(chair,870,760),'the padded seat must still cover the hero when appropriate');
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

test('foreground changes do not alter the existing furniture collision footprints',()=>{
 const geometry=indoor.create(layout);
 assert(!geometry.walkable(900,1300),'cabinet feet remain solid');
 assert(!geometry.walkable(865,870),'rocking chair rockers remain solid');
 assert(geometry.walkable(690,1050),'open planks beside the chair remain walkable');
});
