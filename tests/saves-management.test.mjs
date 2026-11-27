import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const code=readFileSync(new URL('../profile-saves.js',import.meta.url),'utf8');
const root='math-quest-willowmere-v3',sel='willowmere-selected-character-v1';
function storage(initial={}){
 const map=new Map(Object.entries(initial));
 return {map,get length(){return map.size},key:i=>[...map.keys()][i]??null,
  getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,String(v)),removeItem:k=>map.delete(k)};
}
function load(localStorage,sessionStorage=storage()){
 const world={localStorage,sessionStorage,window:{}};
 runInNewContext(code,world);return world.window.WillowmereProfiles;
}
const keys=s=>Array.from(s.listSlots());
test('full saves open one more slot, survive reload and never move old keys',()=>{
 const disk=storage({[root]:'{"started":true,"xp":211}',[sel]:'1'}),s=load(disk);
 assert.deepEqual(keys(s),[1,2,3]);
 assert.equal(s.create(4,'Too early','Rogue'),false);
 assert(s.create(2,'Fern','Rogue')); assert(s.create(3,'Ash','Cleric'));
 assert.deepEqual(keys(s),[1,2,3,4]);assert(s.create(4,'Fourth','Ranger'));assert(s.activate(4));
 assert.deepEqual(keys(s),[1,2,3,4,5]);assert(s.create(5,'Fifth','Fighter'));assert(s.activate(5));
 const after=load(disk);
 assert.equal(after.activeSlot(),5);assert.equal(after.readSlot(4).className,'Ranger');
 assert.deepEqual(keys(after),[1,2,3,4,5,6]);assert.equal(disk.getItem(root),'{"started":true,"xp":211}');
});
test('delete is generation-safe and only clears the selected hero and their attached keys',()=>{
 const disk=storage({[root]:'{"started":true,"xp":211}',[sel]:'1'});
 const session=storage({'willowmere-cottage-return':'old','unrelated':'keep'});
 const s=load(disk,session);assert(s.rename(1,'Legacy'));assert(s.create(2,'Other','Rogue'));
 const other=s.saveKey(2);disk.setItem(other+'-west-trail-v1','other');
 disk.setItem(root+'-west-trail-v1','deleted');
 assert.equal(s.remove(1,'wrong'),false);
 assert(s.remove(1,root));assert.equal(s.selectedExplicitly(),false);
 assert.equal(session.getItem('willowmere-cottage-return'),null);
 assert.equal(session.getItem('unrelated'),'keep');
 assert.equal(s.readSlot(1),null);assert.equal(disk.getItem(root),null);
 assert.equal(disk.getItem(root+'-west-trail-v1'),null);assert.equal(disk.getItem(other+'-west-trail-v1'),'other');
 assert.equal(s.displayName(2),'Other');
 disk.setItem(root,'{"started":true,"xp":400}');
 assert.equal(s.readSlot(1),null);assert(s.create(1,'New','Cleric'));assert(s.activate(1));
 assert.notEqual(s.saveKey(1),root);assert.equal(s.readSlot(1).xp,0);
 assert.equal(s.remove(1,root),false);assert.equal(load(disk).displayName(1),'New');
 session.setItem('willowmere-cottage-return','current');
 assert(s.remove(2,other));assert.equal(s.activeSlot(),1);assert.equal(session.getItem('willowmere-cottage-return'),'current');
});
test('failed identity write and corrupt existing save cannot overwrite progress',()=>{
 const disk=storage({[root]:'{"started":true,"xp":91}',[root+'-slot-2']:'damaged',[sel]:'1'});
 const s=load(disk);assert.equal(s.readSlot(2),null);assert.equal(s.occupied(2),true);assert.equal(s.create(2,'No overwrite','Fighter'),false);
 const original=disk.setItem;disk.setItem=(k,v)=>{if(k.includes('generation'))throw Error('quota');original(k,v)};
 assert.equal(s.remove(1,root),false);assert.equal(s.readSlot(1).xp,91);assert.equal(s.selectedExplicitly(),true);
});
