/** Deterministic read-only export of Build 26 object geometry for a GPU preview.
 * Source game and saved progress are not modified. Rendered landscape/bridge
 * are NOT a pixel-identical replacement for the Canvas engine yet.
 */
import vm from 'node:vm';import fs from 'node:fs';import path from 'node:path';
import {fromBuild26Objects} from '../build/typed/renderer/legacy-scene-adapter.js';
import {validateSceneSnapshot} from '../build/typed/renderer/scene-data.js';
const M={WorldArt:{},s:{worldVersion:0,steps:0},save(){},toast(){}};
class FakeImage {naturalWidth=0;width=0;height=0;set src(x){this._src=x;}}
const sandbox={window:{MQ:M,matchMedia(){return {matches:true}}},navigator:{userAgent:'Android'},Image:FakeImage,Promise,Math};
vm.createContext(sandbox);
for(const script of ['07-world-assets.js','08-terrain-weather.js']){
  vm.runInContext(fs.readFileSync('src/legacy/'+script,'utf8'),sandbox,{filename:script,timeout:10000});
}
const W=M.WorldArt;
const arch=fromBuild26Objects(W.objects,{buildings:{width:1254,height:1254},properties:{width:1254,height:1254}},W.heightAt);
// Use actual footprint geometry instead of circular or unoccluded lamp pools.
// These are ground-plane blockers; later moving actors will need dynamic blockers.
const blockers=W.buildingFootprints.map(o=>o.footScreen.map(p=>({x:p.x,y:p.y})));
const lights=W.streetLamps.map((o,i)=>{
 const position={x:o.x+o.w*.29,y:o.y-W.heightAt(o.x,o.y)-o.h*.56};
 return {id:`streetlamp-${i}`,position,color:0xffc67f,radius:115,intensity:.21,
  occluders:blockers.filter(poly=>poly.some(p=>Math.hypot(p.x-position.x,p.y-position.y)<150))};
});
// The alchemist's blue window already exists in the painterly bitmap.
// Its restrained exterior spill is a source-based cone from the right-hand
// window toward the road, NOT a symmetric glow under the building. Derive
// from the canonical building sprite so it stays aligned if artwork moves.
const alchemist=arch.sprites.find(s=>s.id==='alchemist');
if(!alchemist)throw new Error('Alchemist missing from Build26 scene');
const arcPosition={x:alchemist.worldPosition.x+alchemist.size.x*.91,
  y:alchemist.worldPosition.y+alchemist.size.y*.80};
lights.push({id:'alchemist-window-teal',position:arcPosition,
  color:0x63b3ae,radius:82,intensity:.16,direction:{x:1,y:.32},coneHalfAngle:58,
  occluders:blockers.filter(poly=>poly.some(p=>Math.hypot(p.x-arcPosition.x,p.y-arcPosition.y)<125))});
const terrain=[];
for(let y=0;y<1900;y+=380)for(let x=0;x<3000;x+=600){
  terrain.push({id:`ground-${x}-${y}`,url:`./assets/pixi-terrain/ground-${x}-${y}.webp`,layer:'terrain',
    worldPosition:{x,y},size:{x:600,y:380},depthY:-1000});
}
// Preview hero: a single standing frame; the live game still owns animation.
const center=W.project(15,17);
const hero={id:'preview-hero',url:'./assets/asset-59df275c7cd4a8cc.webp',layer:'actor',
   worldPosition:{x:center.x-23,y:center.y-W.heightAt(center.x,center.y)-80},size:{x:46,y:80},depthY:center.y,
   frame:{x:0,y:0,width:Math.floor(1983/8),height:Math.floor(793/2)}};
const bridge=JSON.parse(fs.readFileSync('public/preview/bridge-sprites.json','utf8')).sprites;
const water=JSON.parse(fs.readFileSync('public/preview/water-sprite.json','utf8'));
const scene={sprites:[...terrain,water,...bridge,...arch.sprites,hero],lights};
const err=validateSceneSnapshot(scene);if(err.length)throw new Error(err.join(';'));
fs.mkdirSync('public/preview',{recursive:true});
fs.writeFileSync('public/preview/scene-build26.json',JSON.stringify(scene));
console.log('Preview scene:',scene.sprites.length,'sprites',lights.length,'local light sources');
