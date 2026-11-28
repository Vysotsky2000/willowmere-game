import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';

const src=readFileSync(new URL('../willowmere-music.js',import.meta.url),'utf8');
const pref='willowmere-overworld-music-enabled-v1', point='willowmere-overworld-music-position-v1';
function fixture(initial=undefined) {
  const makeTarget = (extra={})=>({listeners:{},addEventListener(name,fn){this.listeners[name]=fn;},
    emit(name,event={}){this.listeners[name]?.(event);},...extra});
  const localStorage=new Map(initial===undefined?[]:[[pref,initial]]);
  const sessionStorage=new Map([[point,'17.5']]);
  const storage=m=>({getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)});
  const button=makeTarget({setAttribute(){}});
  const document=makeTarget({getElementById:id=>id==='music-toggle'?button:null,hidden:false});
  const window=makeTarget();
  let audio;
  class Audio {
    constructor(...args) {
      assert.equal(args.length,0,'a source in the constructor can start a fetch');
      this.listeners={};this.paused=true;this.currentTime=0;this.duration=240;audio=this;
    }
    setAttribute(){}
    addEventListener(key,fn){this.listeners[key]=fn;}
    pause(){this.paused=true;this.listeners.pause?.();}
    async play(){this.paused=false;this.listeners.play?.();}
  }
  vm.runInNewContext(src,{document,window,Audio,Element:class {},MutationObserver:class {},
    localStorage:storage(localStorage),sessionStorage:storage(sessionStorage)});
  return {audio,button,document,window,sessionStorage,localStorage};
}

test('cold village does not request music or erase its saved place',()=>{
  const f=fixture();
  assert.equal(f.audio.preload,'none');assert.equal(f.audio.src,undefined);
  f.window.emit('pageshow');f.window.emit('pagehide');
  assert.equal(f.audio.src,undefined);assert.equal(f.sessionStorage.get(point),'17.5');
});

test('a game gesture loads the original song, then restores and stores its position',()=>{
  const f=fixture();
  f.document.emit('pointerdown');
  assert.equal(f.audio.src,'/assets/willowmere-overworld-theme.mp3');
  f.window.emit('pagehide');assert.equal(f.sessionStorage.get(point),'17.5');
  f.audio.listeners.loadedmetadata();
  assert.equal(f.audio.currentTime,17.5);
  f.audio.currentTime=21;
  f.window.emit('pagehide');assert.equal(f.sessionStorage.get(point),'21');
});

test('muted settings defer the song until the player explicitly turns it on',()=>{
  const f=fixture('0');
  f.document.emit('pointerdown');assert.equal(f.audio.src,undefined);
  f.button.emit('click');assert.equal(f.localStorage.get(pref),'1');
  assert.equal(f.audio.src,'/assets/willowmere-overworld-theme.mp3');
});
