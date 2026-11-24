import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import test from 'node:test';

const require=createRequire(import.meta.url);
const {tavern}=require('../indoor-layouts.js');
const layout=require('../indoor-geometry.js').create(tavern);
const walk=p=>layout.walkable(...p);
function swept(a,b){
 const n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/2));
 for(let i=0;i<=n;i++)if(!walk(a.map((v,j)=>v+(b[j]-v)*i/n)))return false;
 return true;
}

test('every main table and the bar reject north, front and flank approaches',()=>{
 const routes=[
  ['northwest north',[210,580],[210,690],1,622,624],
  ['northwest east bench',[373,790],[210,790],0,352,355],
  ['northeast north',[742,550],[742,680],1,597,600],
  ['northeast west bench',[560,780],[722,780],0,580,584],
  ['southwest north',[245,963],[245,1110],1,978,981],
  ['southwest east bench',[427,1145],[245,1145],0,388,391],
  ['round table north',[787,1025],[787,1140],1,1054,1059],
  ['round table west',[599,1122],[787,1122],0,701,706],
  ['fireplace eastern apron',[288,440],[225,440],0,264,268],
  ['bar west',[505,383],[650,383],0,551,555],
  ['bar front between stools',[732,490],[732,400],1,444,448],
  ['bar rear shelf-side lane',[800,260],[800,315],1,272,276],
 ];
 for(const [label,a,b,ax,lo,hi] of routes){
  assert(walk(a),`${label}: start on floor`);
  assert(!swept(a,b),`${label}: cannot cross the furniture`);
  const step=Math.sign(b[ax]-a[ax])*.1; let point=a.slice();
  while(true){const c=point.slice();c[ax]+=step;if(!walk(c))break;point=c;}
  assert(point[ax]>=lo&&point[ax]<=hi,`${label}: stop beside the physical edge, at ${point}`);
 }
 for(const p of [[214,750],[746,812],[234,1140],[790,1114],[772,330],[670,459],[782,466],[894,463],[747,1252]])
  assert(!walk(p),`no legal boot location on the solid interior or stools: ${p}`);
});

test('inner perimeter stops boots, aisles remain open, and the closed exit can be approached but not crossed',()=>{
 for(const [start,end] of [[[80,997],[45,997]],[[939,985],[977,985]],[[460,275],[460,202]],[[350,1305],[350,1430]],[[700,1305],[700,1430]],[[512,1290],[512,1460]]]){
  assert(walk(start));assert(!swept(start,end),`cannot walk through a physical wall from ${start}`);
 }
 for(const [start,end] of [[[512,1290],[512,1374]],[[500,570],[500,1260]],[[947,650],[947,960]],[[370,963],[560,963]],[[304,440],[535,440]]])
  assert(swept(start,end),`clear walking route remains open from ${start} to ${end}`);
 assert(!walk([512,1376]),'boots stop at the near face of the closed door');
 for(const p of [[842,1345],[930,1340]])assert(!walk(p),`visible pantry object is solid at ${p}`);
 for(const p of [[792,1321],[834,1305],[927,1299]])assert(walk(p),`clear pantry approach remains open at ${p}`);
});

test('original entrance, Mara, cellar, candle, pantry, and exit keep their actual nearest-interaction routes',()=>{
 const movement=require('../tavern/tavern-movement.js'),spawn={x:512,y:1290};
 const anchors=[['mara',646,468,[622,468]],['cellar',455,287,[455,287]],['candle',545,737,[545,737]],['pantry',799,1320,[799,1320]],['exit',511,1398,[512,1373]]];
 for(const [id,,,p] of anchors){
  assert(walk(p),`${id}: original approach remains on floor`);
  const nearest=anchors.map(([name,x,y])=>[name,Math.hypot(p[0]-x,p[1]-y)]).sort((a,b)=>a[1]-b[1])[0];
  assert(nearest[0]===id&&nearest[1]<136,`${id}: actual interaction priority and radius retained`);
  const route=movement.findPath(spawn,{x:p[0],y:p[1]}); assert(route,`${id}: original default spawn can path to the approach`);
  let previous=[spawn.x,spawn.y];
  for(const {x,y} of route){assert(swept(previous,[x,y]),`${id}: step cannot cut a furniture corner`);previous=[x,y];}
 }
});
