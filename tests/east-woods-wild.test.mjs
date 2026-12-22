import test from 'node:test';
import assert from 'node:assert/strict';
import {wildKinds,wildPrizes,createWildPacing,dangerAt} from '../east-woods/wild-encounters.mjs';
import {points,stops,clearLine,distance} from '../east-woods/trail-layout.mjs';
import {duel,answer,tickDuel,foes} from '../east-woods/woodland-duel.mjs';
import {createLedger} from '../east-woods/trail-ledger.mjs';
import inventory from '../assets/willowmere-inventory.js';
import combat from '../combat/legacy-encounters.js';

test('roaming encounters only count actual movement in exposed forest',()=>{
 for(const stop of stops)assert.equal(dangerAt(points[stop.at]),false,stop.at);
 assert.equal(dangerAt(points.northBank),false);
 assert.equal(dangerAt(points.lowerPier),false);
 assert.equal(dangerAt(points.meadowRun),false);
 let saved;const pacing=createWildPacing({random:()=>0,write:v=>saved=v});
 let from=points.brackenRise,to=points.northCurve;
 assert(clearLine(from,to));assert(dangerAt(from)&&dangerAt(to));
 assert.equal(pacing.advance(from,from),null);
 assert.equal(pacing.advance(points.gate,points.cross),null);
 const seq=[];let p=from;for(let i=0;i<6;i++)for(let j=1;j<=20;j++){
  const t=i%2?1-j/20:j/20,q={x:from.x+(to.x-from.x)*t,y:from.y+(to.y-from.y)*t};
  const kind=pacing.advance(p,q);if(kind)seq.push(kind);p=q;
 }
 assert(seq.length>=1);assert(seq.every(k=>wildKinds.includes(k)));for(let i=1;i<seq.length;i++)assert.notEqual(seq[i],seq[i-1]);
 pacing.persist();assert(saved.remaining>=0&&saved.remaining<=860);
 const resumed=createWildPacing({random:()=>0,read:()=>saved});assert.equal(resumed.advance(p,p),null);
});
for(const kind of wildKinds)test(kind+' uses a different woodland multiplication challenge, with safe settlement',async()=>{
 let s={xp:3,gold:4,inventory:{coldIronSword:true,gardenVegetables:2},story:{existing:true}};
 const ledger=createLedger({owner:'test',read:()=>structuredClone(s),commit:v=>(s=v,true),inventory,trained:()=>false});
 const b=duel(kind,combat.defenseQuestion,true,()=>.3);
 for(let j=0;j<6;j++){if(b.attacking)assert.match(b.exercise.question,new RegExp('^'+foes[kind].table+' × '));assert(answer(b,b.exercise.answer,b.beat));for(let i=0;i<30&&b.flash;i++)tickDuel(b,.08);}
 assert.equal(b.outcome,'won');assert.equal(ledger.challenge(kind,true),null);
 const ticket=ledger.challenge(kind,false);const result=await ledger.finish(ticket,'won',false);assert(result.ok);
 assert.equal(s.gold,4+wildPrizes[kind].gold);assert.equal(s.xp,3+wildPrizes[kind].xp);
 assert(!(await ledger.finish(ticket,'won',false)).ok);assert.deepEqual(s.inventory,{coldIronSword:true,gardenVegetables:2});assert(s.story.existing);
});
test('Fenlight victory remembers a calmed guardian across unrelated encounters',async()=>{
 let s={xp:1,gold:2,inventory:{gardenVegetables:2},story:{eastWoods:{round:0}}};
 const l=createLedger({owner:'pool',read:()=>structuredClone(s),commit:v=>(s=v,true),inventory,trained:()=>true});
 assert((await l.finish(l.challenge('fenlight',false),'won',false)).ok);
 assert.equal(s.story.eastWoods.fenlightCalmed,true);
 assert((await l.finish(l.challenge('thornboar',false),'won',false)).ok);
 assert.equal(s.story.eastWoods.fenlightCalmed,true); assert.equal(s.story.eastWoods.last.kind,'thornboar');
 assert.match(foes.fenlight.won,/not enter/);assert.equal(s.inventory.gardenVegetables,2);
});
