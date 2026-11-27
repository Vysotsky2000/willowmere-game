import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';

const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const source=read('assets/hero-appearance-v2.js');

test('painted outfit skips the fallback; missing and failed outfits still request it',()=>{
  class Sprite{constructor(){this.complete=true;this.naturalWidth=1448;}}
  const scope={window:{},Image:Sprite,performance:{now:()=>0},localStorage:{getItem:()=>null}};
  vm.runInNewContext(source,scope);
  const A=scope.window.WillowmereAppearance;
  let count=0;const legacy={naturalWidth:1448};
  const fallback=()=>{count++;return legacy;};
  const defaultAtlas=A.atlas({armor:0},fallback);
  assert.match(defaultAtlas.src,/cloth-v2/);
  assert.equal(count,0);
  assert.equal(A.atlas({armor:3},fallback),legacy);
  assert.equal(count,1);
  assert.equal(A.atlas({armor:0},legacy),defaultAtlas);
  defaultAtlas.complete=false;
  assert.equal(A.atlas({armor:0},fallback),legacy);
  defaultAtlas.complete=true;defaultAtlas.naturalWidth=0;
  assert.equal(A.atlas({armor:0},fallback),legacy);
  assert.equal(A.atlas({armor:0},legacy),legacy);
  assert.equal(count,3);
  const village=read('village-2d/index.html');
  assert.match(village,/fallback:preparedHeroAtlas,grounded:/);
  assert.match(village,/if\(heroWalkAtlas\?\.complete\)drawLegacyHero/);
});
