import test from "node:test";
import assert from "node:assert/strict";
import chase from "../alchemist-workshop/chase-state.js";

test('failed bell checks reopen only a short rematch, never pay, and reject stale outcomes',()=>{
 const save={story:{alchemistChase:{beat:'bell',step:0}},xp:19,gold:31,potionGuard:{charged:true}};
 assert.equal(chase.failBell(save,0),true);
 assert.equal(chase.failBell(save,0),false);
 assert.equal(chase.bellRetries(save),1);
 assert.equal(chase.status(save).beat,'cellar');
 assert.equal(save.potionGuard,undefined);
 assert.equal(chase.rescue(save),false);
 assert.equal(chase.solve(save,'cellar'),true);
 assert.deepEqual(chase.status(save),{beat:'refuge',step:2});
 assert.equal(chase.solve(save,'refuge'),true);
 assert.equal(chase.status(save).beat,'bell');
 assert.equal(chase.failBell(save,0),false);
 assert.equal(chase.failBell(save,1),true);
 assert.equal(chase.bellRetries(save),2);
 assert.deepEqual([save.xp,save.gold],[19,31]);
 assert.equal(chase.solve(save,'cellar'),true);
 assert.equal(chase.solve(save,'refuge'),true);
 assert.equal(chase.rescue(save),true);
 assert.equal(chase.rescue(save),false);
 assert.equal(chase.bellRetries(save),0);
 assert.deepEqual([save.xp,save.gold],[31,39]);
});
