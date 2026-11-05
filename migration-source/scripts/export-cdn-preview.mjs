/** Package the actual GPU + Canvas fallback pages with their local assets.
 * Real PixiJS 8.16.0 still downloads through the pinned import map; no fake GPU.
 * This export is a developer preview; it does not replace the live RPG.
 */
import fs from 'node:fs';
import path from 'node:path';
const out='dist-cdn';
fs.rmSync(out,{recursive:true,force:true});
fs.mkdirSync(out,{recursive:true});
for(const folder of ['assets','preview'])fs.cpSync('public/'+folder,path.join(out,folder),{recursive:true});
fs.cpSync('build/typed',path.join(out,'build/typed'),{recursive:true});
for(const file of ['pixi-preview.html','canvas-proof.html'])fs.copyFileSync(file,path.join(out,file));
const html=fs.readFileSync(path.join(out,'pixi-preview.html'),'utf8');
const boot=fs.readFileSync(path.join(out,'preview/gpu-bootstrap.js'),'utf8');
if(!html.includes('pixi.js@8.16.0/dist/pixi.min.mjs')||!html.includes('gpu-bootstrap.js'))
  throw Error('Expected pinned genuine Pixi v8.16.0 import map plus abortable bootstrap');
if(!boot.includes('GPU_SCENE_TIMEOUT_MS')||!boot.includes("fallback"))throw Error('Canvas fallback is missing');
fs.writeFileSync(path.join(out,'README.txt'),
`Willowmere GPU village EXPERIMENT. Host this directory using a static HTTP server. Open /pixi-preview.html. The GPU mode downloads genuine PixiJS v8.16.0 via jsDelivr; it requires WebGL2 and network access. If that cannot start in time, it opens /canvas-proof.html automatically. Neither version runs the full RPG; source save data is not changed. No local GPU verification was possible in the packaging environment. The full RPG is separately available on the user's live Site at /classic/.\n`);
console.log('Exported GPU + Canvas fallback preview to',out);
