import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {motion,amount,visible}=createRequire(import.meta.url)('../village-2d/well-torchlight.js');
test('well-square blend is full at the well, feathered at the edge and off elsewhere',()=>{
  assert.equal(amount(676,474),1);
  assert.ok(amount(812,474)>0&&amount(812,474)<1);
  assert.equal(amount(844,474),0);
  assert.equal(amount(440,500),0);
});
test('the long shadow moves while idle and reduced motion keeps it steady',()=>{
  assert.notDeepEqual(motion(250,'right',false),motion(540,'right',false));
  assert.deepEqual(motion(250,'right',true),motion(540,'right',true));
  assert.equal(motion(250,'right',true).length,91);
  assert.ok(motion(250,'right',true).dx<0);
  assert.ok(motion(250,'left',true).dx>0);
});
test('the well interrupts the light on the far side but not the road facing the torch',()=>{
  const result=visible(615,474,110);
  const central=result.find(([,y])=>y===474);
  assert.ok(central[0]>644&&central[0]<651);
  assert.ok(result.some(([x,y])=>Math.abs(y-474)<1e-6&&x<506));
});
