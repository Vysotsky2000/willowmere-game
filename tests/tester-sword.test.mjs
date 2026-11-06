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
