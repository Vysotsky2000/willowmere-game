import {readFileSync,statSync} from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const script=read('dist/assets/hero-appearance-v2.js');
new vm.Script(script);
const save={};
class MockImage{constructor(){this.complete=true;this.naturalWidth=1448;this.naturalHeight=1086;}}
const scope={window:{WillowmereProfiles:{saveKey:()=> 'slot-a'}},Image:MockImage,
  performance:{now:()=>1000},localStorage:{getItem:key=>JSON.stringify(save[key]||{})}};
vm.runInNewContext(script,scope);
const appearance=scope.window.WillowmereAppearance;
assert.equal(appearance.outfit({}),'cloth');
assert.equal(appearance.outfit({shopEquip:{torso:'old-padded'}}),'cloth');
assert.equal(appearance.outfit({shopEquip:{torso:'cracked-leather'}}),'leather');
assert.equal(appearance.outfit({shopEquip:{torso:'rusted-mail'}}),'mail');
assert.equal(appearance.outfit({armor:1}),'leather');
assert.equal(appearance.outfit({armor:2}),'mail');
assert.equal(appearance.outfit({armor:4}),'old');
save['slot-a']={shopEquip:{torso:'cracked-leather',helm:'dented-helm'},gold:42};appearance.invalidate();
assert.equal(appearance.state().shopEquip.helm,'dented-helm');
assert.match(appearance.atlas().src,/hero-walk-leather-v2\.webp$/);
for(const variant of ['cloth','leather','mail']){
  const path='dist/assets/hero-walk-'+variant+'-v2.webp';
  assert.ok(statSync(new URL('../'+path,import.meta.url)).size>100_000,path);
}
for(const interior of ['shop','healer','tavern','house-books','village-2d']){
  const html=read('dist/'+interior+'/index.html');
  assert.match(html,/hero-appearance-v2\.js/,interior+' loads shared outfit renderer');
  assert.match(html,/WillowmereAppearance\.draw\(/,interior+' draws outfit on its character');
  const scripts=[...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)];
  for(const s of scripts)if(s[1].trim())new vm.Script(s[1],{filename:interior});
}
const village=read('dist/village-2d/index.html');
assert.match(village,/frame,height:49\.6,fallback:preparedHeroAtlas\(\)/,'village preserves its original small hero');
assert.match(village,/hero\.y-44/,'village torch follows the restored small hero');
assert.match(read('dist/healer/index.html'),/geometry\.foreground\(g,map,hero,322,285/);
assert.match(read('dist/tavern/index.html'),/geometry\.foreground\(g,map,hero,320,283/);
assert.match(read('dist/house-books/index.html'),/geometry\.foreground\(g,map,hero,320,283/);
console.log('PASS 3 painted equipment tiers, saved gear, original village scale, larger interior actors and depth masks');
