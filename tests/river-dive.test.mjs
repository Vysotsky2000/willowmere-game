import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import dive from '../village-2d/river-dive.js';
import fishing from '../assets/river-fishing.js';
import search from '../village-2d/hidden-search.js';
const file=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const html=file('village-2d/index.html');
const part=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));

test('Dive is an optional skill earned after reaching the riverbed and deliberately resurfacing',()=>{
 const saved={xp:2,gold:8,inventory:{riverPerch:true},story:{healerRescued:true}};
 const actual=dive.begin(),shallower=dive.move(actual,'shallower');
 assert.equal(shallower,actual);assert.equal(dive.move(actual,'unknown'),actual);
 assert.equal(dive.finish(saved,dive.move(actual,'surface')),false);
 const two=dive.move(dive.move(actual,'deeper'),'deeper');
 assert.deepEqual(two,{depth:2,breath:3,reachedBed:true,end:null});
 assert.equal(dive.move(two,'deeper'),two);
 assert.equal(dive.finish(saved,two),false);
 const surface=dive.move(two,'surface');
 assert.equal(dive.finish({...saved,testKit:true},surface),false);
 assert.equal(dive.finish(saved,surface),true);
 const reloaded=JSON.parse(JSON.stringify(saved));
 assert.equal(dive.learned(reloaded),true);assert.equal(dive.finish(reloaded,surface),false);
 assert.deepEqual(reloaded,{xp:2,gold:8,inventory:{riverPerch:true},story:{healerRescued:true,riverDiveLearned:true}});
});
test('Breath counts real movement rather than time, runs out safely and does not unlock Dive',()=>{
 let run=dive.begin();
 for(const move of ['deeper','deeper','shallower','deeper','shallower'])run=dive.move(run,move);
 assert.equal(run.end,'air');assert.equal(run.breath,0);assert(run.reachedBed);
 assert.equal(dive.move(run,'surface'),run);
 const saved={};assert.equal(dive.finish(saved,run),false);assert.deepEqual(saved,{});
});
test('Practice is at the surveyed east bank and can coexist with Fish without overlapping Search',()=>{
 assert(dive.at(fishing.spot,()=>true));assert(!dive.at(fishing.spot,()=>false));
 assert(!dive.at({x:dive.spot.x+27,y:dive.spot.y},()=>true));
 assert(search.sites.every(p=>Math.hypot(p.x-dive.spot.x,p.y-dive.spot.y)>p.r+dive.spot.radius));
 const nearby=part('    function updateNearby(){','    const swimButton=');
 assert.match(nearby,/refreshFishButton/);assert.match(nearby,/diveButton.hidden=!searchAvailable\(\)\|\|!diveHere\(\)/);
 assert.match(nearby,/swimButton.hidden=!swimNear/);
});
test('Live controls always offer Surface, return to the exact bank and update the active hero once',()=>{
 const shade={hidden:true},button={hidden:false},hero={...dive.spot};
 let state={story:{},inventory:{riverPerch:true},gold:12},key='slot-one',writes=0,positionSaves=0,body='',focused='',blocked=false;
 const scope={window:{WillowmereDive:dive},document:{querySelector:()=>button},hero,diveRun:null,sheetShade:shade,
   profiles:{saveKey:()=>key},readProgress:()=>structuredClone(state),saveProgress:s=>{state=structuredClone(s);writes++;},
   searchAvailable:()=>shade.hidden&&!blocked,free:()=>true,lineFree:()=>true,saveVillagePosition(){positionSaves++;state.villagePosition={x:hero.x,y:hero.y};},
   sheetContent:{querySelector:s=>({focus(){focused=s;}})},
   openSheet(html){scope.diveRun=null;shade.hidden=false;body=html;},
   closeSheet(){scope.diveRun=null;shade.hidden=true;body='';}};
 vm.runInNewContext(part('    const dive=','    const fishing='),scope);
 blocked=true;button.onclick();assert.equal(body,'');blocked=false;
 button.onclick();assert.equal(positionSaves,1);assert.deepEqual(state.villagePosition,{x:1301,y:574});assert.match(body,/Surface now/);assert.match(body,/Breath: 5 \/ 5/);assert.match(body,/dive-shallower" disabled/);
 scope.actDive('deeper');assert.match(body,/Between the reeds/);assert.match(body,/Breath: 4 \/ 5/);
 scope.actDive('deeper');assert.match(body,/At the riverbed/);assert.match(focused,/dive-surface/);
 scope.closeSheet();scope.actDive('surface');assert.equal(writes,0);
 button.onclick();scope.actDive('deeper');scope.actDive('deeper');key='slot-two';scope.actDive('surface');
 assert.equal(writes,0);scope.closeSheet();
 button.onclick();
 for(const action of ['deeper','deeper','shallower','deeper','shallower'])scope.actDive(action);
 assert.match(body,/float back.*safely/);assert.equal(writes,0);scope.closeSheet();
 button.onclick();scope.actDive('deeper');scope.actDive('deeper');scope.actDive('surface');
 assert.match(body,/Dive learned!/);assert.equal(writes,1);assert(dive.learned(state));assert.deepEqual(hero,dive.spot);
 scope.actDive('surface');assert.equal(writes,1);assert.equal(state.gold,12);assert.equal(state.inventory.riverPerch,true);
 assert.match(html,/WillowmereDive\?\.learned\(s\).*Dive/);
});
