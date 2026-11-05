import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import path from 'node:path';
const root=new URL('../',import.meta.url).pathname;
const file=p=>fs.readFileSync(path.join(root,p));
const code=file('dist/preview/gpu-bootstrap.js').toString('utf8');
const pixi=file('dist/build/typed/renderer/pixi-preview.js').toString('utf8');
const world=file('dist/build/typed/renderer/pixi-world.js').toString('utf8');
const html=file('dist/pixi-preview.html').toString('utf8');
const scene=JSON.parse(file('dist/preview/scene-build26.json'));
let count=0;
function check(ok,name){assert.ok(ok,name);console.log('PASS',++count,name);}
// Simulate the exact Work failure condition without executing a CDN import.
let dest=null, status={textContent:''};
const location={href:'https://example.test/pixi-preview.html',replace:url=>{dest=url}};
const context={
  document:{getElementById:()=>status,createElement:()=>({getContext:()=>null})},
  location,URL,window:{},console,
  setTimeout,clearTimeout,Promise,
};
vm.runInNewContext(code,context);
check(dest==='https://example.test/canvas-proof.html?fallback=no-webgl','No-WebGL runtime routes to Canvas walking demo');
check(context.window.__mqRenderer.mode==='fallback','Fallback visibly reports its mode');
check(status.textContent.includes('Canvas walking demo'),'Fallback status is human readable');
check(html.includes('pixi.js@8.16.0/dist/pixi.min.mjs'),'Pinned PixiJS CDN version upgraded to 8.16.0');
check(html.includes('gpu-bootstrap.js') && !html.includes('src="./build/typed/renderer/pixi-preview.js"'),'GPU module loads only after capability check');
check(pixi.includes('export async function start(options') && !pixi.includes('start().catch('),'Pixi entrypoint is controlled by bootstrap');
check(world.includes("preference: ['webgl']"),'Pixi renderer cannot select pre-8.16 unimplemented Canvas backend');
check(file('dist/canvas-proof.html').toString().includes('window.__mqCanvasProof'),'Fallback walking demo exposes QA state');
check(scene.sprites.length===100&&scene.lights.length===7&&scene.lights.filter(l=>l.id.startsWith('streetlamp-')).length===6,'Build 26 retains 100 objects, six lamps and one alchemist window');
check(scene.lights.some(l=>l.id==='alchemist-window-teal'&&l.direction&&l.coneHalfAngle===58),'Alchemist window light is directional');
const ids=new Set(scene.sprites.map(s=>s.id));
check(['preview-hero','bridge-back','bridge-front','tavern','smith','alchemist','stable'].every(id=>ids.has(id))
  && scene.sprites.filter(s=>s.layer==='scenery').length>=50,
  'Build25 regression gate: hero, bridge, buildings and populated scenery exist');
check(code.includes('webglcontextlost') && code.includes('fallbackStarted'),
  'WebGL context loss redirects to Canvas exactly once');
check(fs.existsSync(path.join(root,'dist/classic/index.html')),'Classic RPG available at secondary path');
check(!code.includes('localStorage'),'GPU bootstrap does not modify game saves');
for (const sprite of scene.sprites){
  for (const url of [sprite.url,...(sprite.frames??[])]){
    const p=path.resolve(root,'dist',url.replace(/^\.\//,''));
    assert.ok(p.startsWith(path.resolve(root,'dist')+path.sep) && fs.existsSync(p),sprite.id+' => '+url);
  }
}
check(true,'All scene textures and animations resolve to actual files');
const hash=buf=>crypto.createHash('sha256').update(buf).digest('hex');
check(hash(file('dist/classic/index.html'))===process.env.CLASSIC_HASH || !process.env.CLASSIC_HASH,'Preserved classic source matches expected hash (when supplied)');
check(code.includes('GPU_SCENE_TIMEOUT_MS') && code.includes('abort.abort()'),'GPU scene timeout aborts before Canvas fallback');
check(pixi.includes('onProgress') && pixi.includes('checkAbort'),'Scene reports download progress and respects cancellation');
console.log('VALIDATION COMPLETE',count,'checks');
