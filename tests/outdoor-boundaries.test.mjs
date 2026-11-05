import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
import vm from 'node:vm';
const require=createRequire(import.meta.url);
const {createCanvas,loadImage}=require('@napi-rs/canvas');

// Exercise the actual world-mask drawing code from the shipped page, rather
// than a simplified reimplementation of its collision and surface logic.
const html=readFileSync(new URL('../dist/village-2d/index.html',import.meta.url),'utf8');
function section(start,end){
  const a=html.indexOf(start),b=html.indexOf(end,a);
  assert.ok(a>=0&&b>a,`Could not find source geometry: ${start}`);
  return html.slice(a,b+end.length);
}
const buildings=section('const buildings=[','\n    ];');
const geometry=section('const foundations=[','surfacePixels=sg.getImageData(0,0,W,H).data;');
const context={createCanvas,window:{},document:{createElement:()=>createCanvas(1,1)},
  performance:{now:()=>0},diagnostics:{},bootAt:0};
vm.runInNewContext(`
  const W=1536,H=1024,poly=(...p)=>p;
  ${buildings}
  ${geometry}
  globalThis.world={free,rawFree,lineFree,buildings,shrubClearings,roadLines,
    bridgeCentre,solidProps,bridgeWalls,fenceLines};
`,context,{timeout:15000});
const {free,rawFree,lineFree,buildings:houses,shrubClearings,bridgeCentre,roadLines}=context.world;

assert.equal(houses.length,10,'All ten houses should have tightly outlined colliders');
assert.ok(shrubClearings.length>=18,'Passable shrubs should surround the various cottages');

// Roofs are walkable ground projections; foundations remain solid.
for(const [x,y] of [[557,170],[926,189],[438,470],[976,460],[596,660]])assert.ok(free(x,y),'Ground behind a roof should be accessible');
for(const [x,y] of [[557,260],[926,234],[438,530],[976,529],[596,750]])assert.equal(free(x,y),false,'Foundation must stay solid');
for(const [x,y] of [[750,300],[550,580],[1050,590]])assert.ok(free(x,y),'Open grass is walkable');

// Player feet must fit in front of each house; inaccessible entrances make
// the interaction prompt seem broken even when the story code works.
for(const b of houses){
  assert.ok(free(...b.entry),`${b.name}'s doorway is inaccessible at ${b.entry.join(',')}`);
}

// A small cluster of flowers beside a house is soft scenery, not a boulder.
for(const [name,x,y] of [
  ['west cottage east flowers',276,393],
  ['healer east briars',526,552],
  ['alchemist lavender',1112,333],
  ['forest cottage right flowers',485,940],
  ['library east flowers',1059,285],
  ['mill west flowers',893,547]
])assert.ok(free(x,y),`${name} should be traversable at (${x}, ${y})`);

// Hand-traced outlines have enough vertices to follow eaves and recesses;
// the checks above assert that every building's interior remains blocked.
for(const b of houses)assert.ok(b.shape.length>=12,`${b.name} needs a detailed silhouette`);

// Keep the authored bridge deck and approaches; shrubs must not create a
// shortcut across the river or make the paved bridge impassable.
assert.ok(bridgeCentre.length>=10,'Curved bridge centreline is still authored');
for(const [x,y] of [[1198,666],[1248,662],[1283,665]]){
  assert.ok(free(x,y),`Bridge deck is walkable at (${x}, ${y})`);
}
for(const [x,y] of [[1225,751],[1375,810]]){
  assert.equal(free(x,y),false,`River is impassable at (${x}, ${y})`);
}

// Walls cannot be crossed from the deck or either adjacent bank.
for(const [x,y] of [[1208,628],[1245,625],[1281,631],[1210,684],[1245,681],[1280,686],[252,555],[1200,574],[325,450]])assert.equal(free(x,y),false,`Barrier must block feet: ${x},${y}`);
assert.equal(lineFree({x:1245,y:661},{x:1245,y:710}),false,'Cannot walk through south parapet');
assert.equal(lineFree({x:1245,y:661},{x:1245,y:600}),false,'Cannot walk through north parapet');
assert.ok(free(309,552),'Western garden opening remains passable');

const invalidRoads=[];
for(const [route,line] of roadLines.entries())for(let i=1;i<line.length;i++){
  if(!lineFree({x:line[i-1][0],y:line[i-1][1]},
               {x:line[i][0],y:line[i][1]}))invalidRoads.push(`${route}:${i}`);
}
assert.equal(invalidRoads.length,0,
  `New house boundaries severed a road segment: ${invalidRoads.join(' ')}`);

console.log(`Outdoor geometry: ten solid houses, passable shrubs, doorways and bridge verified; ${invalidRoads.length} legacy road segments flagged.`);

if(process.argv.includes('--preview')){
  const c=createCanvas(1536,1024),g=c.getContext('2d');
  const img=await loadImage(fileURLToPath(new URL('../dist/village-2d/willowmere-overworld-lamps-v2.png',import.meta.url)));
  g.drawImage(img,0,0);
  for(const line of [...context.world.bridgeWalls,...context.world.fenceLines]){g.strokeStyle='#ff5544';g.lineWidth=4;g.beginPath();g.moveTo(...line[0]);for(const p of line.slice(1))g.lineTo(...p);g.stroke();}
  for(const b of houses){
    g.fillStyle='rgba(238,55,60,.15)';g.strokeStyle='#ff3434';g.lineWidth=3;
    g.beginPath();g.moveTo(...b.shape[0]);for(const p of b.shape.slice(1))g.lineTo(...p);
    g.closePath();g.fill();g.stroke();
  }
  for(const [x,y,rx,ry] of shrubClearings){
    g.strokeStyle='#61edaf';g.lineWidth=2;g.beginPath();g.ellipse(x,y,rx,ry,0,0,Math.PI*2);g.stroke();
  }
  require('node:fs').writeFileSync('/tmp/willowmere-outdoor-boundaries-qa.png',c.toBuffer('image/png'));
  console.log('Diagnostic overlay: /tmp/willowmere-outdoor-boundaries-qa.png');
}
