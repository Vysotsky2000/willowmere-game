import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';

const src=readFileSync(new URL('../willowmere-music.js',import.meta.url),'utf8');
const pref='willowmere-overworld-music-enabled-v1', point='willowmere-overworld-music-position-v1';
const flush=()=>new Promise(resolve=>setImmediate(resolve));
function deferred(){let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return {promise,resolve,reject};}
function fixture(initial=undefined) {
  const makeTarget=(extra={})=>({listeners:{},addEventListener(name,fn){this.listeners[name]=fn;},
    emit(name,event={}){this.listeners[name]?.(event);},...extra});
  const localStorage=new Map(initial===undefined?[]:[[pref,initial]]);
  const sessionStorage=new Map([[point,'17.5']]);
  const storage=m=>({getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)});
  const button=makeTarget({setAttribute(){}});
  const document=makeTarget({getElementById:id=>id==='music-toggle'?button:null,hidden:false});
  const requests=[];
  const window=makeTarget({WillowmereRecordedMusic:{load(id,{signal}){
    const next=deferred();requests.push({id,signal,...next});return next.promise;
  }}});
  let audio;
  class Audio {
    constructor(...args) {
      assert.equal(args.length,0,'a source in the constructor can start a fetch');
      this.listeners={};this.paused=true;this.currentTime=0;this.duration=144;this.plays=0;audio=this;
    }
    setAttribute(){}
    addEventListener(key,fn){this.listeners[key]=fn;}
    pause(){this.paused=true;this.listeners.pause?.();}
    async play(){this.plays++;if(this.blocked)throw new Error('Tap required');this.paused=false;this.listeners.play?.();}
  }
  vm.runInNewContext(src,{document,window,Audio,AbortController,Element:class {},MutationObserver:class {},
    localStorage:storage(localStorage),sessionStorage:storage(sessionStorage)});
  return {audio,button,document,window,requests,sessionStorage,localStorage};
}

test('cold village does not request music or erase its saved place',()=>{
  const f=fixture();
  assert.equal(f.audio.preload,'none');assert.equal(f.audio.src,undefined);
  f.window.emit('pageshow');f.window.emit('pagehide');
  assert.equal(f.requests.length,0);assert.equal(f.sessionStorage.get(point),'17.5');
});

test('a game gesture lazily loads the uploaded village song and preserves its bookmark',async()=>{
  const f=fixture();
  f.document.emit('pointerdown');f.document.emit('keydown');
  assert.equal(f.requests.length,1);assert.equal(f.requests[0].id,'village1');
  assert.equal(f.audio.src,undefined);
  f.requests[0].resolve('blob:village1');await flush();
  assert.equal(f.audio.src,'blob:village1');assert.equal(f.audio.plays,1);
  f.audio.listeners.loadedmetadata();assert.equal(f.audio.currentTime,17.5);
  f.audio.currentTime=21;
  f.window.emit('pagehide');assert.equal(f.sessionStorage.get(point),'21');assert.equal(f.audio.paused,true);
  f.window.emit('pageshow');await flush();assert.equal(f.audio.paused,false);
  assert.equal(f.requests.length,1,'an assigned source is reused after navigation restore');
});

test('muted settings defer the song until the player explicitly turns it on',async()=>{
  const f=fixture('0');
  f.document.emit('pointerdown');assert.equal(f.requests.length,0);
  f.button.emit('click');assert.equal(f.localStorage.get(pref),'1');assert.equal(f.requests.length,1);
  f.requests[0].resolve('blob:village1');await flush();assert.equal(f.audio.paused,false);
});

test('the music button can mute an in-flight load and late data cannot restart it',async()=>{
  const f=fixture();f.document.emit('pointerdown');f.button.emit('click');
  assert.equal(f.localStorage.get(pref),'0');assert.equal(f.requests[0].signal.aborted,true);
  f.requests[0].resolve('blob:late');await flush();
  assert.equal(f.audio.src,undefined);assert.equal(f.audio.plays,0);
  f.button.emit('click');assert.equal(f.requests.length,2);
  f.requests[1].resolve('blob:village1');await flush();assert.equal(f.audio.paused,false);
});

test('a scene, hidden tab or pagehide cancels pending village playback',async()=>{
  for(const suspend of [f=>f.window.WillowmereMusic.scene('puzzle'),
    f=>{f.document.hidden=true;f.document.emit('visibilitychange');},f=>f.window.emit('pagehide')]){
    const f=fixture();f.document.emit('pointerdown');suspend(f);
    assert.equal(f.requests[0].signal.aborted,true);
    f.requests[0].resolve('blob:late');await flush();
    assert.equal(f.audio.plays,0);assert.equal(f.audio.src,undefined);
    assert.equal(f.sessionStorage.get(point),'17.5');
  }
});

test('unavailable uploads fall back to the original theme without ignoring mute',async()=>{
  const f=fixture();f.document.emit('pointerdown');
  f.requests[0].reject(new Error('Network unavailable'));await flush();
  assert.equal(f.audio.src,'/assets/willowmere-overworld-theme.mp3');assert.equal(f.audio.paused,false);
  f.button.emit('click');assert.equal(f.audio.paused,true);
});

test('a browser-blocked play retries on the next gesture without downloading twice',async()=>{
  const f=fixture();f.audio.blocked=true;f.document.emit('pointerdown');
  f.requests[0].resolve('blob:village1');await flush();assert.equal(f.audio.paused,true);
  f.audio.blocked=false;f.document.emit('pointerdown');await flush();
  assert.equal(f.audio.paused,false);assert.equal(f.requests.length,1);
});
