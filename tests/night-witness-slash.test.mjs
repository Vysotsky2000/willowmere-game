import test from 'node:test';
import assert from 'node:assert/strict';
import slash from '../combat/night-witness-slash.js';
test('each Witness board has three different sixes and nine close wrong numbers',()=>{
  let last=[];
  for(let turn=0;turn<40;turn++){
    const board=slash.makeBoard(Math.random,last);
    assert.equal(new Set(board.marks).size,12);
    assert.deepEqual(board.marks.filter(n=>n%6===0).sort(),[...board.cut].sort());
    assert(!board.cut.some(n=>last.includes(n)));
    assert(board.marks.filter(n=>n%6!==0).every(n=>board.cut.some(p=>Math.abs(p-n)<=2)));
    last=board.cut;
  }
});
test('a fast swipe samples the whole segment in travel order and accounts for bends',()=>{
  const circles=[{x:60,y:4,r:8},{x:20,y:6,r:8},{x:35,y:18,r:8}];
  assert.deepEqual(slash.touches({x:0,y:0},{x:70,y:0},circles),[1,0]);
  assert.deepEqual(slash.touches({x:70,y:0},{x:0,y:0},circles),[0,1]);
  assert.deepEqual(slash.touches({x:35,y:18},{x:35,y:18},circles),[2]);
});
test('the first fade refreshes opportunities, only the end of wave two expires',()=>{
  assert.deepEqual(slash.phaseAt(0),{wave:0,fading:false,expired:false});
  assert.deepEqual(slash.phaseAt(11500),{wave:0,fading:true,expired:false});
  assert.deepEqual(slash.phaseAt(12000),{wave:1,fading:false,expired:false});
  assert.deepEqual(slash.phaseAt(23000),{wave:1,fading:true,expired:false});
  assert.deepEqual(slash.phaseAt(24000),{wave:1,fading:true,expired:true});
});
