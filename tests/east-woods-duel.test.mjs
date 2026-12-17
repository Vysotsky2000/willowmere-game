import test from 'node:test';
import assert from 'node:assert/strict';
import combat from '../combat/legacy-encounters.js';
import inventory from '../assets/willowmere-inventory.js';
import {duel,tickDuel,answer} from '../east-woods/woodland-duel.mjs';
import {createLedger} from '../east-woods/trail-ledger.mjs';
import {points,edges,circuit,distance,routeBetween} from '../east-woods/trail-layout.mjs';

const advance=b=>{for(let i=0;i<30&&b.flash;i++)tickDuel(b,.08);};
for(const kind of ['mossback','fenlight']){
  test(kind+': isolated off all main routes, requires a deliberate challenge on foot',()=>{
    assert(!circuit.includes(kind));
    assert.equal(edges.filter(e=>[e.a,e.b].includes(kind)).length,1);
    const [end,approach]=routeBetween(kind,'gate');
    assert.equal(end,kind);assert(distance(points[approach],points[end])>135);
    let s={xp:21,gold:4,inventory:{coldIronSword:true,gardenVegetables:2}};
    const l=createLedger({read:()=>structuredClone(s),commit:v=>{s=v;return true;},inventory,trained:()=>false});
    assert.equal(l.challenge(kind,true),null);assert.equal(l.challenge('cross',false),null);
    const t=l.challenge(kind,false);assert(t);assert.equal(l.challenge(kind,false),null);
    l.cancel();assert.equal(s.xp,21);assert.deepEqual(s.inventory,{coldIronSword:true,gardenVegetables:2});
  });
  test(kind+': defense uses the shared non-borrowing exercise, then family-specific multiplication; timer toggles keep the same problem',()=>{
    let n=0;
    for(let i=0;i<40;i++){
      const b=duel(kind,r=>{n++;return combat.defenseQuestion(r);},false);
      let prior=0;
      for(let j=0;j<6;j++){
        const q=b.exercise;
        if(!b.attacking){
          assert(q.a>=10&&q.a<=99);assert(q.b>=2&&q.b<=9);assert(q.a%10>=q.b);
          assert.equal(q.a-q.b,q.answer);assert.equal(b.limit,11);
        }else{
          const [,a,d]=q.question.match(/(\d+) × (\d+)/);
          assert.equal(+a,kind==='mossback'?7:8);
          assert(q.answer>=12);assert(+d>=3&&+d<=9);assert.notEqual(+d,prior);prior=+d;
          assert.equal(b.limit,kind==='mossback'?7:8);
        }
        assert.equal(new Set(b.choices).size,3);assert(b.choices.includes(q.answer));
        b.untimed=true;
        const remaining=b.remaining;
        for(let i=0;i<180;i++)tickDuel(b,.07);
        b.untimed=false;assert.equal(b.remaining,remaining);assert.equal(q,b.exercise);
        const beat=b.beat;
        assert(answer(b,q.answer,beat));assert(!answer(b,q.answer,beat));advance(b);
        assert(!answer(b,q.answer,beat));
      }
      assert.equal(b.outcome,'won');assert.equal(b.hits,3);assert.equal(b.misses,0);
    }
    assert.equal(n,120);
  });
  test(kind+': three misses or three timeouts lead to retreat, never inventory stakes',async()=>{
    for(const timeout of [false,true]){
      const b=duel(kind,combat.defenseQuestion);
      for(let i=0;i<3;i++){
        if(timeout){for(let j=0;j<140&&!b.flash;j++)tickDuel(b,.09);}
        else assert(answer(b,b.choices.find(v=>v!==b.exercise.answer),b.beat));
        assert.equal(b.misses,i+1);assert.equal(b.correct,false);advance(b);
      }
      assert.equal(b.outcome,'lost');
    }
    let s={xp:21,gold:4,inventory:{coldIronSword:true,gardenVegetables:2}};
    const l=createLedger({read:()=>structuredClone(s),commit:v=>{s=v;return true;},inventory,trained:()=>false});
    assert(!(await l.finish(l.challenge(kind,false),'lost',false)).ok);
    assert.equal(s.xp,21);
    const win=l.challenge(kind,false);
    assert((await l.finish(win,'won',false)).ok);assert.equal(s.xp,24);
    assert(!(await l.finish(win,'won',false)).ok);assert.equal(s.xp,24);
    assert.equal(s.gold,4);assert.deepEqual(s.inventory,{coldIronSword:true,gardenVegetables:2});
  });
}

test('only the exact last saved win marks an immediate spar rematch',async()=>{
 const {isWoodlandRematch,foes}=await import('../east-woods/woodland-duel.mjs');
 for(const name of ['mossback','fenlight']){
  const won={story:{eastWoods:{round:2,last:{kind:name,outcome:'won',round:2}}}};
  assert.equal(isWoodlandRematch(won,name),true);
  assert.notEqual(foes[name].rematch,foes[name].approach);
  assert.equal(isWoodlandRematch(won,'race'),false);
  assert.equal(isWoodlandRematch(won,name==='mossback'?'fenlight':'mossback'),false);
  assert.equal(isWoodlandRematch({story:{eastWoods:{round:3,last:won.story.eastWoods.last}}},name),false);
  assert.equal(isWoodlandRematch({story:{eastWoods:{round:2,last:{kind:name,outcome:'lost',round:2}}}},name),false);
  assert.equal(isWoodlandRematch({},name),false);
 }
});
