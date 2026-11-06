import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const village=readFileSync(new URL('../village-2d/index.html',import.meta.url),'utf8');
const combat=readFileSync(new URL('../combat/index.html',import.meta.url),'utf8');
const cutouts=JSON.parse(readFileSync(new URL('../assets/cutout-review.json',import.meta.url),'utf8'));

test('forest exploration and forest cottage coexist without route or creature collisions',()=>{
 for(const html of [village,combat])for(const [,source] of html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g))
  if(source.trim())assert.doesNotThrow(()=>new vm.Script(source));
 for(const route of ['forestHollow','forestCottage'])assert.match(village,new RegExp(`if\\(b\\.id==='${route}'`));
 for(const foe of ['veilmoth','briar-revenant','bellwraith']){
  assert.match(combat,new RegExp(`['"]?${foe}['"]?:\\{name:`));
  assert.match(combat,new RegExp(`image\\('${foe}'`));
 }
 assert.match(combat,/html\.forest-encounter \.battle:not\(\.hidden\)/);
 assert.match(combat,/html\.cottage-encounter \.battle:not\(\.hidden\)/);
 assert.match(combat,/encounterOutcome==='victory'&&cottageOrigin/);
 assert.match(village,/frame,height:49\.6/);
});

test('forest relic and cottage reward remain separate persistent inventory items',()=>{
 assert.match(village,/mothglassCharm=true/);
 assert.match(village,/bellkeeperCharm\?1:0/);
 const paths=new Set(cutouts.assets.map(asset=>asset.path));
 assert.equal(paths.size,cutouts.assets.length,'asset registry may not contain duplicates');
 for(const item of ['forest-battle-clearing-v1.svg','forest-veilmoth-v1.svg','forest-briar-revenant-v1.svg'])
  assert.ok(paths.has('assets/'+item));
 for(const item of ['cottage-room-v1.svg','bellmaker-sprite-v1.svg','bellwraith-v1.svg'])
  assert.ok(paths.has('forest-cottage/'+item));
});
