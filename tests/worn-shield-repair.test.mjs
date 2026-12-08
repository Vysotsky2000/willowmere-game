import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import campaign from '../village-campaign.js';
import inventory from '../assets/willowmere-inventory.js';

const shop=readFileSync(new URL('../shop/index.html',import.meta.url),'utf8');
const bench=readFileSync(new URL('../shop/repair-bench.js',import.meta.url),'utf8');
const functions=(start,end)=>{
 const from=shop.indexOf(start),to=shop.indexOf(end,from+start.length);
 assert(from>=0&&to>from,start);
 return shop.slice(from,to);
};

function loadShop(save){
 let stored=JSON.stringify(save),bench=null,fail=false;
 const room={
  window:{WillowmereRepairBench:{open:options=>{bench=options;}},WillowmereInventory:inventory},
  campaign,stock:inventory.STOCK,read:()=>JSON.parse(stored),write:next=>{if(fail){fail=false;return false;}stored=JSON.stringify(next);return true;},
  story:s=>s.story,inspect:{focus(){}},say(){},speak(){},close(){},leave(){},trade(){},toast(){},questHint(){}
 };
 vm.runInNewContext(
  functions(' function owned(',' function brokenShelves(')+
  functions(' function acceptQuest(){',' function questHint(){')+
  functions(' function buy(id){'," window.addEventListener('willowmere:inventory-change'")+
  functions(' function trial(place){',' function interactAt(point){'),room);
 return {...room,denyNextWrite(){fail=true;},open(place){bench=null;room.trial(place);return bench;}};
}

const hero={
 story:{healerRescued:true,tavernQuestComplete:true,libraryQuestComplete:true,shopDoorOpen:true,wornShieldLedger:'returned'},
 inventory:{libraryRootMap:true,lockpickTools:true},shopOwned:{'patched-boots':true,'duke-needle':true},
 shopEquip:{boots:'patched-boots',weapon:'duke-needle'},weapon:1,gold:400,xp:21
};

test('Only the current repair bench opens; closed work resumes and stale callbacks cannot advance the chapter',()=>{
 let shop=loadShop(hero);
 assert.equal(shop.open('racks'),null);
 shop.buy('rusted-mail');assert.deepEqual(shop.read(),hero);
 shop.acceptQuest();assert.equal(shop.open('shelf'),null);
 const racks=shop.open('racks');assert.equal(racks.place,'racks');
 const firstPair={place:'racks',size:2,groups:1};
 racks.onProgress(firstPair);racks.onClose();
 assert.deepEqual(shop.read().story.outfitterBench,firstPair);
 shop.acceptQuest();assert.deepEqual(shop.read().story.outfitterBench,firstPair);
 shop=loadShop(shop.read());
 const resumed=shop.open('racks');
 assert.deepEqual(resumed.progress,firstPair);
 resumed.onComplete();
 const riveted=shop.read();
 assert.equal(riveted.story.outfitterStage,1);assert.equal(riveted.story.outfitterBench,undefined);
 assert.equal(riveted.gold,hero.gold);assert.equal(riveted.xp,hero.xp);
 assert.equal(campaign.canEnter(riveted,'forestCottage'),false);
 resumed.onProgress(firstPair);resumed.onComplete();shop.acceptQuest();
 assert.deepEqual(shop.read(),riveted);
 assert.equal(shop.open('racks'),null);assert.equal(shop.open('shelf').place,'shelf');
});

test('A legacy armour-stage save can finish once and buy the repaired gear at its original price',()=>{
 const oldHero={...hero,story:{...hero.story,outfitterQuest:'active',outfitterStage:1}};
 const shop=loadShop(oldHero);
 const shelf=shop.open('shelf');assert.equal(shelf.place,'shelf');
 shelf.onProgress({place:'shelf',size:4,groups:2});shelf.onComplete();
 const paid=shop.read();
 assert.deepEqual(paid,{...oldHero,gold:420,xp:31,
  story:{...oldHero.story,outfitterQuest:'done',outfitterStage:2,outfitterQuestComplete:true}});
 assert.equal(campaign.describe(paid).next,'forestCottage');
 assert.equal(campaign.canEnter(paid,'forestCottage'),true);
 assert.equal(campaign.canEnter(paid,'alchemistWorkshop'),false);
 shelf.onComplete();shelf.onProgress({place:'shelf',size:3,groups:1});shop.acceptQuest();
 assert.deepEqual(shop.read(),paid);
 const revisit=loadShop(paid);
 assert.equal(revisit.open('shelf'),null);assert.equal(revisit.open('racks'),null);
 revisit.buy('rusted-mail');const equipped=revisit.read();
 assert.equal(equipped.gold,250);assert.equal(equipped.xp,31);
 assert.equal(inventory.wornId(equipped,'torso'),'rusted-mail');assert.equal(inventory.wornId(equipped,'weapon'),'duke-needle');
 assert.equal(inventory.wornId(equipped,'boots'),'patched-boots');assert.deepEqual(equipped.inventory,hero.inventory);
 revisit.buy('rusted-mail');assert.equal(revisit.read().gold,equipped.gold);
});

