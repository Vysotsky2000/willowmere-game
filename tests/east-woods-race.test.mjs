import test from 'node:test';
import assert from 'node:assert/strict';
import inventory from '../assets/willowmere-inventory.js';
import {progress} from '../west-forest/herd.mjs';
import {eastWoodsSeam,trailhead} from '../east-woods/save-seam.mjs';
import {stakeList,chooseStake,createLedger} from '../east-woods/trail-ledger.mjs';
import {startRun,zone,changeGait,tickRun,sample,finishLine,sections} from '../east-woods/lantern-run.mjs';
import {navigable,mountedFootprint,points,distance} from '../east-woods/trail-layout.mjs';

const core=()=>({
  hero:'A',gold:10,xp:7,hp:3,
  story:{westHerd:{trained:true,started:true,home:['bracken','ripple','ember']}},
  shopOwned:{[inventory.COLD_IRON_ID]:true},shopEquip:{weapon:inventory.COLD_IRON_ID},
  equipment:{shield:'shield'},skills:{Ride:1},
  villagePosition:{...trailhead,face:'right',mounted:true},
  inventory:{coldIronSword:true,'cold-iron-sword':true,ColdIronSword:true,sword:true,
    millRootToken:true,questKey:true,lantern:true,pineResin:2,burdockRoot:1,book:true}
});
function memory(){
  const m=new Map();
  return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};
}
function fixture(word=()=>0){
  let selected='A';
  const ls=memory(),ss=memory();
  const profiles={saveKey:()=>selected,selectedExplicitly:()=>true};
  const trained=s=>progress(s).trained;
  ls.setItem('A',JSON.stringify(core()));
  const seam=eastWoodsSeam({profiles,ss,ls,trainedRule:trained});
  assert(seam.stage({...trailhead,face:'right'}));
  const options={owner:'A',read:seam.readForUpdate,commit:seam.commit,inventory,trained,word,locks:null};
  const read=()=>JSON.parse(ls.getItem('A'));
  const patch=fn=>{const s=read();fn(s);ls.setItem('A',JSON.stringify(s));};
  return {seam,ls,ss,read,patch,swap:id=>selected=id,ledger:createLedger(options),other:()=>createLedger(options)};
}
test('the wager whitelist cannot reach swords, equipped items, keepsakes, herbs under contract or unique gear',()=>{
  const s=core();
  assert.deepEqual(stakeList(s,inventory),[]);
  Object.assign(s.inventory,{riverPerch:true,wildMint:true,chamomile:1,riverClam:1,gardenVegetables:3,crowMeat:1,riverSalmon:3});
  s.story.healerCatFreed=true;s.alchemy={antidoteQuest:'gathering'};
  s.collectionPins={item:'gardenVegetables'};s.shopEquip.offhand='riverClam';s.equipment.belt={id:'crowMeat'};
  assert.deepEqual(stakeList(s,inventory).map(({id,qty})=>[id,qty]),[['riverSalmon',3]]);
  s.inventory.riverPerchCount=2;s.inventory.wildMint=2;
  assert.deepEqual(stakeList(s,inventory).map(({id,qty})=>[id,qty]),[['riverPerch',1],['riverSalmon',3],['wildMint',1]]);
});
test('selection is uniform by unit, and discards the high remainder without modulo bias',()=>{
  const list=[{id:'fish',qty:1},{id:'greens',qty:2}];
  assert.deepEqual([0,1,2,3,4,5].map(i=>chooseStake(list,()=>i).id),['fish','greens','greens','fish','greens','greens']);
  const q=[0xffffffff,2];
  assert.equal(chooseStake(list,()=>q.shift()).id,'greens');
  assert.equal(chooseStake([],()=>0),null);
  for(const n of [-1,NaN,Infinity,.1,2**32-1])assert.equal(chooseStake(list,()=>n),null);
});
test('horse, training, real goods and a fresh explicit offer are mandatory',async()=>{
  const {ledger:l,patch,read}=fixture();
  assert.equal(l.preview(false).why,'horse');assert.equal(l.preview(true).why,'empty');
  const before=read();
  assert.equal(l.accept(l.preview(true),true),null);
  assert.deepEqual(read(),before);
  assert(await l.gather());assert(!(await l.gather()));
  assert.equal(read().inventory.gardenVegetables,1);
  const old=l.preview(true);
  assert.equal(l.accept(old,false),null);
  patch(s=>s.inventory.gardenVegetables++);
  assert.equal(l.accept(old,true),null);
  patch(s=>s.story.westHerd.home.pop());
  assert.equal(l.preview(true).why,'horse');
  assert.equal(l.accept(old,true),null);
});
test('old, legitimately trained saves earn gold and XP once, including fresh changes to the same hero',async()=>{
  const {ledger:l,patch,read}=fixture();
  patch(s=>s.inventory.riverClam=true);
  const t=l.accept(l.preview(true),true);assert(t);
  patch(s=>{s.xp+=4;s.gold-=3;s.skills.Maths=8;s.story.laterQuest='new';s.inventory.bell=true;});
  const expected=read();
  const responses=await Promise.all([l.finish(t,'won',true),l.finish(t,'won',true)]);
  assert.deepEqual(responses.map(r=>r.ok),[true,false]);
  const after=read();
  assert.equal(after.gold,19);assert.equal(after.xp,56);assert.equal(after.story.eastWoods.round,1);
  assert.equal(after.story.laterQuest,'new');assert.deepEqual(after.inventory,expected.inventory);
  assert.deepEqual(after.skills,expected.skills);assert.deepEqual(after.equipment,expected.equipment);
  assert.deepEqual(after.shopEquip,expected.shopEquip);assert.equal(after.story.westFarrier,undefined);
});
test('loss consumes exactly one unit of the chosen existing stack; duplicate or reloaded tickets cannot charge twice',async()=>{
  for(const index of [0,1,2,3,4,5]){
    const {ledger:l,other,patch,read}=fixture(()=>index);
    patch(s=>Object.assign(s.inventory,{riverPerch:true,riverPerchCount:2,riverSalmon:1,gardenVegetables:3}));
    const original=read(),t=l.accept(l.preview(true),true);
    const a=await l.finish(t,'lost',true);
    const id=index<2?'riverPerch':index===2?'riverSalmon':'gardenVegetables';
    assert.equal(a.receipt.item,id);assert(inventory.changeIngredient(original,id,-1));
    assert.deepEqual(read().inventory,original.inventory);
    assert.deepEqual(read().shopOwned,original.shopOwned);assert.equal(read().gold,10);assert.equal(read().xp,7);
    assert(!(await l.finish(t,'lost',true)).ok);
    assert(!(await other().finish(t,'won',true)).ok);
    assert.deepEqual(read().inventory,original.inventory);
  }
});
test('no pending wager survives a cancel, active-slot change, lost mount, second tab, or stale entry',async()=>{
  for(const action of ['cancel','swap','unhorse','retrain','tab','moved','unfinished']){
    const {ledger:l,other,patch,read,swap,ls}=fixture();
    patch(s=>s.inventory.crowMeat=2);
    const t=l.accept(l.preview(true),true);assert(t);
    if(action==='cancel')l.cancel();
    if(action==='swap')swap('B');
    if(action==='retrain')patch(s=>s.story.westHerd.trained=false);
    if(action==='moved')patch(s=>s.villagePosition.x-=500);
    if(action==='tab'){
      const second=other();
      assert((await second.finish(second.accept(second.preview(true),true),'won',true)).ok);
    }
    const before=read();
    assert(!(await l.finish(t,action==='unfinished'?'unfinished':'lost',action!=='unhorse')).ok);
    assert.deepEqual(read(),before);assert.equal(ls.getItem('B'),null);
  }
});
test('a concurrent sale or quest cannot force substitution with an undisclosed item',async()=>{
  const {ledger:l,patch,read}=fixture();
  patch(s=>s.inventory.wildMint=true);
  const t=l.accept(l.preview(true),true);
  patch(s=>{s.alchemy={antidoteQuest:'gathering'};s.inventory.riverPerch=true;});
  const pending=read(),paid=await l.finish(t,'lost',true);
  assert(paid.ok);assert(!paid.receipt.item);assert.deepEqual(read().inventory,pending.inventory);
});
test('changing the source before writing, disk errors, bad totals and non-explicit snapshots cannot credit or spend',async()=>{
  const {seam,ledger:l,patch,read,ls}=fixture();
  patch(s=>s.inventory.riverClam=true);
  assert(!seam.commit(core()));
  const stale=seam.readForUpdate();patch(s=>s.gold+=4);assert(!seam.commit(stale));
  assert.equal(read().gold,14);
  patch(s=>s.xp=Number.MAX_SAFE_INTEGER);
  assert(!(await l.finish(l.accept(l.preview(true),true),'won',true)).ok);
  const old=read(),t=l.accept(l.preview(true),true);
  ls.setItem=()=>{throw Error('quota');};
  assert(!(await l.finish(t,'lost',true)).ok);assert.deepEqual(read(),old);
});
test('actual painted route, both bridge decks and their shoulders fit every step of the race',()=>{
  assert.equal(sections.length,5);assert(finishLine>4350);
  for(let n=0;n<finishLine;n+=.9){
    assert(navigable(sample(n,10),mountedFootprint));assert(navigable(sample(n,-15),12));
  }
  assert(distance(sample(finishLine),points.cross)<.00001);
  assert.equal(zone(1100).gait,'trot');assert.equal(zone(3250).gait,'trot');
});
test('ride rank and frame cadence cannot fake a win: matching the signs works with normal thumb delays; staying in one gait loses',()=>{
  for(const pace of [215,235,255,355])for(const dt of [.008,.033,.07,.5]){
    for(const style of ['canter','trot','adaptive']){
      const r=startRun(pace);let delay=0,prior='';
      for(let i=0;i<5000&&!r.outcome;i++){
        const gait=zone(r.horse).gait;
        if(prior!==gait){delay=.8;prior=gait;}
        if(delay<=0)changeGait(r,style==='adaptive'?gait:style);
        delay-=Math.min(.09,dt);tickRun(r,dt);
      }
      assert.equal(r.outcome,style==='adaptive'?'won':'lost');
      const final={...r};tickRun(r,2);changeGait(r,'canter');assert.deepEqual(r,final);
    }
  }
});
