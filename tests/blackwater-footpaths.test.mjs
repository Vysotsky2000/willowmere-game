import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compileFunction,runInNewContext} from 'node:vm';
import geometry from '../indoor-geometry.js';

const read=name=>readFileSync(new URL('../east-village/'+name+'.js',import.meta.url),'utf8');
const window={WillowmereIndoorGeometry:geometry};
for(const file of ['layout','blackwater-layout','night-bend'])runInNewContext(read(file),{window});
const source=read('world');
function section(a,b){
  const from=source.indexOf(a),to=source.indexOf(b,from);
  assert(from>=0&&to>from,a);
  return source.slice(from,to);
}
// Use the game's restore, routing and steering code with the actual street and quest stops.
const street=compileFunction(`
  const id='street',room=id,layout=window.WillowmereEastLayout.rooms.street;
  const width=1000,height=width*1024/1536,inside=window.WillowmereIndoorGeometry.inside;
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),point=(x,y)=>({x:width*x/100,y:height*y/100});
  const story={},hero={},chapter={label:()=>true},image=()=>null;
  let floor,laneFloor,streetBounds,targets,actor;
  ${section('function syncActor()', 'function moveToRoom(')}
  ${section('const scalePolygon=poly=>','const version=id===')}
  ${section('function onActorFeet(', 'function label(')}
  ${section('const streetTurns=', 'function step(dt)')}
  function restore(x,y){
    const entry={room,x,y,streetVersion:layout.checkpointVersion};
    actor=null;
    ${section('const version=id===','if(version&&spawn.id)')}
    return spawn;
  }
  return {hero,targets,restore,walkable,clear,pathTo,slideAlongStreet};
`,['window']);
const foot=([x,y])=>({x:x/1.536,y:y/1.536});

test('open sills, verges and the south bank connect to every street interaction',()=>{
  const {hero,targets,walkable,clear,pathTo}=street(window);
  Object.assign(hero,targets.find(t=>t.id==='exit'));
  const stones=[[310,517],[478,612],[558,690],[774,368],[809,373],[1161,550],[1324,417],
    [482,441],[269,337],[661,192],[931,201],[1464,255],[1077,709]];
  for(const goal of [...stones.map(foot),...targets]){
    const route=pathTo(goal),label=goal.id||JSON.stringify(goal);
    assert(route.length,label);
    route.forEach((p,i)=>assert(clear(i?route[i-1]:hero,p),label));
    assert.equal(route.at(-1),goal);
  }
  for(const wall of [[350,454],[339,341],[509,589],[579,541],[770,470],[853,466],[1099,268],
    [1082,470],[1040,516],[1287,427],[1322,295],[1400,419],[664,806],[743,846],[850,733]]){
    const {x,y}=foot(wall);
    assert(!walkable(x,y),String(wall));
  }
});

test('shallow joystick pushes pass the west post and follow the road outside Oren’s gate',()=>{
  const {hero,clear,slideAlongStreet}=street(window);
  function drag(start,dx,dy,steps){
    Object.assign(hero,foot(start));
    for(let n=0;n<steps;n++){
      const old={...hero},next={x:hero.x+dx,y:hero.y+dy};
      if(clear(old,next))Object.assign(hero,next);else slideAlongStreet(old,next);
      assert(clear(old,hero));
    }
  }
  assert(!clear(foot([359,466]),foot([355,484])));
  drag([364,471],-1,-.25,50);
  assert(hero.x*1.536>=357&&hero.y*1.536<457);
  assert(clear(hero,foot([377,454])));
  for(const step of [1,3,6,9]){
    drag([1140,523],step,-.2*step,Math.ceil(75/step));
    assert(hero.x*1.536>1210&&hero.y*1.536>507);
  }
});

test('old positions at newly solid feet resume locally and can walk away',()=>{
  const {hero,targets,restore,walkable,pathTo}=street(window);
  for(const [x,y,alreadyOpen=false] of [[229,302],[653,330],[550,308],[410,368],[728,150],[718,166],[899,353],[530,245,true]]){
    Object.assign(hero,restore(x,y));
    assert.equal(walkable(x,y),alreadyOpen,'only the spot behind the canopy stays open');
    assert(Math.hypot(hero.x-x,hero.y-y)<=20.001);
    assert(walkable(hero.x,hero.y));
    assert(pathTo(targets.find(t=>t.id==='bakery')).length);
  }
});
