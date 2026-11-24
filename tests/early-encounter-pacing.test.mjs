import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import pacing from '../village-2d/encounter-pacing.js';
const village=readFileSync(new URL('../village-2d/index.html',import.meta.url),'utf8');
const combat=readFileSync(new URL('../combat/index.html',import.meta.url),'utf8');

test('Starter cadence is gentle, distance driven and retires after Alden’s rescue',()=>{
 const newHero={level:1,story:{}}, returned={level:1,story:{firstBattleLootClaimed:true}};
 const rescued={level:2,story:{healerRescued:true}};
 assert.equal(pacing.nextDistance(newHero,()=>0),88);
 assert.equal(pacing.nextDistance(newHero,()=>1),102);
 assert.equal(pacing.nextDistance(returned,()=>0),140);
 assert.equal(pacing.nextDistance(returned,()=>1),181);
 for(const state of [rescued,{...newHero,testKit:true}]){
  assert.equal(pacing.nextDistance(state,()=>0),280);
  assert.equal(pacing.nextDistance(state,()=>1),440);
  assert.equal(pacing.openingGrace(state,'victory'),0);
 }
 assert.equal(pacing.openingGrace(returned,'defeat'),12000);
 assert.equal(pacing.openingGrace(newHero,'victory'),12000);
 assert.equal(pacing.openingGrace(newHero,''),0);
 assert.match(village,/canEncounterAt\(hero.x,hero.y\)[\s\S]+now>=encounter.readyAt\)launchEncounter/);
 assert.match(village,/data-sheet-action="find-battles"/);
 assert.match(village,/if\(main&&free\(target.x,target.y\)&&lineFree\(main.end,target\)\)return \[\.\.\.main.points,target\]/);
});

test('Practice award is shown, exclusive to real normal common encounters at level one and reaches existing XP target by four victories',()=>{
 const state={level:1,story:{}};
 for(const id of ['crow','slime','rat','beetle'])assert.equal(pacing.starterVictoryBonus(state,id,'roam',true),16);
 for(const id of ['hound','rat-duke','night-witness','briar-revenant','candlegrin','moonshade'])assert.equal(pacing.starterVictoryBonus(state,id,'roam',true),0);
 assert.equal(pacing.starterVictoryBonus(state,'rat','roam',false),0);
 assert.equal(pacing.starterVictoryBonus(state,'rat','tavern',true),0);
 assert.equal(pacing.starterVictoryBonus({...state,level:2},'slime','roam',true),0);
 assert.equal(pacing.starterVictoryBonus({...state,testKit:true},'slime','roam',true),0);
 assert.equal(pacing.starterVictoryBonus({...state,story:{healerRescued:true}},'slime','roam',true),0);
 assert(4*(8+16+1)>=100);
 assert.match(combat,/firstBattleEligible&&origin\?\.\[3\]===true/);
 assert.match(combat,/var battleXP=b.enemy.xp\+starterBonus;\nM.gainXP\(battleXP\)/);
 assert.match(combat,/Includes \+'\+starterBonus\+' XP for early practice/);
 assert.match(combat,/70\+M.s.level\*30/);
});
