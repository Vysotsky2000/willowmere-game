import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import test from 'node:test';

const require=createRequire(import.meta.url);
const I=require('../assets/willowmere-inventory.js');
const file=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');

test('Tester Sword is visible and equipped only during Test Kit, with normal gear preserved',()=>{
 const s={weapon:2,armor:1,weaponVariant:'worn-iron',shopEquip:{weapon:'worn-iron'},shopOwned:{'worn-iron':true}};
 assert.equal(I.owns(s,'tester-sword'),false);
 assert.equal(I.wornId(s,'weapon'),'worn-iron');
 assert.equal(I.ownedGear(s).some(x=>x.id==='tester-sword'),false);
 s.testKit=true;
 assert.equal(I.owns(s,'tester-sword'),true);
 assert.equal(I.wornId(s,'weapon'),'tester-sword');
 assert.equal(I.ownedGear(s).find(x=>x.id==='tester-sword')?.equipped,true);
 assert.equal(I.itemById('tester-sword')?.name,'Tester’s One-Hit Sword');
 assert.equal(I.equip(s,'tester-sword'),true);
 assert.equal(s.weapon,2,'activating test sword never weakens real sword');
 s.testKit=false;
 assert.equal(I.wornId(s,'weapon'),'worn-iron');
 assert.equal(I.ownedGear(s).some(x=>x.id==='tester-sword'),false);
 assert.deepEqual(s.shopOwned,{'worn-iron':true});
});

test('mobile Bag offers one-tap QA enable/disable and combat retains instant lethality',()=>{
 const ui=file('assets/willowmere-inventory-ui.js');
 assert.match(ui,/get\('qa'\)==='1'/);
 assert.match(ui,/Equip one-hit Test Sword/);
 assert.match(ui,/data-wmi-testkit/);
 assert.match(ui,/s\.testKit=!s\.testKit/);
 assert.match(ui,/write\(s\);render\(\)/);
 const combat=file('combat/index.html');
 assert.match(combat,/M\.s\.testKit\?Math\.max\(1,b\.hp\)/);
 assert.match(ui,/profiles\.saveKey\(\)/,'only active hero is modified');
});

test('one-hit sword is discoverable on the regular Bag screen, even without the QA URL',()=>{
 const ui=file('assets/willowmere-inventory-ui.js');
 assert.match(ui,/function testSwordOffer\(\)/);
 assert.match(ui,/slot\.id==='weapon'&&!s\.testKit\?testSwordOffer\(\)/);
 assert.match(ui,/data-wmi-testkit="toggle">Equip/);
 assert.doesNotMatch(ui,/if\(!qaAccess&&!s\.testKit\)return;/,'no hidden QA gate on the equip button');
 assert.match(ui,/if\(isFighting\(\)\)/,'combat still locks equipment changes');
});

test('all live interiors and overworld request the new inventory assets instead of cached copies',()=>{
 for(const page of ['village-2d','healer','tavern','forest-cottage','house-books','shop','combat','alchemist-workshop','garden-roots']){
   const html=file(page+'/index.html');
   assert.match(html,/\/assets\/willowmere-inventory\.js\?v=(?:river-perch1|last-morning1|river-supper1|perchstack1|tension1|moth-hearth1|mara1|ratwatch1|pockets1)/,page+' updated inventory model');
   for(const name of ['willowmere-inventory-ui.js','willowmere-inventory.css'])
     assert.ok(html.includes('/assets/'+name+'?v=21')||html.includes('/assets/'+name+'?v=river-supper1')||html.includes('/assets/'+name+'?v=moth-hearth1')||html.includes('/assets/'+name+'?v=mara1'),page+' '+name);
 }
 assert.match(file('village-2d/index.html'),/road-follower\.js\?v=25/);
});

test('shadow-haunt story lines remain in-world while its mathematical challenge survives',()=>{
 const follower=file('road-follower.js');
 assert.doesNotMatch(follower,/The numbers dissolve|The black numbers dissolve|The world pauses while you roll/);
 assert.match(follower,/The shadow recoils, then melts into the fog/);
 assert.match(follower,/The black current swallows its whisper/);
 assert.match(follower,/Multiples of 7/,'challenge itself is preserved');
});
