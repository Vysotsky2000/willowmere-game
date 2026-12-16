import test from 'node:test';
import assert from 'node:assert/strict';
import {eastWoodsSeam,trailhead} from '../east-woods/save-seam.mjs';
import {points} from '../east-woods/trail-layout.mjs';
const store=()=>{
 const m=new Map();
 return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};
};
const setup=(trained=true)=>{
 let owner='profile-a',explicit=true;
 const ss=store(),ls=store(),profiles={saveKey:()=>owner,selectedExplicitly:()=>explicit};
 ls.setItem(owner,JSON.stringify({xp:26,story:{westHerd:{trained,home:['bracken','ripple','ember']}},
  villagePosition:{...trailhead,face:'down',mounted:true}}));
 const s=eastWoodsSeam({ls,ss,profiles,trainedRule:save=>save?.story?.westHerd?.trained===true&&save.story.westHerd.home.length===3});
 return {s,ls,ss,swap:k=>owner=k,choose:v=>explicit=v,
  read:()=>JSON.parse(ls.getItem('profile-a')),update:f=>ls.setItem('profile-a',JSON.stringify(f(JSON.parse(ls.getItem('profile-a')))))};
};
test('real entry and return preserves training, latest unrelated progress and dismount state',()=>{
 const a=setup(),mount=a.s.stage({...trailhead,face:'down'});
 assert(mount);assert(a.s.load().mounted);assert(a.s.trainReady());
 assert(a.s.remember({...points.gate,face:'right',mounted:false}));
 assert.equal(a.s.load().mounted,false);
 a.update(s=>({...s,xp:82,questMarker:'earned independently'}));
 assert(a.s.returnToVillage({...points.gate,mounted:false}));
 assert.equal(a.read().xp,82);assert.equal(a.read().questMarker,'earned independently');
 assert.equal(a.read().villagePosition.mounted,undefined);
 assert.deepEqual(a.read().villagePosition,{...trailhead,face:'down'});
});
test('untrained hero can walk; remote mount flag cannot upgrade roster or unlock training',()=>{
 const a=setup(false);
 assert(a.s.stage({...trailhead,face:'down'}));
 assert(!a.s.trainReady());assert(!a.s.load().mounted);
 a.ss.setItem('profile-a-east-woods-v1',JSON.stringify({version:1,returnPoint:{...trailhead,face:'down'},pos:{...points.gate,mounted:true}}));
 assert(!a.s.load().mounted);
 assert(a.s.returnToVillage({...points.gate,mounted:true}));
 assert.equal(a.read().villagePosition.mounted,undefined);
});
test('same selected slot and authentic near entry required and wrong return cannot rewrite either slot',()=>{
 const a=setup();assert(!a.s.stage({x:10,y:15,face:'left'}));assert(a.s.stage({...trailhead,face:'down'}));
 assert(!a.s.returnToVillage({...points.sentry,mounted:true}));
 a.swap('profile-b');assert(!a.s.active());assert(!a.s.returnToVillage({...points.gate,mounted:true}));
 assert(!a.s.remember({...points.gate,face:'left',mounted:true}));
 assert.equal(a.ls.getItem('profile-b'),null);assert.equal(a.read().xp,26);
});
test('corrupt saved positions recover to trail gate; no staged entry means no write',()=>{
 const a=setup();
 assert(!a.s.returnToVillage({...points.gate,mounted:true}));
 assert(a.s.stage({...trailhead,face:'down'}));
 a.ss.setItem('profile-a-east-woods-v1',JSON.stringify({version:1,returnPoint:{...trailhead,face:'down'},pos:{x:-999,y:18,face:'trash',mounted:true}}));
 assert.deepEqual(a.s.load(),{...points.gate,face:'right',mounted:true,fromVillage:true});
 a.choose(false);assert(!a.s.load().fromVillage);assert(!a.s.trainReady());
});
