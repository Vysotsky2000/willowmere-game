import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const code=readFileSync(new URL('../forest-cottage/bell-echoes.js',import.meta.url),'utf8');
const env={};runInNewContext(code,env);
const {next}=env.WillowmereBellEchoes;
test('the duel needs a unique bell pair for carrying, borrowing and meaningful products',()=>{
 let seed=1942;
 const rng=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 for(let i=0;i<3000;i++){
  const {sign,goal,bells,accept,result}=next(i,rng);
  assert.equal(new Set(bells).size,4);
  assert(bells.every(n=>Number.isInteger(n)&&n>0));
  const win=[];
  for(let a=0;a<4;a++)for(let b=0;b<4;b++){
   if(a===b)continue;
   const x=bells[a],y=bells[b];
   assert.equal(result(x,y),sign==='+'?x+y:sign==='−'?x-y:x*y);
   assert.equal(accept(x,y),result(x,y)===goal);
   if((sign==='−'||a<b)&&accept(x,y))win.push([x,y]);
  }
  assert.equal(win.length,1);
  const [[a,b]]=win;
  if(i%3===0){assert.equal(sign,'+');assert(a%10+b%10>=10);assert.equal(goal,a+b);}
  if(i%3===1){assert.equal(sign,'−');assert(a%10<b%10);assert.equal(goal,a-b);assert(!accept(b,a));}
  if(i%3===2){assert.equal(sign,'×');assert(Math.max(a,b)>=6&&Math.min(a,b)>=4);assert.equal(goal,a*b);}
 }
 for(const r of [()=>0,()=>.99999])for(let i=0;i<3;i++)assert.equal(next(i,r).bells.length,4);
});
