import test from 'node:test';
import assert from 'node:assert/strict';
import {makeRoamSchedule} from '../west-forest/roam-schedule.mjs';

function distance(s,n,now=1000,eligible=true,extra={}){
 let found=null;
 for(let i=0;i<n/10;i++){
  const t=s.step({zone:'forest',distance:10,now,eligible,...extra});
  if(t){assert.equal(found,null);found=t;}
 }
 return found;
}
test('Real feet travel in eligible forest triggers one varied encounter, not standing or teleporting',()=>{
 const s=makeRoamSchedule({random:()=>0});
 assert(!distance(s,900,1000,false));
 assert(!distance(s,900,1000,true,{zone:'stable'}));
 assert(!s.step({zone:'forest',distance:200,now:1000,eligible:true}));
 assert(!distance(s,410));
 const first=distance(s,10);assert.equal(first.kind,'rootlurker');
 assert(!distance(s,1200));assert(s.settle(first,1000));assert(!s.settle(first,1000));
 assert(!distance(s,500,13000));
 const second=distance(s,10,17000);assert.equal(second.kind,'lantern-thief');
});
test('Reload retains the last kind and cooldown without persisting a live fight',()=>{
 const s=makeRoamSchedule({random:()=>0,history:{forest:{last:'lantern-thief',till:20000}}});
 assert(!distance(s,600,19000));
 const first=distance(s,10,20000);assert.equal(first.kind,'rootlurker');
 assert(s.settle(first,20000));
 assert.deepEqual(s.snapshot(),{forest:{last:'rootlurker',till:35500}});
});
test('Mounted travel accrues more slowly, but still allows a forest encounter',()=>{
 const s=makeRoamSchedule({random:()=>0});
 assert(!distance(s,610,1000,true,{mounted:true}));
 assert(distance(s,10,1000,true,{mounted:true}));
});
