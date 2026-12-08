import {expandVillageBoot} from '../tools/village-boot.mjs';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import test from 'node:test';
import vm from 'node:vm';

const require=createRequire(import.meta.url);
const I=require('../assets/willowmere-inventory.js');
const source=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8');

test('starter kit has two equipped basics and no invented quest items',()=>{
 const s={weapon:0,armor:0,inventory:{lockpickTools:false},shopOwned:{}};
 assert.equal(I.wornId(s,'weapon'),'legacy-weapon-0');
 assert.equal(I.wornId(s,'torso'),'legacy-torso-0');
 assert.equal(I.wornId(s,'boots'),null);
 assert.deepEqual(I.keepsakes(s),[]);
 assert.equal(I.ownedGear(s).length,2);
});

test('owned secondhand equipment changes active combat ranks but cannot be acquired free',()=>{
 const s={weapon:2,armor:1,gold:30,shopOwned:{'copper-sword':true,'rusted-mail':true},shopEquip:{},equipment:{}};
 assert.equal(I.equip(s,'runeblade'),false);
 assert.equal(I.equip(s,'worn-iron'),false);
 assert.equal(s.weapon,2);
 assert.equal(I.equip(s,'copper-sword'),true);
 assert.equal(s.weapon,1);
 assert.equal(s.weaponVariant,'copper-sword');
 assert.equal(I.wornId(s,'weapon'),'copper-sword');
 assert.equal(s.weaponOwnedRank,2,'old iron sword stays owned');
 assert.equal(I.equip(s,'legacy-weapon-2'),true);
 assert.equal(s.weapon,2);
 assert.equal(s.weaponVariant,undefined);
 assert.equal(I.wornId(s,'weapon'),'legacy-weapon-2');
 assert.equal(I.equip(s,'rusted-mail'),true);
 assert.equal(s.armor,2);
 assert.equal(s.armourVariant,'rusted-mail');
 assert.equal(s.gold,30,'changing owned gear never charges or mints coins');
});

test('armour and accessories can be removed without losing ownership or quest state',()=>{
 const s={weapon:1,armor:2,shopOwned:{'hobnail-boots':true,'dented-helm':true},inventory:{lockpickTools:true,crackedMillBell:true},equipment:{},shopEquip:{},story:{healerRescued:true},xp:90};
 assert.equal(I.equip(s,'hobnail-boots'),true);
 assert.equal(I.equip(s,'dented-helm'),true);
 assert.equal(s.equipment.helm,'dented-helm');
 assert.equal(I.unequip(s,'helm'),true);
 assert.equal(I.wornId(s,'helm'),null);
 assert.equal(I.owns(s,'dented-helm'),true);
 assert.equal(I.unequip(s,'torso'),true);
 assert.equal(s.armor,0);
 assert.equal(I.armourMax(s),2);
 assert.equal(I.equip(s,'legacy-torso-2'),true);
 assert.equal(s.armor,2);
 assert.deepEqual(s.inventory,{lockpickTools:true,crackedMillBell:true});
 assert.deepEqual(s.story,{healerRescued:true});
 assert.equal(s.xp,90);
});

test('legacy forge upgrades retain ownership through later downgrades',()=>{
 const s={weapon:3,armor:2,shopOwned:{},shopEquip:{}};
 assert.equal(I.equip(s,'legacy-weapon-0'),true);
 assert.equal(I.weaponMax(s),3);
 assert.equal(I.equip(s,'legacy-weapon-3'),true);
 assert.equal(I.unequip(s,'torso'),true);
 assert.equal(I.armourMax(s),2);
 assert.equal(I.equip(s,'legacy-torso-2'),true);
});

