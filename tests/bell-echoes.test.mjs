import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const code=readFileSync(new URL('../forest-cottage/bell-echoes.js',import.meta.url),'utf8');
const env={};runInNewContext(code,env);
const {next}=env.WillowmereBellEchoes;
test('echo arithmetic varies between carrying, borrowing and meaningful tables with unique choices',()=>{
 let seed=1942;
 const rng=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 for(let i=0;i<300;i++){
  const {a,b,sign,answer,options}=next(i,rng);
  assert.equal(new Set(options).size,3);assert(options.includes(answer));
  assert(options.every(n=>Number.isInteger(n)&&n>0));
  if(i%3===0){assert.equal(sign,'+');assert(a%10+b%10>=10);assert.equal(answer,a+b);}
  if(i%3===1){assert.equal(sign,'−');assert(a%10<b%10);assert.equal(answer,a-b);}
  if(i%3===2){assert.equal(sign,'×');assert(a>=6&&b>=4);assert.equal(answer,a*b);}
 }
});
