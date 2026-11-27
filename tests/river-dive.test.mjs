import test from 'node:test';
import assert from 'node:assert/strict';
import {diveWorld} from './helpers/current-dive-world.mjs';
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
test('Ranked cut starts once, returns to the exact bank, and only the active hero can earn Dive',()=>{
 const x=diveWorld({},true);
 x.button.onclick();x.button.onclick();
 assert.equal(x.positionWrites,1);assert.equal(x.entry.rank,4);assert(x.entry.deepBank);assert.equal(x.active,null);
 x.resolveEntry('skip');
 const active=x.active;x.resolveEntry('played');assert.equal(x.active,active);
 assert.equal(active.run.view().phase,'practice');assert(active.options.practice);
 x.toBed();x.select('other');x.surface();assert.equal(x.writes,0);x.select('hero-1');
 x.button.onclick();x.resolveEntry('pagehide');assert.equal(x.active,null);assert(!x.scope.swimChecking);
 x.button.onclick();x.resolveEntry('played');x.toBed();x.active.run.tick(100000);x.finish();assert.equal(x.writes,0);
 x.button.onclick();x.resolveEntry('played');x.toBed();x.surface();
 assert.match(x.html,/Dive learned!/);assert.equal(x.writes,1);assert(dive.learned(x.state));
 assert.equal(x.state.gold,12);assert(x.state.inventory.riverPerch);
 assert.deepEqual(x.state.villagePosition,{x:1301,y:574});
 assert.match(html,/WillowmereDive\?\.learned\(s\).*Dive/);
});
