import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';

const source=fs.readFileSync(new URL('../dist/preview/gpu-bootstrap.js',import.meta.url),'utf8');
// Runtime import is substituted ONLY in the test sandbox; the published file
// still uses the genuine version-pinned PixiJS module import-map.
const simulated=source.replace("import('../build/typed/renderer/pixi-preview.js')","mockImport()").replace(/loadGPU\(\);\s*$/,'globalThis.__launch = loadGPU();');
function harness({webgl=true,hasCanvas=true,importer=async()=>({start:async()=>{}})}={}){
  const status={textContent:''}, trace=[], timers=new Map();let currentTimer=0,dest=null;
  const listeners=new Map();
  const stage={addEventListener(name,fn){listeners.set(name,fn);},querySelector(selector){return hasCanvas&&selector==='canvas'?{}:null;}};
  const windowListeners=new Map();
  const win={addEventListener(name,fn){windowListeners.set(name,fn);}};
  const location={href:'https://willowmere.test/pixi-preview.html',replace:(url)=>{dest=url;trace.push(['redirect',url])}};
  const context={document:{getElementById:(id)=>id==='stage'?stage:status,createElement:()=>({getContext:()=>webgl?{getExtension:()=>({loseContext(){}})}:null})},
    window:win,location,URL,console:{warn(){},log(){}},Promise,AbortController,
    setTimeout(fn,ms){const id=++currentTimer;timers.set(id,{fn,ms});return id},
    clearTimeout(id){timers.delete(id)},mockImport:importer};
  vm.runInNewContext(simulated,context);
  return {context,status,trace,timers,complete:()=>context.__launch,redirect:()=>dest,
    loseContext(){const fn=listeners.get('webglcontextlost');assert.ok(fn,'GPU context-loss listener missing');let prevented=false;fn({preventDefault(){prevented=true;}});return prevented;},
    triggerTimeout(ms){const timer=[...timers].find(([,v])=>v.ms===ms);assert.ok(timer,`missing ${ms}ms timer`);timers.delete(timer[0]);timer[1].fn();}};
}
test('no WebGL routes to the Canvas game before importing the GPU module',async()=>{
 let imported=false;
 const h=harness({webgl:false,importer:()=>{imported=true;throw Error('unexpected import')}});
 await h.complete();
 assert.equal(imported,false);
 assert.equal(h.redirect(),'https://willowmere.test/canvas-proof.html?fallback=no-webgl');
 assert.equal(h.context.window.__mqRenderer.mode,'fallback');
});
test('module import failures route to Canvas without blank screen',async()=>{
 const h=harness({importer:async()=>{throw Error('network blocked')}});
 await h.complete();
 assert.match(h.redirect(),/canvas-proof\.html\?fallback=gpu-load-failed/);
 assert.equal(h.timers.size,0);
});
test('scene progress is visible and successful startup remains on GPU page',async()=>{
 let signal;
 const h=harness({importer:async()=>({start:async(opts)=>{signal=opts.signal;opts.onProgress('Decoding village artwork 10/40…')}})});
 await h.complete();
 assert.equal(h.redirect(),null);
 assert.equal(signal.aborted,false);
 assert.equal(h.context.window.__mqRenderer.mode,'gpu');
 assert.match(h.status.textContent,/tap roads to walk/i);
 assert.equal(h.timers.size,0);
});
test('stalled scene decoding aborts all pending work and redirects to Canvas',async()=>{
 let sceneSignal;
 const h=harness({importer:async()=>({start:async(opts)=>{sceneSignal=opts.signal;opts.onProgress('Decoding village artwork 3/40…');return new Promise(()=>{})}})});
 // Import completes asynchronously, then the 30s scene-load timer is scheduled.
 for(let n=0;n<20&&!sceneSignal;n++)await Promise.resolve();
 assert.ok(sceneSignal);
 assert.match(h.status.textContent,/3\/40/);
 h.triggerTimeout(30000);
 await h.complete();
 assert.equal(sceneSignal.aborted,true);
 assert.match(h.redirect(),/fallback=gpu-load-failed/);
 assert.equal(h.timers.size,0);
});
test('stalled Pixi download redirects before attempting to start an untrusted module',async()=>{
 const h=harness({importer:async()=>new Promise(()=>{})});
 h.triggerTimeout(10000);
 await h.complete();
 assert.match(h.redirect(),/fallback=gpu-load-failed/);
 assert.equal(h.timers.size,0);
});

test('Android GPU context loss after startup safely opens Canvas and aborts once',async()=>{
 let sceneSignal;
 const h=harness({importer:async()=>({start:async(opts)=>{sceneSignal=opts.signal;}})});
 await h.complete();
 assert.equal(h.redirect(),null);
 assert.equal(h.context.window.__mqRenderer.mode,'gpu');
 assert.equal(h.loseContext(),true);
 assert.equal(sceneSignal.aborted,true);
 assert.match(h.redirect(),/fallback=webgl-context-lost/);
 assert.equal(h.context.window.__mqRenderer.mode,'fallback');
 const redirects=h.trace.filter(x=>x[0]==='redirect').length;
 h.loseContext();
 assert.equal(h.trace.filter(x=>x[0]==='redirect').length,redirects,'duplicate redirect on repeated loss');
});
test('missing visible Pixi canvas is treated as failed startup, not GPU success',async()=>{
 const h=harness({hasCanvas:false});
 await h.complete();
 assert.match(h.redirect(),/fallback=gpu-load-failed/);
 assert.equal(h.context.window.__mqRenderer.mode,'fallback');
});
test('WebGL loss while Pixi CDN is pending does not start the late module',async()=>{
 let resolveImport,starts=0;
 const h=harness({importer:()=>new Promise(resolve=>{resolveImport=resolve;})});
 assert.equal(h.loseContext(),true);
 resolveImport({start:async()=>{starts++;}});
 await h.complete();
 assert.equal(starts,0);
 assert.match(h.redirect(),/fallback=webgl-context-lost/);
 assert.equal(h.trace.filter(x=>x[0]==='redirect').length,1);
});
