import test from 'node:test';
import assert from 'node:assert/strict';
import surprise from '../memory-surprise.js';
const store=()=>{
  const values=new Map();
  return {getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};
};
const old={story:{compassMemoryTaken:true,girlTrail:{torren:true,roadSpell:'old'}}};

test('preparing a surprise does not clear a quest or move the active hero',()=>{
  const disk=store();
  disk.setItem('save-A',JSON.stringify(old));
  disk.setItem('active','save-B');
  assert.equal(surprise.arm(disk,'save-A',{story:{}}),false);
  assert.equal(surprise.arm(disk,'save-A',{story:{...old.story,memoryThief:{phase:'face'}}}),false);
  assert.equal(surprise.arm(disk,'save-A',old,()=>.5,()=> 'abc'),true);
  assert.equal(surprise.read(disk,'save-A').left,18000);
  assert.equal(surprise.read(disk,'save-B'),null);
  assert.equal(surprise.read(disk,'save-A-g-1'),null);
  assert.equal(disk.getItem('save-A'),JSON.stringify(old));
  assert.equal(disk.getItem('active'),'save-B');
});

test('one road ticket requires elapsed walking, the matching slot and won completion',()=>{
  const disk=store(),session=store(),otherTab=store();
  surprise.arm(disk,'save-A',old,()=>0,()=> 'abc');
  assert.equal(surprise.road(disk,session,'save-A'), '');
  assert.equal(surprise.walk(disk,'save-A',13999),true);
  assert.equal(surprise.road(disk,session,'save-A'), '');
  assert.equal(surprise.walk(disk,'save-A',1),true);
  assert.match(surprise.road(disk,session,'save-A',true),/memorySurprise=abc$/);
  assert(!surprise.access(disk,otherTab,'save-A','abc'));
  assert(!surprise.access(disk,session,'save-B','abc'));
  assert(!surprise.access(disk,session,'save-A','wrong'));
  assert.deepEqual(surprise.access(disk,session,'save-A','abc'),{nonce:'abc',fromEast:true});
  assert.equal(surprise.complete(disk,session,'save-A','abc'),true);
  assert(!surprise.access(disk,session,'save-A','abc'));
  assert.equal(surprise.road(disk,session,'save-A'), '');
});
