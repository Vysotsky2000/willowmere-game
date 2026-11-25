import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import food from '../assets/river-supper.js';
const file=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const original={xp:6,gold:3,story:{healerRescued:true,cottageShadeDefeated:true},inventory:{riverPerch:true}};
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
