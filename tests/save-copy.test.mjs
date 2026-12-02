import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const js=readFileSync(new URL('../profile-saves.js',import.meta.url),'utf8');
const K='math-quest-willowmere-v3', N='willowmere-character-names-v1';
const count='willowmere-character-slots-v1';
const fixture=()=> {
  const values=new Map(),session=new Map(),flags={};
  const storage=m=>({
    getItem:k=>m.get(k)??null,
    setItem(k,v){if(k===flags.deny)throw Error('Storage full');m.set(k,v);},
    removeItem:k=>m.delete(k),get length(){return m.size;},key:i=>[...m.keys()][i]
  });
  const window={};
  vm.runInNewContext(js,{window,localStorage:storage(values),sessionStorage:storage(session)});
  return {values,session,flags,p:window.WillowmereProfiles};
};
test('copy any save with nested progress and forest data without copying identity or session tickets',()=>{
  const {p,values,session}=fixture();
  const data={xp:321,gold:69,story:{alchemistWorkshopComplete:true},
    sixWinStreak:{best:7},shopOwned:{'wooden-shield':true},villagePosition:{x:1215,y:354}};
  const raw=JSON.stringify(data);
  values.set(K,raw);
  values.set(N,'{"1":"Platon the very clever"}');
  values.set(K+'-west-trail-v1','{"scene":"forest","x":7}');
  values.set(K+'-west-stable-bale-v1','{"cleared":true}');
  values.set(K+'-west-forest-light-v1','moonlit');
  values.set(K+'-arbitrary-private-identity','not a save field');
  session.set('willowmere-tavern-combat','1');
  const copy=p.copy(1,K);
  assert.equal(copy.slot,2);
  assert.equal(p.displayName(2),'Platon the very (copy)');
  assert.equal(values.get(K),raw);
  assert.equal(p.activeSlot(),1);
  assert.equal(session.get('willowmere-tavern-combat'),'1');
  const dest=p.saveKey(2);
  assert.deepEqual(JSON.parse(values.get(dest)),{...data,localSaveCopy:true});
  assert.equal(values.get(dest+'-west-trail-v1'),values.get(K+'-west-trail-v1'));
  assert.equal(values.get(dest+'-west-stable-bale-v1'),values.get(K+'-west-stable-bale-v1'));
  assert.equal(values.get(dest+'-west-forest-light-v1'),'moonlit');
  assert.equal(values.has(dest+'-arbitrary-private-identity'),false);
  assert(p.activate(2));
  assert.equal(session.has('willowmere-tavern-combat'),false);
  const updated=p.readSlot(2);
  updated.story.alchemistWorkshopComplete=false;
  values.set(dest,JSON.stringify(updated));
  assert.equal(p.readSlot(1).story.alchemistWorkshopComplete,true);
  assert(p.remove(2,dest));
  assert.equal(p.copy(2,dest).error,'missing','an old card cannot copy a now-deleted save');
});
test('copy expands full saves; quota rollback preserves source, unblocks retry and never replaces an occupied slot',()=>{
  const {p,values,flags}=fixture();
  for(let i=1;i<=3;i++)assert(p.create(i,'Hero '+i,'Ranger'));
  p.activate(2);
  const raw=values.get(p.saveKey(2)),before=new Map(values);
  flags.deny=K+'-slot-4';
  assert.equal(p.copy(2,p.saveKey(2)).error,'storage');
  assert.deepEqual(values,before);
  delete flags.deny;
  assert.equal(p.copy(2,p.saveKey(2)).slot,4);
  assert.equal(values.get(count),'4');
  assert.equal(values.get(p.saveKey(2)),raw);
  assert.equal(p.activeSlot(),2);
  assert.equal(p.copy(2,p.saveKey(2)).slot,5);
  assert.equal(p.displayName(4),'Hero 2 (copy)');
});
