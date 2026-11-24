import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';

const require=createRequire(import.meta.url);
const model=require('../assets/willowmere-inventory.js');
const combat=readFileSync(new URL('../combat/index.html',import.meta.url),'utf8');

test('low-tier equipment makes a modest, explicitly described defensive difference',()=>{
 const s={weapon:0,armor:0,shopOwned:{},equipment:{},shopEquip:{}};
 assert.equal(model.evasionBonus(s),0);
 const equips=[['patched-boots',.03],['cloth-wraps',.05],['leather-greaves',.07],['leather-cap',.10]];
 for(const [id,expected] of equips){
   s.shopOwned[id]=true;
   assert.equal(model.equip(s,id),true);
   assert(Math.abs(model.evasionBonus(s)-expected)<1e-8,`${id} contributes the intended bonus`);
   assert.match(model.itemById(id).detail,/\+\d+%/,'item benefit should be visible in Bag');
 }
 s.shopOwned['hobnail-boots']=true;
 assert.equal(model.equip(s,'hobnail-boots'),true);
 assert(Math.abs(model.evasionBonus(s)-.13)<1e-8,'stronger boots replace, not stack with, old boots');
 assert.equal(model.unequip(s,'boots'),true);
 assert(Math.abs(model.evasionBonus(s)-.07)<1e-8,'removing boots removes their benefit');
 assert.equal(model.owns(s,'patched-boots'),true,'swapping equipment never destroys the old item');
});

test('evasion helps quick correct answers but does not bypass math or damage balance',()=>{
 assert.match(combat,/if\(!b\.lastAnswerCorrect\)return 0;/,'wrong answers never gain the evasion bonus');
 assert.match(combat,/window\.WillowmereInventory\.evasionBonus\(M\.s\)/);
 assert.match(combat,/Math\.min\(\.87,chance\+/,'defensive chance remains capped');
 assert.match(combat,/M\.answerCombat=function\(value,interaction\)/,'normal math-to-attack integration remains intact');
});
