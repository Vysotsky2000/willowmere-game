import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {create,maxAir}=createRequire(import.meta.url)('../village-2d/current-dive.js');
const solve=q=>{const [a,s,b]=q.text.split(' ');return s==='×'?a*b:s==='+'?Number(a)+Number(b):a-b;};
const hit=x=>x.answer(solve(x.view().question));
const miss=x=>x.answer(x.view().question.options.find(v=>v!==solve(x.view().question)));

test('first practice is genuinely untimed and starts at 7 × 6',()=>{
 const x=create();
 assert.equal(x.view().question.text,'7 × 6');
 x.tick(92000);assert.equal(x.view().air,maxAir);
 assert.equal(miss(x),'practice-miss');assert.equal(x.view().phase,'practice');
 assert.equal(hit(x),'practice');assert.equal(x.view().phase,'descent');
 assert.equal(x.view().air,maxAir);
});

test('strong strokes chain into a glide; the bed loot is collected once and delivered after ascent',()=>{
 const x=create({practice:false,clapper:true});
 assert.equal(x.collect('clapper'),false);
 assert.equal(hit(x),'kick');assert.equal(hit(x),'glide');assert.equal(hit(x),'glide');
 assert.equal(hit(x),'bed');
 assert(x.collect('clapper'));assert(!x.collect('clapper'));assert(x.collect('clam'));assert(!x.collect('clam'));
 assert.equal(x.ascend(),'ascent');assert(x.view().depth>=99);
 assert.equal(hit(x),'kick');assert(x.view().depth<51);
 assert.equal(hit(x),'surfaced');assert.equal(x.view().depth,0);
 assert.deepEqual(x.view().loot,{clapper:true,clam:true});assert.equal(x.leave(),null);
});

test('steady answers and a recovered miss can reach the glint with air to surface',()=>{
 const x=create({practice:false});
 assert.equal(hit(x),'kick');assert.equal(miss(x),'slip');assert.equal(x.view().depth,15);assert.equal(x.view().streak,0);
 for(let i=0;i<4;i++){x.tick(3900);assert.equal(hit(x),'steady');}
 assert.equal(hit(x),'bed');
 assert(x.collect('clam'));assert(!x.collect('clapper'));
 x.ascend();
 assert.equal(hit(x),'kick');assert.equal(hit(x),'surfaced');
 assert(x.view().air>0);
 const y=create({practice:false});
 for(let i=0;i<5;i++){y.tick(3900);assert.equal(hit(y),i===4?'bed':'steady');}
 y.ascend();
 for(let i=0;i<3;i++){y.tick(3900);assert.equal(hit(y),i===2?'surfaced':'steady');}
 assert(y.view().air>0);
});

test('hidden time does not advance air/prompt; waiting, repeated errors and cancel never keep loot',()=>{
 const x=create({practice:false,clapper:true});
 for(let i=0;i<4;i++)hit(x);
 x.collect('clapper');x.collect('clam');x.ascend();
 const before=x.view();x.tick(240000,false);assert.deepEqual(x.view(),before);
 assert.equal(x.tick(maxAir),'drowned');
 assert.deepEqual(x.view().loot,{clapper:false,clam:false});
 assert(x.retry());assert.equal(x.view().phase,'descent');assert.equal(x.view().air,maxAir);
 for(let i=0;i<8;i++)miss(x);
 assert.equal(x.view().phase,'drowned');
 const y=create({practice:false,clapper:true});for(let i=0;i<4;i++)hit(y);
 y.collect('clapper');y.ascend();y.leave();
 assert.equal(y.view().phase,'left');assert.equal(y.view().loot.clapper,false);
});
