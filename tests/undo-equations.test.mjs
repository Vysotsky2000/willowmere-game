import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import undo from '../combat/undo-equations.js';

test('every generated equation has one positive answer and distinct plausible alternatives',()=>{
  for(let a=1;a<=4;a++)for(let b=1;b<=4;b++)for(let c=1;c<=4;c++)for(let d=1;d<=3;d++){
    const values=[a,b,c,d],q=undo.question(()=>values.shift());
    assert.equal((q.answer+(q.minus?-q.offset:q.offset))*q.factor,q.rhs);
    assert.ok(q.factor>=3&&q.answer>0&&q.rhs>=12);
    assert.equal(new Set(q.answers).size,3);
    assert.equal(new Set(q.operations).size,3);
    assert.ok(q.answers.every(n=>n>0));
    const round=undo.makeRound(q);
    assert.equal(round.select(q.operations[1]),'retry');
    assert.equal(round.step,1);
    assert.equal(round.select(q.correctOperation),'next');
    assert.equal(round.select(q.answers[1]),'retry');
    assert.equal(round.step,2);
    assert.equal(round.select(q.answer),'finish');
    assert.equal(round.select(q.answer),'ignore');
  }
});
test('only established ordinary encounters offer one guided equation',()=>{
  for(const id of ['slime','beetle','hound','veilmoth'])for(const wins of [3,4,5,6]){
    const b={id,source:'roam'},s={roamWins:wins};
    const turns=[undo.offer(b,s),undo.offer(b,s),undo.offer(b,s),undo.offer(b,s)];
    assert.equal(turns.filter(Boolean).length,1);
    assert.equal(turns[0],true);
  }
  for(const b of [{id:'rat',source:'roam'},{id:'crow',source:'roam'},{id:'slime',source:'healer'},{id:'hound',source:'roam',hunt:{guided:true}},{id:'veilmoth',source:'roam',pack:{}}])
    assert.equal(undo.offer(b,{roamWins:4}),false);
  assert.equal(undo.offer({id:'slime',source:'roam'},{roamWins:2}),false);
  assert.equal(undo.offer({id:'slime',source:'roam'},{roamWins:4,testKit:true}),false);
});
test('combat loads the practice and routes only its attack questions to the two-step panel',()=>{
  const html=readFileSync(new URL('../combat/index.html',import.meta.url),'utf8');
  assert.match(html,/src="\/combat\/undo-equations\.js\?v=2"/);
  assert.match(html,/undo\?\.offer\(M\.battle,M\.s\)/);
  assert.match(html,/undo\.mount\(M,panel,exercise\)/);
  assert.match(html,/pack\?\.chargeId&&!pack\.practice\?window\.WillowmereLegacyEncounters\.defenseQuestion\(\)/);
});

test('battle seals require the arithmetic and inverse operations separately',()=>{
  for(let a=1;a<=4;a++)for(let b=1;b<=4;b++)for(let c=1;c<=4;c++)for(let d=1;d<=3;d++){
    const values=[a,b,c,d],q=undo.question(()=>values.shift());
    for(const product of [false,true]){
      const steps=undo.lesson(q,product),round=undo.makeLessonRound(steps);
      assert.equal(steps.length,product?5:4);
      assert.equal(steps.at(-1).answer,q.answer);
      assert.equal(steps.at(-1).outer,false);assert.equal(steps.at(-1).inner,false);
      for(const [i,s] of steps.entries()){
        assert.equal(new Set(s.options).size,3);
        assert.equal(s.options.filter(v=>v===s.answer).length,1);
        assert.equal(round.select(s.options.find(v=>v!==s.answer)),'retry');
        assert.equal(round.index,i);
        assert.equal(round.select(s.answer),i===steps.length-1?'finish':'next');
      }
      assert.equal(round.select(q.answer),'ignore');
    }
  }
});
test('Village Map exposes a deliberate Rune Battle with the existing practice-fight entry',()=>{
  const html=readFileSync(new URL('../village-2d/index.html',import.meta.url),'utf8');
  assert.match(html,/data-sheet-action="rune-battle"/);
  assert.match(html,/launchEncounter\(rune\?'slime':undefined,1\)/);
  assert.match(html,/data-sheet-action="rune-locks"/);
});
