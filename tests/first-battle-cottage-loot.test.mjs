import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
const require=createRequire(import.meta.url);
const loot=require('../assets/willowmere-loot.js');
const inventory=require('../assets/willowmere-inventory.js');
const page=(p)=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const victory={source:'roam',eligible:true};

test('One first-world victory at level one permanently awards both quest items to that hero only',()=>{
 const a={level:1,skills:{'Open Lock':0},story:{},inventory:{}};
 const b=structuredClone(a);
 assert.deepEqual(loot.awardFirstBattle(a,victory),{lockpicks:true,map:true});
 assert.equal(a.story.firstBattleLootClaimed,true);
 assert.equal(a.story.lockpicksFound,true);
 assert.equal(a.inventory.lockpickTools,true);
 assert.equal(a.inventory.healerCottageMap,true);
 assert.match(inventory.KEEPSAKES.healerCottageMap.name,/Healer’s Cottage/);
 assert(!b.inventory.lockpickTools);assert(!b.inventory.healerCottageMap);
 assert.equal(loot.awardFirstBattle(JSON.parse(JSON.stringify(a)),victory),null);
 assert.equal(a.level,1);assert.equal(a.skills['Open Lock'],0);
});
test('Ineligible scenes do not consume eligibility and old lockpicks are not awarded twice',()=>{
 const s={inventory:{lockpickTools:true},story:{lockpicksFound:true}};
 for(const source of ['healer','tavern','library','cottage','cat','forest',''])assert.equal(loot.awardFirstBattle(s,{source,eligible:true}),null);
 assert.equal(loot.awardFirstBattle(s,{source:'roam',eligible:false}),null);
 s.testKit=true;assert.equal(loot.awardFirstBattle(s,victory),null);s.testKit=false;
 assert.equal(s.story.firstBattleLootClaimed,undefined);
 assert.deepEqual(loot.awardFirstBattle(s,victory),{lockpicks:false,map:true});
 assert.equal(loot.awardFirstBattle(s,victory),null);
});
test('Real village launch authorizes only matching combat/character, and victory saves before showing loot',()=>{
 const combat=page('combat/index.html'),village=page('village-2d/index.html');
 const section=combat.split('M.victory=function(){')[1].split('M.defeat=function(){')[0];
 assert.match(section,/encounterParams\.get\('villageEncounter'\)===b\.id/);
 assert.match(section,/origin\[0\]===M\.KEY&&origin\[1\]===b\.id&&origin\[2\]===adventure/);
 assert.match(section,/awardFirstBattle[\s\S]+const saved=M\.save\([\s\S]+if\(!saved\)[\s\S]+M\.open\(/);
 assert.match(combat,/M\.defeat=function\(\)\{[\s\S]{1,120}removeItem\('willowmere-first-battle-origin'\)/);
 assert.match(village,/!window\.WillowmereSixWin\.gameMode\(location\.search\)\|\|readProgress\(\)\.testKit/);
 assert.match(village,/const natural=typeof forcedFoe!=='string';/);
 assert.match(village,/const ticket=\[saveKey,foe,token,natural\];/);
 assert.match(village,/setItem\('willowmere-first-battle-origin',JSON\.stringify\(ticket\)\)/);
 assert.match(village,/const \[x,y\]=building\.entry,target=\{x,y\}/);
 assert.match(village,/id:'healerDoor'[\s\S]{1,100}entry:\[438,563\][\s\S]{1,45}dc:10/);
 assert.match(village,/inventory\.healerCottageMap\)showVillageMap\('healer'\)/);
});
