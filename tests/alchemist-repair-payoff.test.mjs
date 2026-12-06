import test from 'node:test';
import assert from 'node:assert/strict';
import repair from '../alchemist-workshop/repair-payoff.js';

test('each real repair has its own one-time silver and XP and changes no unrelated progress',()=>{
  let s={silver:2,xp:17,gold:13,hp:7,story:{girlTrail:{alchemist:true},alchemistErrand:2},inventory:{mint:4}};
  for(const [id,p] of Object.entries(repair.actions)){
    const silver=s.silver,xp=s.xp;
    assert.equal(repair.done(s,id),false);
    assert.deepEqual(repair.earn(s,id),{...p,earned:true});
    s=JSON.parse(JSON.stringify(s));
    assert.equal(repair.done(s,id),true);
    assert.deepEqual(repair.earn(s,id),{...p,earned:false});
    assert.equal(s.silver,silver+p.silver);
    assert.equal(s.xp,xp+p.xp);
    assert.equal(s.gold,13);
    assert.equal(s.hp,7);
    assert.deepEqual(s.story.girlTrail,{alchemist:true});
    assert.deepEqual(s.inventory,{mint:4});
    assert.equal(s.story.alchemistErrand,2);
  }
  assert.equal(repair.earn(s,'attack'),null);
});
