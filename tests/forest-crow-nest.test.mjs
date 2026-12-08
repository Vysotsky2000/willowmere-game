import {expandVillageBoot} from '../tools/village-boot.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {createContext,Script} from 'node:vm';

const require=createRequire(import.meta.url);
const forest=require('../village-2d/forest-exploration.js');
const loot=require('../assets/willowmere-loot.js');
const inventory=require('../assets/willowmere-inventory.js');
const village=readFileSync(new URL('../village-2d/index.html',import.meta.url),'utf8');

test('crow nest occupies a known passable thicket, with its own interact action',()=>{
  assert.equal(forest.zoneAt(forest.crowNest)?.id,'western-thicket');
  assert.equal(forest.nearCrowNest({x:125,y:550}),true);
  assert.equal(forest.nearCrowNest({x:250,y:550}),false);
  assert.match(village,/if\(b\.id==='forestNest'\)\{inspectForestNest\(\);return;\}/);
  assert.match(village,/if\(forest\.nearCrowNest\(hero\)&&forest\.zoneAt\(hero\)\)/);
  assert.match(village,/action==='forest-nest-offer'/);
  assert.match(village,/creature-dusk-crow-v1\.webp/);
  assert.match(expandVillageBoot(village),/forest-exploration\.js\?v=forest2/);
});

test('math-and-Spot bird encounter grants one owned cap, and failure starts a crow fight',()=>{
  const start=village.indexOf('function inspectForestNest()');
  const end=village.indexOf('function enterAlchemistWorkshop()',start);
  assert(start>0&&end>start);
  const state={story:{},shopOwned:{},xp:5,gold:3};
  let onComplete,saveCount=0,enemy=null,panel=null;
  const context=createContext({
    window:{WillowmereLoot:loot,WillowmereSkillChallenge:{open:opts=>{onComplete=opts.onComplete;assert.equal(opts.skillName,'Spot');}}},
    readProgress:()=>state,saveProgress:()=>{saveCount++;},statNumber:Number,skillBonus:()=>2,
    closeSheet:()=>{},questPanel:(...args)=>{panel=args;},toast:()=>{},launchEncounter:foe=>{enemy=foe;}
  });
  new Script(village.slice(start,end)+';globalThis.quest={inspectForestNest,offerToForestCrow};').runInContext(context);
  context.quest.inspectForestNest();
  assert.match(panel[0],/feather thief/i);
  context.quest.offerToForestCrow();onComplete({success:false});
  assert.equal(enemy,'crow');
  assert.equal(saveCount,0);
  context.quest.offerToForestCrow();onComplete({success:true});
  assert.equal(state.story.forestCrowNestBefriended,true);
  assert.equal(inventory.owns(state,'leather-cap'),true);
  assert.equal(state.xp,9);
  assert.equal(state.gold,5);
  assert.equal(saveCount,1);
  context.quest.offerToForestCrow();onComplete({success:true});
  assert.equal(saveCount,1,'repeat visits cannot duplicate rewards');
  context.quest.inspectForestNest();
  assert.match(panel[0],/crow remembers/i,'crow remains friendly after its quest');
});
