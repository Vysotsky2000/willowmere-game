import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const context={};
runInNewContext(readFileSync(new URL('../east-village/rootwood.js',import.meta.url),'utf8'),context);
const Wood=context.WillowmereRootwood;
test('legacy wins credit only once and a failed or out-of-order build spends nothing',()=>{
  const save={story:{eastStreetWins:2}};
  assert.equal(Wood.carried(save),2);
  assert.equal(Wood.finish(save,'shelf',24),false);
  assert.equal(Wood.finish(save,'platform',24),false);
  assert.equal(Wood.carried(save),2);
  assert.equal(Wood.finish(save,'platform',28),true);
  assert.equal(Wood.carried(save),0);
  save.story.eastStreetWins++;
  assert.equal(Wood.carried(save),0);
  assert.equal(Wood.finish(save,'platform',28),false);
  assert.equal(Wood.finish(save,'shelf',24),false);
});
test('wood carries over, staged plans install once, and other stories survive save reloads',()=>{
  let save={story:{eastHouses:{dog:'home',bread:'deliver'},eastSunriseFreed:true},inventory:{eastSoundingPlate:true}};
  for(const count of [2,1,1,2,2,1]) assert.equal(Wood.grant(save,count),true);
  assert.equal(Wood.carried(save),9);
  for(const [id,value,left] of [['platform',28,7],['shelf',24,4],['bench',56,0]]){
    assert.equal(Wood.finish(save,id,value),true);
    save=JSON.parse(JSON.stringify(save));
    assert.equal(Wood.built(save,id),true);
    assert.equal(Wood.carried(save),left);
    assert.equal(Wood.finish(save,id,value),false);
  }
  assert.equal(save.story.eastHouses.dog,'home');
  assert.equal(save.story.eastHouses.bread,'deliver');
  assert.equal(save.story.eastSunriseFreed,true);
  assert.equal(save.inventory.eastSoundingPlate,true);
});