test('The new patches use division with rings left over, and plans resume without erasing legacy repairs',()=>{
 const source=bench.slice(bench.indexOf('  const mailStock'),bench.indexOf('  function element'));
 const result=vm.runInNewContext(source+`JSON.stringify({
  total:mailStock, perPatch:patchSize, patches:fullPatches, remainder:spareRings,
  counted:restoredGroups('shelf',{place:'shelf',size:0,groups:0,patchesCounted:true}),
  invalidCounted:restoredGroups('shelf',{place:'shelf',size:3,groups:0,patchesCounted:true}),
  staleCounted:restoredGroups('shelf',{place:'shelf',size:4,groups:1,planned:true,patchesCounted:true}),
  plan:restoredGroups('shelf',{place:'shelf',size:4,groups:0,planned:true}),
  legacy:restoredGroups('shelf',{place:'shelf',size:3,groups:2}),
  invalid:restoredGroups('shelf',{place:'shelf',size:3,groups:0,planned:true}),
  tooMany:restoredGroups('shelf',{place:'shelf',size:4,groups:4,planned:true})
 })`);
 assert.deepEqual(JSON.parse(result),{
  total:14,perPatch:4,patches:3,remainder:2,
  counted:{place:'shelf',size:0,groups:0,patchesCounted:true},
  invalidCounted:{place:'shelf',size:0,groups:0},
  staleCounted:{place:'shelf',size:4,groups:1,planned:true},
  plan:{place:'shelf',size:4,groups:0,planned:true},
  legacy:{place:'shelf',size:3,groups:2},
  invalid:{place:'shelf',size:0,groups:0},
  tooMany:{place:'shelf',size:0,groups:0}
 });
});

test('Buckle orders use multi-belt multiplication and keep completed answers across reload',()=>{
 const source=bench.slice(bench.indexOf('  const mailStock'),bench.indexOf('  function element'));
 const result=vm.runInNewContext(source+`JSON.stringify({
  totals:buckleOrders.map(({belts,each})=>belts*each),
  valid:buckleOrders.every(({belts,each,choices})=>choices.filter(n=>n===belts*each).length===1),
  one:restoredGroups('racks',{place:'racks',size:2,groups:3,ordersDone:1}),
  legacy:restoredGroups('racks',{place:'racks',size:2,groups:3}),
  early:restoredGroups('racks',{place:'racks',size:2,groups:1,ordersDone:2})
 })`);
 assert.deepEqual(JSON.parse(result),{
  totals:[28,18],valid:true,
  one:{place:'racks',size:2,groups:3,ordersDone:1},
  legacy:{place:'racks',size:2,groups:3},
  early:{place:'racks',size:2,groups:1}
 });
});

test('A denied final save keeps both repair handoffs retryable and never pays twice',()=>{
 const shop=loadShop(hero);
 shop.acceptQuest();
 for(const [place,stage] of [['racks',1],['shelf',2]]){
  const repair=shop.open(place);
  const before=shop.read();
  shop.denyNextWrite();
  assert.equal(repair.onComplete(),false);
  assert.deepEqual(shop.read(),before);
  const afterSave=repair.onComplete();
  assert.equal(typeof afterSave,'function');
  afterSave();
  const after=shop.read();
  assert.equal(after.story.outfitterStage,stage);
  assert.equal(after.gold,hero.gold+(stage===2?20:0));
  assert.equal(after.xp,hero.xp+(stage===2?10:0));
  repair.onComplete();
  assert.deepEqual(shop.read(),after);
 }
});
