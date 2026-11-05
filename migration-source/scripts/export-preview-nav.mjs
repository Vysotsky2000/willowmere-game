/** Deterministic read-only snapshot of Build26's actual foot collision + safe roads. */
import vm from 'node:vm';import fs from 'node:fs';
const M={WorldArt:{},s:{worldVersion:0,steps:0},save(){},toast(){}};
class FakeImage{naturalWidth=0;width=0;height=0;set src(v){this._src=v;}}
const sandbox={window:{MQ:M,matchMedia(){return {matches:true}}},navigator:{userAgent:'Android'},Image:FakeImage,Promise,Math};
vm.createContext(sandbox);
for(const f of ['07-world-assets.js','08-terrain-weather.js'])vm.runInContext(fs.readFileSync('src/legacy/'+f,'utf8'),sandbox,{timeout:15000,filename:f});
const W=M.WorldArt,step=.25,width=121,height=121,canStand=new Uint8Array(width*height),safeRoad=new Uint8Array(width*height);
let passable=0,safe=0;
for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const p=W.project(x*step,y*step),idx=y*width+x;
  if(W.canStand(p.x,p.y)){canStand[idx]=1;passable++;
    if(W.isVillagePath(p.x,p.y)){safeRoad[idx]=1;safe++;}
  }
}
const out={version:26,step,width,height,
  walkable:Buffer.from(canStand).toString('base64'),safeRoad:Buffer.from(safeRoad).toString('base64')};
fs.writeFileSync('public/preview/navigation-build26.json',JSON.stringify(out));
console.log('Exported original Build 26 canStand: ',passable,'/',canStand.length,'safe',safe);
