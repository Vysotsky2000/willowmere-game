import {readFileSync,statSync} from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const world=read('dist/village-2d/index.html');
const shop=read('dist/shop/index.html');
const combat=read('dist/combat/index.html');
for(const [name,html] of [['overworld',world],['shop',shop],['combat',combat]]){
  const scripts=[...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)].map(x=>x[1]).filter(Boolean);
  for(const [i,source] of scripts.entries())new vm.Script(source,{filename:name+'-'+i+'.js'});
}
assert.match(world,/id:'shop',name:'The Worn Shield · Outfitter'/,'south blue-roofed house is a humble shop');
assert.match(world,/if\(b.id==='shop'\)\{enterShop\(\);return;\}/,'shop has interactive doorway');
assert.match(world,/location.assign\('\/shop\/'\)/,'door opens the walkable shop');
assert.match(world,/candidate.id==='shop'\?'Enter shop'/,'nearby UI explicitly labels the shop');
assert.match(world,/drawShopSign\(\)/,'visible painted wooden gear sign');
assert.match(world,/willowmere-shop-village-return/,'return to same village entrance');
assert.match(shop,/village-outfitter-v1.webp/,'small timber-cottage background loaded');
assert.doesNotMatch(shop,/bg.src='\.\/shop-interior-v1.webp'/,'grand archway is reserved for a later village');
assert.match(shop,/torren-blacksmith-v1.webp/,'NPC portrait accompanies dialogue');
assert.match(shop,/torren-world-painterly-v2.webp/,'the in-world merchant uses a matching painted sprite, not a photo portrait');
assert.match(shop,/cameraZoom=\(\)=>innerWidth<650\?\.86/,'mobile framing shows the room');
assert.match(shop,/hero=\{x:513,y:570,face:'up'\}/,'hero begins on the cottage floor');
assert.match(shop,/\{x:75,y:369,w:70,h:26\}/,'barrel blocks only its grounded base');
assert.match(shop,/foreground-alpha\.js/,'shop loads real alpha silhouettes for furniture');
assert.match(shop,/WillowmereProfiles/,'shared character-save API');
for(const gear of ['stone-sword','copper-sword','worn-iron','old-padded','cracked-leather','rusted-mail','patched-boots','worn-gauntlets','leather-greaves','dented-helm'])assert.ok(shop.includes(gear),gear+' exists in stock');
assert.match(shop,/s.shopOwned\[id\]=true/,'purchase ownership persists');
assert.match(shop,/s.shopEquip\[item.slot\]=id/,'items can be equipped separately');
assert.match(shop,/outfitterQuestComplete=true/,'repair quest has persistent completion');
assert.match(shop,/s.gold=\(Number\(s.gold\)\|\|0\)\+20/,'quest grants modest gold');
assert.match(shop,/s.xp=\(Number\(s.xp\)\|\|0\)\+10/,'quest awards learning XP');
assert.match(shop,/for\(const part of foreground\)if\(hero.y<part.feet\)drawForeground\(part\)/,'foreground depth uses hero feet and isolated alpha layers');
assert.doesNotMatch(shop,/g\.clip\(\);g\.drawImage\(bg/,'never replay clipped background rectangles over the hero');
assert.match(shop,/const overlaps=.*obstacles/,'physics uses discrete object bases');
assert.match(combat,/M.equippedWeaponName=function/,'combat respects secondhand weapon names');
assert.match(combat,/M.accessoryGuard=function/,'the better old helm/greaves offer modest protection');
assert.match(combat,/\{name:"Iron sword",damage:3,cost:240,/,'legacy sword ranks and saves remain stable');
for(const path of ['dist/shop/village-outfitter-v1.webp','dist/shop/shop-interior-v1.webp','dist/shop/torren-blacksmith-v1.webp','dist/shop/torren-world-painterly-v2.webp']){
  const size=statSync(new URL('../'+path,import.meta.url)).size;
  assert.ok(size>10000&&size<5_000_000,path+' is optimized and present');
}
console.log('PASS shop entrance, sign, walkable interior, foreground, economy, quest, shared saves, and syntax');
