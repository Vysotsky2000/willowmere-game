import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import test from 'node:test';

const require=createRequire(import.meta.url);
const I=require('../assets/willowmere-inventory.js');
const L=require('../assets/willowmere-loot.js');
const F=require('../village-2d/forest-exploration.js');
const source=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8');
const save=()=>({weapon:0,armor:0,story:{},inventory:{},shopOwned:{},shopEquip:{},equipment:{},skills:{Spot:2},stats:{WIS:12}});

test('four quest finds use real shared equipment slots and are not sold in the shop',()=>{
 const ids=Object.values(L.FIXED);
 assert.equal(new Set(ids).size,4);
 for(const id of ids){
   const item=I.itemById(id);
   assert.ok(item,`${id} is registered`);
   assert.ok(I.SLOTS.some(s=>s.id===item.slot));
 }
 assert.ok(I.FOUND_GEAR.some(i=>i.id==='duke-needle'));
 assert.ok(I.FOUND_GEAR.some(i=>i.id==='whisper-ring'));
 assert.ok(!I.STOCK.some(i=>i.id==='duke-needle'||i.id==='whisper-ring'));
});

test('new characters start without found gear; each discoverable item is awarded once',()=>{
 const s=save();
 for(const id of Object.values(L.FIXED))assert.equal(I.owns(s,id),false);
 for(const id of Object.values(L.FIXED)){
   assert.equal(L.award(s,id)?.id,id);
   assert.equal(L.award(s,id),null,'no duplicate copy');
   assert.equal(I.owns(s,id),true);
 }
 assert.equal(L.award(s,'runeblade'),null,'unknown or inappropriate items cannot be minted');
 assert.equal(I.ownedGear(s).filter(i=>idsInclude(L.FIXED,i.id)).length,4);
});
function idsInclude(record,id){return Object.values(record).includes(id);}

test('loot equipment can be equipped, replaced, removed, and survives JSON saves',()=>{
 const s=save();
 L.award(s,L.FIXED.tavernDuke);L.award(s,L.FIXED.bellkeeper);
 assert.equal(I.equip(s,'duke-needle'),true);
 assert.equal(s.weapon,1);
 assert.equal(I.wornId(s,'weapon'),'duke-needle');
 assert.equal(I.equip(s,'whisper-ring'),true);
 assert.equal(I.skillBonus(s,'Spot'),1);
 assert.equal(I.skillBonus(s,'Open Lock'),0);
 const restored=JSON.parse(JSON.stringify(s));
 assert.equal(I.wornId(restored,'ring'),'whisper-ring');
 assert.equal(I.unequip(restored,'ring'),true);
 assert.equal(I.skillBonus(restored,'Spot'),0);
 assert.equal(I.owns(restored,'whisper-ring'),true);
});

test('a pack shortbow is a manual, one-time find and rank-zero bow use preserves owned swords',()=>{
 const s={...save(),weapon:2,armor:1};
 assert.equal(I.equip(s,'shortbow'),false);
 assert.equal(I.STOCK.some(item=>item.id==='shortbow'),false);
 assert.equal(L.award(s,'shortbow')?.name,'Field shortbow');
 assert.equal(I.wornId(s,'weapon'),'legacy-weapon-2','finding it leaves the sword equipped');
 assert.equal(I.equip(s,'shortbow'),true);
 const restored=JSON.parse(JSON.stringify(s));
 assert.equal(I.wornId(restored,'weapon'),'shortbow');
 assert.equal(restored.weapon,0);
 assert.equal(restored.armor,1);
 assert.equal(I.weaponMax(restored),2);
 assert.equal(L.award(restored,'shortbow'),null);
 assert.equal(I.equip(restored,'legacy-weapon-2'),true);
 assert.equal(I.owns(restored,'shortbow'),true);
});

test('road, forest and deep forest drop odds are appropriately rare',()=>{
 assert.equal(L.rollDrop(save(),{source:'roam'},()=>.08),null,'roads fail at 8%');
 assert.equal(L.rollDrop(save(),{source:'roam',biome:'forest'},()=>.15),null,'outer forest fails at 15%');
 assert.ok(L.rollDrop(save(),{source:'roam',biome:'forest',zone:'southern-hushwood'},()=>.20)?.id,'deep forest can succeed at 20%');
 assert.equal(L.rollDrop(save(),{source:'quest',biome:'forest'},()=>0),null);
 assert.equal(L.rollDrop(save(),{source:'roam',foe:'night-witness'},()=>0),null);
 assert.equal(L.rollDrop(save(),{source:'roam',foe:'candlegrin'},()=>0),null);
});

test('random loot never creates duplicate owned gear or expensive quest shop weapons',()=>{
 const s=save();
 for(const id of ['cloth-wraps','leather-cap','leather-greaves'])L.award(s,id);
 assert.equal(L.rollDrop(s,{source:'roam'},()=>0),null);
 const found=L.rollDrop(s,{source:'roam',biome:'forest',zone:'southern-hushwood'},()=>0);
 assert.ok(['worn-gauntlets','hobnail-boots','rusty-greaves'].includes(found.id));
 assert.equal(I.owns(s,found.id),true);
 assert.equal(L.award(s,found.id),null);
 assert.equal(I.owns(s,'worn-iron'),false);
});

test('campsite is inside southern woods and separate from Listening Stones',()=>{
 assert.equal(F.zoneAt(F.campsite)?.id,'southern-hushwood');
 assert.equal(F.nearCampsite(F.campsite),true);
 assert.equal(F.nearHollow(F.campsite),false);
 assert.equal(F.nearCampsite(F.hollow),false);
});

test('all four quest rewards and battle drops are connected to real game pages',()=>{
 const healer=source('healer/index.html');
 assert.match(healer,/medicineChest/);
 assert.match(healer,/FIXED\.healerChest/);
 const forest=source('village-2d/index.html');
 assert.match(forest,/forest-camp-search/);
 assert.match(forest,/FIXED\.forestCamp/);
 assert.match(forest,/villageForestZone/);
 const combat=source('combat/index.html');
 assert.match(combat,/FIXED\.tavernDuke/);
 assert.match(combat,/rollDrop\(M\.s/);
 assert.match(combat,/itemNotice\+=/,'drops do not overwrite lockpick discovery');
 const cottage=source('forest-cottage/index.html');
 assert.match(cottage,/FIXED\.bellkeeper/);
 assert.match(cottage,/WillowmereInventory\.skillBonus/);
});
