import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');

test('Optional fullscreen home-screen app uses the existing same-origin entry and all room routes',()=>{
 const manifest=JSON.parse(read('willowmere-app.json'));
 assert.equal(manifest.id,'/willowmere');
 assert.equal(manifest.display,'fullscreen');
 assert.equal(manifest.start_url,'/village-2d/');
 assert.equal(manifest.scope,'/');
 assert.match(read('village-2d/index.html'),/<link rel="manifest" href="\/willowmere-app\.json\?v=home1">/);
 for(const path of ['/village-2d/','/shop/','/combat/','/healer/','/west-forest/']){
  assert(path.startsWith(manifest.scope));
 }
 assert.equal(manifest.icons.length,2);
 for(const icon of manifest.icons){
  assert.match(icon.src,/^data:image\/png;base64,/);
  const b=Buffer.from(icon.src.split(',')[1],'base64'),w=b.readUInt32BE(16),h=b.readUInt32BE(20);
  assert.equal(icon.sizes,w+'x'+h);
  assert([192,512].includes(w)&&w===h);
 }
});
