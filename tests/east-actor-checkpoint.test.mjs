import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import geometry from '../indoor-geometry.js';

const read=file=>readFileSync(new URL('../east-village/'+file,import.meta.url),'utf8');
const env={window:{}};
for(const file of ['layout.js','blackwater-layout.js'])runInNewContext(read(file),env);
const room='street',layout=env.window.WillowmereEastLayout.rooms[room];
const [,w,h]=read('art/'+layout.art+'.svg').match(/width="(\d+)" height="(\d+)"/);
const width=layout.worldWidth||1000,height=width*h/w;
const point=([x,y])=>[x*width/100,y*height/100];
const floor=layout.floor.map(point),laneFloor=(layout.laneFloor||[]).map(poly=>poly.map(point));
const [x,y]=point([layout.npc.x,layout.npc.y]);
const actor={x,y},hero={};
const source=read('world.js');
const ctx={room,layout,hero,width,height,floor,laneFloor,actor,inside:geometry.inside,story:{},
  id:room,targets:[],point:(...p)=>{const [x,y]=p.map(Number);return {x:x*width/100,y:y*height/100};},
  streetBounds:true,syncActor:()=>{},chapter:{guidance:()=>({target:null})}};
const from=source.indexOf('        const version=id===');
const to=source.indexOf('        if(version&&spawn.id)',from);
assert.ok(from>=0&&to>from);
const {walkable,resolve}=runInNewContext(source.slice(source.indexOf('  function onActorFeet('),source.indexOf('  function streetCrossings('))+
  'function resolve(entry){'+source.slice(from,to)+'return [spawn.x,spawn.y];}({walkable,resolve})',ctx);
function resume(x,y){
  return Array.from(resolve({room:'street',streetVersion:layout.checkpointVersion,x,y}));
}

test('rounding next to Nera cannot leave feet inside her on reload',()=>{
  assert.equal(walkable(899.9,346.62),true);
  assert.equal(walkable(900,347),false);
  assert.deepEqual(resume(900,347),[900,346]);
  assert.match(source,/if\(streetBounds&&restored\)syncActor\(\);/);
});

test('restore only invalid feet on the same lane; no Nera or clear feet stay put',()=>{
  assert.deepEqual(resume(885,345),[885,345]);
  ctx.actor=null;
  assert.deepEqual(resume(901,351),[901,351]);
  ctx.actor=actor;
  const [a,b]=resume(901,351);
  assert.ok(walkable(a,b));
  assert.ok(Math.hypot(a-901,b-351)<5);
  assert.deepEqual(resume(a,b),[a,b]);
});
