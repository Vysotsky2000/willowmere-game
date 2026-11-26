import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source=fs.readFileSync(new URL('../village-2d/fullscreen.js',import.meta.url),'utf8');

function setup({supported=true,fails=false}={}){
  const handlers={},state={},message={textContent:''};
  const button={hidden:true,title:'Full screen',setAttribute:(k,v)=>{state[k]=v;},
    addEventListener:(k,fn)=>{handlers[k]=fn;}};
  const root={requestFullscreen:async()=>{if(fails)throw Error('not allowed');doc.fullscreenElement=root;handlers.fullscreenchange();}};
  const doc={fullscreenEnabled:supported,fullscreenElement:null,documentElement:root,
    exitFullscreen:async()=>{doc.fullscreenElement=null;handlers.fullscreenchange();},
    getElementById:id=>id==='village-fullscreen'?button:message,
    addEventListener:(k,fn)=>{handlers[k]=fn;}};
  vm.runInNewContext(source,{document:doc,setTimeout:()=>0,clearTimeout:()=>{}});
  return {root,doc,button,message,handlers,state};
}

test('unsupported browser keeps the fullscreen control hidden',()=>{
  const f=setup({supported:false});
  assert.equal(f.button.hidden,true);
  assert.equal(f.handlers.click,undefined);
});

test('a user click toggles root fullscreen and browser exit updates the state',async()=>{
  const f=setup();
  assert.equal(f.button.hidden,false);
  assert.equal(f.doc.fullscreenElement,null);
  await f.handlers.click();
  assert.equal(f.doc.fullscreenElement,f.root);
  assert.equal(f.state['aria-pressed'],'true');
  assert.equal(f.button.title,'Exit full screen');
  await f.handlers.click();
  assert.equal(f.doc.fullscreenElement,null);
  await f.handlers.click();
  await f.doc.exitFullscreen();
  assert.equal(f.state['aria-pressed'],'false');
});

test('denial explains the failure without changing play, and other fullscreen stays untouched',async()=>{
  const f=setup({fails:true});
  await f.handlers.click();
  assert.match(f.message.textContent,/keep playing/);
  assert.equal(f.doc.fullscreenElement,null);
  const video={};
  f.doc.fullscreenElement=video;
  f.handlers.fullscreenchange();
  assert.equal(f.button.hidden,true);
  await f.handlers.click();
  assert.equal(f.doc.fullscreenElement,video);
  await f.doc.exitFullscreen();
  assert.equal(f.button.hidden,false);
});
