import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
const {COLD_IRON_ID:id,buyColdIron,canFightNightWitness,equip,itemById,ownedGear,weaponDamage}=createRequire(import.meta.url)('../assets/willowmere-inventory.js');
test('Torren sells one heirloom only after negotiation, at a premium over regular iron',()=>{
 const state={gold:400,weapon:2,story:{}};
 assert.ok(itemById(id).cost>itemById('iron-greatsword').cost);
 assert.equal(buyColdIron(state),false);
 assert.equal(state.gold,400);
 state.story.torrenColdIronAgreed=true;
 assert.equal(buyColdIron({...state,gold:100}),false);
 assert.equal(buyColdIron(state),true);
 assert.equal(state.gold,60);
 assert.equal(buyColdIron(state),false);
 assert.equal(state.gold,60);
 assert.equal(ownedGear(state).filter(i=>i.id===id&&i.equipped).length,1);
 assert.equal(weaponDamage(state),4);
});
test('the same gate requires both ownership and an equipped cold iron sword',()=>{
 for(const weapon of [0,1,2,3,4,5])assert.equal(canFightNightWitness({weapon}),false);
 assert.equal(canFightNightWitness({weapon:2,shopEquip:{weapon:id}}),false);
 const s={weapon:2,shopOwned:{[id]:true},shopEquip:{weapon:id}};
 assert.equal(canFightNightWitness(s),true);
 equip(s,'legacy-weapon-2');
 assert.equal(canFightNightWitness(s),false);
 for(const path of ['village-2d/index.html','combat/index.html'])assert.match(readFileSync(new URL('../'+path,import.meta.url),'utf8'),/canFightNightWitness/);
});
