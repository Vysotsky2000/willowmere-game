import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import path from 'node:path';
const root='dist-cdn';
const scene=JSON.parse(fs.readFileSync(path.join(root,'preview/scene-build26.json')));
const html=fs.readFileSync(path.join(root,'pixi-preview.html'),'utf8');
test('CDN preview loads real pinned PixiJS without substituting a renderer',()=>{
 assert.match(html,/<script type="importmap">/);
 assert.match(html,/https:\/\/cdn\.jsdelivr\.net\/npm\/pixi\.js@8\.16\.0\/dist\/pixi\.min\.mjs/);
 assert.match(html,/preview\/gpu-bootstrap\.js/);
 assert.doesNotMatch(html,/src\/renderer\/pixi-preview\.ts/);
 const entry=fs.readFileSync(path.join(root,'build/typed/renderer/pixi-preview.js'),'utf8');
 assert.match(entry,/from 'pixi\.js'/);
 assert.match(entry,/captureLegacyHero/);
 assert.doesNotMatch(entry,/localStorage\.setItem/);
 assert.ok(fs.existsSync(path.join(root,'build/typed/renderer/pixi-world.js')));
 const boot=fs.readFileSync(path.join(root,'preview/gpu-bootstrap.js'),'utf8');
 assert.match(boot,/GPU_SCENE_TIMEOUT_MS/);
 assert.match(boot,/abort\.abort\(\)/);
});
test('all external preview assets are exported with the correct paths',()=>{
 assert.equal(scene.sprites.length,100);
 for(const item of scene.sprites)for(const url of [item.url,...(item.frames??[])]){
   assert.ok(fs.statSync(path.join(root,url.replace(/^\.?\//,''))).size>100,`${item.id}: ${url}`);
 }
 assert.ok(fs.existsSync(path.join(root,'preview/navigation-build26.json')));
});