test('quest discoveries are passive and unknown future flags remain visible',()=>{
 const s={inventory:{lockpickTools:true,mothglassCharm:true,bellkeeperCharm:true,gardenPetal:false,mysteriousCoin:true}};
 const found=I.keepsakes(s);
 assert.deepEqual(found.map(item=>item.id),['lockpickTools','mothglassCharm','bellkeeperCharm','mysteriousCoin']);
 assert.match(found[1].detail,/always active/i);
 assert.match(found[2].detail,/\+1 to forest-trail Spot/i);
 assert.equal(found[3].name,'Mysterious Coin');
});

test('all saved shop items exist in one shared catalogue, with matching slots',()=>{
 const ids=I.STOCK.map(item=>item.id);
 assert.equal(ids.length,19);
 assert.equal(new Set(ids).size,ids.length);
 for(const item of I.STOCK){
  assert.ok(I.SLOTS.some(slot=>slot.id===item.slot),item.id);
  assert.equal(I.itemById(item.id),item);
 }
 assert.match(source('shop/index.html'),/const stock=window.WillowmereInventory.STOCK/);
 assert.match(source('shop/index.html'),/window.WillowmereInventory.equip\(s,id\)/);
});

test('wooden shield is affordable stock, and only an owned, equipped shield enables blocks',()=>{
 const shield=I.itemById('wooden-shield');
 assert.equal(shield.cost,12);
 assert.equal(shield.quest,undefined,'available without repairing the high-tier racks');
 assert.equal(shield.slot,'shield');
 assert.match(shield.detail,/11 seconds/);
 assert(I.SLOTS.some(slot=>slot.id==='shield'));
 const save={weapon:2,armor:1,gold:38,shopOwned:{'wooden-shield':true,'hobnail-boots':true},
  shopEquip:{boots:'hobnail-boots'},equipment:{boots:'hobnail-boots'},story:{outfitterQuestComplete:true},inventory:{lockpickTools:true}};
 assert.equal(I.hasEquippedShield(save),false,'owning the shield is not enough');
 assert(I.equip(save,'wooden-shield'));
 assert.equal(I.hasEquippedShield(save),true);
 assert.equal(save.shopEquip.shield,'wooden-shield');
 assert.equal(save.equipment.shield,'wooden-shield');
 const restored=JSON.parse(JSON.stringify(save));
 assert.equal(I.hasEquippedShield(restored),true,'shield remains equipped after reloading');
 assert(I.unequip(restored,'shield'));
 assert.equal(I.hasEquippedShield(restored),false);
 assert.equal(I.owns(restored,'wooden-shield'),true,'removing the shield keeps it in Pack');
 assert.equal(restored.shopEquip.shield,undefined);
 assert.equal(restored.equipment.shield,undefined);
 for(const field of ['weapon','armor','gold','story','inventory'])assert.deepEqual(restored[field],save[field],field+' survives shield changes');
 assert.equal(I.wornId(restored,'boots'),'hobnail-boots');
 assert(I.equip(restored,'wooden-shield'),'can equip the same shield again without paying');
 assert.equal(restored.gold,38);
});

test('old saves and stale shield fields never invent a shield or change existing gear',()=>{
 const old={weapon:3,armor:2,equipment:{helm:'dented-helm'},shopOwned:{'dented-helm':true},story:{cottageComplete:true}};
 const before=JSON.stringify(old);
 assert.equal(I.hasEquippedShield(old),false);
 assert.equal(I.wornId(old,'helm'),'dented-helm');
 assert.equal(JSON.stringify(old),before,'reading the new slot does not migrate or rewrite an old save');
 for(const save of [null,undefined,{},
  {shopEquip:{shield:'wooden-shield'}},
  {equipment:{shield:'wooden-shield'}},
  {shopOwned:{'wooden-shield':true},shopEquip:{shield:'not-a-shield'}},
  {shopOwned:{'copper-sword':true},shopEquip:{shield:'copper-sword'}}]){
  assert.equal(I.hasEquippedShield(save),false);
 }
 const legacyExtra={shopOwned:{'wooden-shield':true},equipment:{shield:'wooden-shield'}};
 assert.equal(I.hasEquippedShield(legacyExtra),true,'both supported equipment fields use the same ownership rule');
 assert.equal(I.equip({},'wooden-shield'),false,'cannot equip an unowned shield');
});

