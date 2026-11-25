import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import food from '../assets/river-supper.js';
import fish from '../assets/river-fishing.js';
import inventory from '../assets/willowmere-inventory.js';
const file=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const answers=(s,id,i,dest)=>{const q=food.pick(id,()=>i);return food.transaction(s,id,q,q.answer,dest);};
const original={xp:6,gold:3,otherKey:{kept:true},story:{healerRescued:true,cottageShadeDefeated:true,mothFishGift:true,future:true},inventory:{riverPerch:true,other:true}};
function recatch(s){
 const run=fish.cast(()=>0);
 while(run.stage==='water'){
  const wave=run.wave;
  for(const n of run.bubbles.filter(n=>n%run.table===0))fish.pop(run,wave,n);
 }
 fish.finishLanding(run);fish.roll(run,()=>.55);
 assert(fish.land(s,run));return s;
}
test('Sell, cook and deliver are atomic, save compatible and deduplicated; silver pays the kitchen first',()=>{
 const before=structuredClone(original);
 const q=food.pick('sell',()=>0);assert.equal(food.transaction(before,'sell',q,2).status,'retry');assert.deepEqual(before,original);
 assert.equal(food.transaction({...before,testKit:true},'sell',q,q.answer).status,'unavailable');
 const sold=answers(before,'sell',0).save;assert.deepEqual(before,original);
 assert.equal(sold.silver,3);assert.equal(sold.gold,3);assert.equal(sold.inventory.riverPerch,undefined);
 assert.equal(answers(sold,'sell',0).status,'unavailable');assert.equal(food.exchange(sold),null);
 const cooked=answers(recatch(sold),'cook',.9).save;
 assert.equal(cooked.silver,1);assert.equal(cooked.gold,3);assert.equal(cooked.inventory.riverPerch,undefined);
 assert.deepEqual(inventory.keepsakes(cooked).map(x=>x.name),['Other','River fish soup']);
 const served=answers(JSON.parse(JSON.stringify(cooked)),'deliver',0,'alden').save;
 assert.equal(served.xp,8);assert.equal(served.inventory.riverFishSoup,undefined);
 assert.equal(served.story.riverSuppers.alden,true);assert.deepEqual(served.otherKey,original.otherKey);
 assert.equal(served.story.future,true);
 const another=answers(recatch(served),'cook',0).save;assert.equal(another.gold,2);assert.equal(another.silver,1);
 assert.equal(answers(another,'deliver',.9,'alden').status,'unavailable');
 assert.equal(answers({...another,story:{}},'deliver',0,'ilya').status,'unavailable');
 const second=answers(another,'deliver',.9,'ilya').save;assert.equal(second.xp,10);
 assert.equal(second.story.riverSuppers.ilya,true);
 const third=answers(recatch(second),'sell',0).save;assert.equal(third.silver,4);
 const exchanged=food.exchange(third);assert.equal(exchanged.silver,0);assert.equal(exchanged.gold,3);
 const fourth=answers(recatch(exchanged),'cook',0).save;
 const nell=answers(fourth,'deliver',0,'nell').save;assert.equal(nell.story.riverSuppers.nell,true);
 assert.deepEqual(nell.story.riverSuppers,{alden:true,ilya:true,nell:true});
 assert(!food.canCook({...original,gold:0}));assert(!food.canCook({...original,inventory:{riverPerch:true,riverFishSoup:true}}));
});
test('Real Mara dialog offers the optional kitchen without replacing the existing chapter',()=>{
 const html=file('tavern/index.html'),a=html.indexOf('function mara(){'),b=html.indexOf('function pantry(){',a);
 let state=structuredClone(original),title,choices,dialogText,active='a',writes=0;
 const open=(heading,line,buttons)=>{title=heading;dialogText=line;choices=buttons};
 const scope={key:'a',profiles:{saveKey:()=>active},read:()=>structuredClone(state),save:s=>{state=structuredClone(s);writes++;return true;},openDialog:open,toast:()=>{},maraPortrait:'mara',
   window:{WillowmereProfiles:{saveKey:()=>active},WillowmereSupper:{...food,quiz:o=>food.quiz({...o,random:()=>0})}}};
 vm.runInNewContext(html.slice(a,b),scope);scope.mara();assert.match(title,/Last Candle/);
 choices.find(c=>c.label==='Show Mara your perch').act();
 assert.match(dialogText,/Silver: 0/);assert(choices.some(c=>c.label==='Cook soup · 1 gold'));
 choices.find(c=>c.label==='Sell the perch for silver').act();
 assert.match(dialogText,/5 silver/);choices.find(c=>c.label==='2').act();assert.match(dialogText,/Try that count again/);assert.equal(writes,0);
 const stale=choices.find(c=>c.label==='3');active='b';stale.act();assert.equal(writes,0);active='a';stale.act();
 assert.equal(state.silver,3);assert.equal(writes,1);assert.match(title,/sold/);
 state=recatch(state);scope.maraKitchen();choices.find(c=>c.label==='Cook soup · 2 silver').act();
 choices.find(c=>c.label==='5').act();assert.equal(state.silver,1);assert.equal(state.inventory.riverFishSoup,true);
});
test('Mara recognizes perch in Test Kit and allows an explicit return to normal trades',()=>{
 const html=file('tavern/index.html'),a=html.indexOf('function mara(){'),b=html.indexOf('function pantry(){',a);
 let state={...structuredClone(original),testKit:true,inventory:{riverPerch:true,riverPerchCount:3}},dialog,choices;
 const profile={saveKey:()=> 'a'};
 const ctx={key:'a',profiles:profile,read:()=>structuredClone(state),save:s=>{state=s;return true;},
  openDialog:(h,t,c)=>{dialog=t;choices=c;},maraPortrait:'mara',window:{WillowmereProfiles:profile,WillowmereSupper:food}};
 vm.runInNewContext(html.slice(a,b),ctx);
 ctx.mara();choices.find(c=>c.label==='Show Mara your perch').act();
 assert.match(dialog,/Perch: 3.*I see your perch.*Turn off Test Kit/);
 assert(!choices.some(c=>c.label.startsWith('Sell')));assert.equal(inventory.perchCount(state),3);
 choices.find(c=>c.label==='Turn off Test Kit').act();
 assert(choices.some(c=>c.label==='Sell the perch for silver'));assert.equal(inventory.perchCount(state),3);
 const sold=answers(state,'sell',0).save;assert.equal(inventory.perchCount(sold),2);
 const cooked=answers(sold,'cook',0).save;assert.equal(inventory.perchCount(cooked),1);
 assert(cooked.inventory.riverFishSoup);assert.equal(inventory.perchCount(state),3);
});
test('Home dialogue choices only appear with soup and preserve a bowl on failure',()=>{
 for(const id of ['alden','ilya','nell']){
  let state={...original,story:{...original.story},inventory:{riverFishSoup:true}},choices,lb,dirty=0;
  const ui={read:()=>structuredClone(state),write:s=>{state=s;dirty++;return true;},open:(t,d,c)=>choices=c,back:()=>{},random:()=>0};
  lb=food.delivery(id,ui);assert.equal(lb.length,1);lb[0].act();
  choices.find(c=>c.label==='4').act();assert.equal(dirty,0);assert(state.inventory.riverFishSoup);
  choices.find(c=>c.label==='5').act();assert.equal(dirty,1);assert.equal(food.delivery(id,ui).length,0);
 }
 assert.match(file('healer/index.html'),/delivery\('alden'/);assert.match(file('forest-cottage/index.html'),/delivery\('ilya'/);
});
