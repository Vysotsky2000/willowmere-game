import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';

const html=readFileSync(new URL('../combat/index.html',import.meta.url),'utf8');
const script=Array.from(html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g),m=>m[1]).find(s=>s.includes('M.FOES={'));
function harness(dice){
 const M={dice};
 vm.runInNewContext(script,{window:{MQ:M},document:{addEventListener(){}}});
 return M;
}

for(const [id,count] of [['moonshade',16],['ink-wraith',27]]){
 test(id+' retains its library arithmetic and avoids duplicate facts, including across refill',()=>{
  for(const dice of [()=>1,n=>n,(()=>{let seed=18;return n=>((seed=(seed*1664525+1013904223)>>>0)%n)+1;})()]){
   const M=harness(dice), shade=id==='moonshade';
   M.battle={id,source:'library',shelfShade:shade};
   let previous=null;
   for(let bag=0;bag<3;bag++){
    const seen=new Set();
    for(let i=0;i<count;i++){
     const q=M.creatureQuestion(id),[a,b]=q.fact;
     assert(a>=(shade?6:3)&&b>=(shade?6:3)&&a<=9&&b<=9&&a*b>=12);
     assert.equal(q.question,shade?'? × '+b+' = '+a*b:a+' × '+b+' = ?');
     assert.equal(q.answer,shade?a:a*b);
     assert.equal(q.kind,shade?'Missing factor':'Multiplication');
     const fact=(shade?[a,b]:[Math.min(a,b),Math.max(a,b)]).join(':');
     assert.notEqual(fact,previous);
     assert(!seen.has(fact));
     seen.add(fact);previous=fact;
    }
   }
   M.battle={id,source:'library',shelfShade:shade};
   assert.equal(M.battle.libraryFactBag,undefined);
   M.creatureQuestion(id);
   assert.equal(M.battle.libraryFactBag.length,count-1);
  }
 });
}
test('The chained book, tavern, road, and healer keep their own questions',()=>{
 const M=harness(()=>1);
 for(const source of ['library','tavern','roam','healer']){
  M.battle={id:'moonshade',source,shelfShade:false};
  const q=M.creatureQuestion('moonshade');
  assert.equal(q.kind,source==='healer'?'Two-step':'Missing factor');
  assert.equal(M.battle.libraryFactBag,undefined);
 }
 M.battle={id:'ink-wraith',source:'roam'};
 assert.equal(M.creatureQuestion('ink-wraith').question,'3 × 4 = ?');
 assert.equal(M.battle.libraryFactBag,undefined);
});