test('shared inventory controls are available in overworld, interiors, shop and combat',()=>{
 for(const page of ['village-2d','healer','tavern','forest-cottage','house-books','shop','combat']){
  const html=expandVillageBoot(source(page+'/index.html'));
  assert.match(html,/\/assets\/willowmere-inventory.css/,page+' CSS');
  assert.match(html,/\/assets\/willowmere-inventory.js/,page+' model');
  assert.match(html,/\/assets\/willowmere-inventory-ui.js/,page+' UI');
  const scripts=[...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)].map(match=>match[1]).filter(Boolean);
  scripts.forEach((script,i)=>new vm.Script(script,{filename:page+'-'+i+'.js'}));
 }
 new vm.Script(source('assets/willowmere-inventory-ui.js'));
});

test('no weapon swapping during combat and saves remain active-profile isolated',()=>{
 const ui=source('assets/willowmere-inventory-ui.js');
 assert.match(ui,/if\(isFighting\(\)\)/);
 assert.match(ui,/profiles.saveKey\(\)/);
 assert.match(ui,/window.MQ.s=s/,'combat writes update battle memory');
 assert.match(source('combat/index.html'),/window.WillowmereInventory.weaponMax\(s\)/);
 assert.match(source('combat/index.html'),/window.WillowmereInventory.armourMax\(s\)/);
});

test('equipped tab shows a rotating full-body preview rendered by the actual painted hero system',()=>{
 const ui=source('assets/willowmere-inventory-ui.js');
 const css=source('assets/willowmere-inventory.css');
 const appearance=source('assets/hero-appearance-v2.js');
 assert.match(ui,/<canvas id="wmi-hero-canvas/);
 assert.match(ui,/appearance\.draw\(ctx,\{x:w\/2,y:h-9,face,row,frame:previewFrame/);
 assert.match(ui,/data-wmi-turn="-1"/);
 assert.match(ui,/data-wmi-turn="1"/);
 assert.match(ui,/cancelAnimationFrame\(previewRaf\)/,'animation is stopped when inventory closes');
 assert.match(ui,/window\.WillowmereAppearance\.invalidate\(\)/,'outfit preview refreshes after equipping');
 assert.match(appearance,/hero-walk-leather-v2\.webp/);
 assert.match(appearance,/hero-walk-mail-v2\.webp/);
 assert.match(css,/\.wmi-preview canvas\{display:block/);
 assert.match(source('combat/index.html'),/\/assets\/hero-appearance-v2\.js/,'combat page loads the shared hero painter for its inventory');
 assert.match(source('village-2d/index.html'),/height:49\.6/,'world hero remains the original size');
});

test('New weight classes add one damage unit without upgrading the saved rank or changing starter gear',()=>{
 const save={weapon:0,shopOwned:{'stone-greatsword':true,'iron-greatsword':true,'stone-sword':true,'worn-iron':true}};
 assert.equal(I.weaponDamage(save),1);
 for(const [ordinary,upgrade,rank] of [['stone-sword','stone-greatsword',1],['worn-iron','iron-greatsword',2]]){
  assert(I.equip(save,ordinary));
  const damage=I.weaponDamage(save);
  assert(I.equip(save,upgrade));
  assert(I.itemById(upgrade).quest);
  assert.equal(I.weaponDamage(save),damage+1);
  assert.equal(save.weapon,rank);
  assert.equal(I.wornId(JSON.parse(JSON.stringify(save)),'weapon'),upgrade);
  assert(I.owns(save,ordinary));
 }
 assert.equal(I.weaponDamage({weapon:1,shopEquip:{weapon:'iron-greatsword'}}),2);
});
