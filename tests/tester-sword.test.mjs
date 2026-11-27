import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import I from '../assets/willowmere-inventory.js';
import campaign from '../village-campaign.js';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const ordinary={className:'Rogue',weapon:1,weaponVariant:'stone-sword',
 shopEquip:{weapon:'stone-sword',helm:'worn-cap'},shopOwned:{'stone-sword':true},xp:44,
 story:{libraryQuestComplete:true},badges:{testStory:['moon-shade-breaker']},inventory:{riverPerch:true}};
const key='math-quest-willowmere-v3';

test('Retirement migrates all slots, preserving real gear, quest history, loot and test-era badge provenance',()=>{
 const stale={...structuredClone(ordinary),testKit:true};
 const malformed={...structuredClone(ordinary),testKit:true,shopEquip:{weapon:'tester-sword',helm:'worn-cap'},
  shopOwned:{'stone-sword':true,'tester-sword':true},equipment:{weapon:'tester-sword'},
  collectionPins:{item:{id:'tester-sword'},badge:'forest-friend'}};
 const data=new Map([[key,JSON.stringify(stale)],[key+'-slot-2',JSON.stringify(malformed)],
  [key+'-slot-3',JSON.stringify(ordinary)],['willowmere-character-names-v1','{"2":"Platon"}']]);
 let writes=[];
 const localStorage={getItem:k=>data.get(k)??null,setItem:(k,v)=>{data.set(k,v);writes.push(k);}};
 const context=vm.createContext({localStorage,window:{}});
 vm.runInContext(read('profile-saves.js'),context);
 assert.deepEqual(writes,[key,key+'-slot-2']);
 assert.deepEqual(JSON.parse(data.get(key)),ordinary);
 const migrated=JSON.parse(data.get(key+'-slot-2'));
 assert.equal(migrated.testKit,undefined);
 assert.equal(I.wornId(migrated,'weapon'),'stone-sword');
 assert.deepEqual(migrated.shopEquip,{helm:'worn-cap'});
 assert.deepEqual(migrated.collectionPins,{badge:'forest-friend'});
 assert.deepEqual(migrated.equipment,{});
 assert.deepEqual(migrated.shopOwned,ordinary.shopOwned);
 assert.equal(data.get('willowmere-character-names-v1'),'{"2":"Platon"}');
 vm.runInContext(read('profile-saves.js'),context);
 assert.deepEqual(writes,[key,key+'-slot-2']);
});
test('No public equipment or progression shortcut can be re-enabled by an old save flag',()=>{
 const stale={...ordinary,testKit:true};
 assert.equal(I.itemById('tester-sword'),null);
 assert.equal(I.equip(stale,'tester-sword'),false);
 assert.equal(I.wornId(stale,'weapon'),'stone-sword');
 assert.equal(I.ownedGear(stale).some(x=>x.id==='tester-sword'),false);
 assert.equal(campaign.canEnter({testKit:true},'forestCottage'),false);
 assert.equal(campaign.healerLock({testKit:true}),'tools');
 for(const p of ['assets/willowmere-inventory-ui.js','village-2d/index.html','healer/index.html','tavern/index.html']){
  assert.doesNotMatch(read(p),/toggle-test-kit|wmi-testkit|Enable Test Kit|one-hit sword/i,p);
 }
 assert.doesNotMatch(read('combat/index.html'),/M\.s\.testKit\?Math\.max\(1,b\.hp\)|One-Hit Sword/);
 assert.doesNotMatch(read('shop/forge-battle.mjs'),/M\.s\.testKit/);
});
