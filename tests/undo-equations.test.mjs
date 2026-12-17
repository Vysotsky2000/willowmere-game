import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import undo from '../combat/undo-equations.js';
import session from '../combat/undo-session.js';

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
test('ordinary monsters keep their own arithmetic; practice remains separate',()=>{
  const html=readFileSync(new URL('../combat/index.html',import.meta.url),'utf8');
  assert.doesNotMatch(html,/WillowmereUndoMath|undo-equations\.js|Undo equation/);
  assert.match(html,/pack\?\.chargeId&&!pack\.practice\?window\.WillowmereLegacyEncounters\.defenseQuestion\(\):\s*M\.creatureQuestion\(M\.battle\.id\)/);
  const practice=readFileSync(new URL('../combat/undo-practice.html',import.meta.url),'utf8');
  assert.match(practice,/undo-equations\.js/);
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
test('Village Map opens dedicated Rune Creatures without changing Battle now',()=>{
  const html=readFileSync(new URL('../village-2d/index.html',import.meta.url),'utf8');
  assert.equal((html.match(/data-sheet-action="rune-creatures"/g)||[]).length,2);
  assert.match(html,/data-sheet-action="rune-locks"/);
  assert.match(html,/action==='rune-creatures'[\s\S]*?closeSheet\(\);[\s\S]*?searchAvailable\(\)[\s\S]*?assign\('\/combat\/rune-creatures\.html'\)/);
  assert.match(html,/function startPracticeBattle\(\)[\s\S]*?launchEncounter\(undefined,1\)/);
  const arena=readFileSync(new URL('../combat/rune-creatures.html',import.meta.url),'utf8');
  assert.match(arena,/Lockback/);assert.match(arena,/Glass Wraith/);
  assert.match(arena,/if\(result==='finish'\)\{a\.unlocked=true/);
  assert.match(arena,/if\(!a\.unlocked\|\|a\.won\)return/);
  assert.doesNotMatch(arena,/localStorage|sessionStorage|fetch\(/);
});

test('standalone Rune Locks deal six distinct equations, even with repeated dice',()=>{
  for(const dice of [()=>1,n=>n,()=>0,()=>NaN]){
    const deck=undo.practiceDeck(dice);
    let previous='';
    for(let round=0;round<12;round++){
      const seen=new Set();
      for(let i=0;i<6;i++){
        const q=deck.next();
        assert.ok(!seen.has(q.question));
        assert.notEqual(q.question,previous);
        assert.equal(q.factor*(q.answer+(q.minus?-q.offset:q.offset)),q.rhs);
        assert.ok(q.factor>=3&&q.factor<=6&&q.offset>=2&&q.offset<=5);
        previous=q.question;seen.add(previous);
      }
    }
  }
});
test('only the standalone lesson draws from the six-lock deck',()=>{
 const html=readFileSync(new URL('../combat/undo-practice.html',import.meta.url),'utf8');
 assert.match(html,/undo-equations\.js\?v=2/);
 assert.match(html,/practiceDeck:api\.practiceDeck/);
 assert.match(html,/undo-session\.js\?v=1/);
 assert.match(html,/opened%6===0\?'Keep practising':'Next lock'/);
});

const runeFixture=(storage,slot='1',seed=44)=>session.create({
  storage,slot,seed:()=>seed,practiceDeck:undo.practiceDeck,stepsFor:undo.lesson
});
test('tab checkpoint restores exact mid-lock step and completed receipt only once',()=>{
  const values=new Map();
  const storage={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)};
  const x=runeFixture(storage), orig=x.current().q.question;
  assert.equal(x.next(),false);
  assert.equal(x.advance(),true);assert.equal(x.advance(),true);
  const mid=runeFixture(storage,'1',12);
  assert.equal(mid.current().q.question,orig);assert.equal(mid.current().index,2);
  assert.equal(mid.advance(),true);assert.equal(mid.advance(),true);
  assert.equal(mid.advance(),false);
  const done=runeFixture(storage,'1',99);
  assert.equal(done.current().opened,1);assert.equal(done.current().index,4);
  assert.equal(done.current().q.question,orig);
  assert.equal(done.next(),true);
  assert.notEqual(done.current().q.question,orig);
  assert.equal(runeFixture(storage,'1',99).current().opened,1);
});
test('new set, separate slots, corrupted storage, and unavailable storage are isolated',()=>{
  const values=new Map();
  const storage={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)};
  const one=runeFixture(storage,'1');
  one.advance();
  const two=runeFixture(storage,'2',71);
  assert.equal(two.current().index,0);two.advance();two.advance();
  one.reset();assert.equal(one.current().index,0);
  assert.equal(runeFixture(storage,'2').current().index,2);
  const f=runeFixture({getItem(){throw Error('disabled');},setItem(){throw Error('disabled');}});
  assert.equal(f.current().index,0);assert.equal(f.advance(),true);
  for(const payload of ['{','{"seed":1,"card":4096,"index":0}','{"seed":1,"card":0,"index":5}']){
    const bad=runeFixture({getItem:()=>payload,setItem(){}});
    assert.equal(bad.current().index,0);assert.equal(bad.current().opened,0);
  }
  assert.ok([...values].every(([k])=>k.startsWith('willowmere-rune-practice-v1:')));
});
