import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';

const source=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8');
const flush=()=>new Promise(resolve=>setImmediate(resolve));
function deferred(){let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return {promise,resolve,reject};}
function loaderFixture({opus=false}={}){
  const requests=[],blobs=[],window=opus?{document:{createElement:()=>({canPlayType:()=> 'probably'})}}:{};
  vm.runInNewContext(source('recorded-music.js'),{window,AbortController,Blob,Uint8Array,atob,
    URL:{createObjectURL(blob){blobs.push(blob);return 'blob:track-'+blobs.length;}},
    fetch(path,options){const task=deferred();requests.push({path,options,...task});return task.promise;}});
  const respondParts=(start,count,encoded)=>{
    const size=Math.ceil(encoded.length/count/4)*4;
    for(let i=count-1;i>=0;i--)requests[start+i].resolve({ok:true,text:async()=>encoded.slice(i*size,(i+1)*size)});
  };
  const respond=(start,count,data='ID3 original bytes')=>respondParts(start,count,Buffer.from(data).toString('base64'));
  return {api:window.WillowmereRecordedMusic,requests,blobs,respond,respondParts};
}

test('recorded sources load on demand, retain original compressed bytes and reuse a Blob URL',async()=>{
  const f=loaderFixture();assert.equal(f.requests.length,0);
  const first=f.api.load('birds'),second=f.api.load('birds');
  assert.equal(f.requests.length,4);assert.equal(f.requests[0].path,'/assets/music/birds/part-01.b64');
  assert.equal(f.requests[3].path,'/assets/music/birds/part-04.b64');
  assert.ok(Object.isFrozen(f.api.tracks)&&Object.isFrozen(f.api.tracks.birds));
  f.respond(0,4);assert.equal(await first,await second);
  assert.equal(await f.api.load('birds'),'blob:track-1');assert.equal(f.requests.length,4);
  assert.equal(await f.blobs[0].text(),'ID3 original bytes');assert.equal(f.blobs[0].type,'audio/mpeg');
});

test('one consumer cancelling keeps other requests alive; the final cancellation permits a clean retry',async()=>{
  const f=loaderFixture(),a=new AbortController(),b=new AbortController();
  const first=f.api.load('puzzle1',{signal:a.signal}),second=f.api.load('puzzle1',{signal:b.signal});
  const rejected=assert.rejects(first,{name:'AbortError'});a.abort();await rejected;
  assert.equal(f.requests[0].options.signal.aborted,false);
  f.respond(0,3);assert.equal(await second,'blob:track-1');
  const c=new AbortController(),cancelled=f.api.load('strange1',{signal:c.signal});
  const cancelledResult=assert.rejects(cancelled,{name:'AbortError'});c.abort();await cancelledResult;
  assert.equal(f.requests[3].options.signal.aborted,true);
  const retry=f.api.load('strange1');assert.equal(f.requests.length,9);
  f.respond(3,3,'obsolete response');f.respond(6,3,'current response');
  assert.equal(await retry,'blob:track-2');assert.equal(f.blobs.length,2,'aborted data is not cached');
  assert.equal(await f.blobs[1].text(),'current response');
});

test('network and decode errors are retryable and never poison the cache',async()=>{
  const f=loaderFixture();
  const missing=f.api.load('alchemist1');f.requests[0].resolve({ok:false});await assert.rejects(missing);
  assert.ok(f.requests.slice(0,6).every(request=>request.options.signal.aborted),'one bad part cancels its siblings');
  const invalid=f.api.load('alchemist1');f.respondParts(6,6,'%broken%');await assert.rejects(invalid);
  const good=f.api.load('alchemist1');f.respond(12,6);assert.equal(await good,'blob:track-1');
  assert.equal(f.requests.length,18);assert.equal(f.blobs.length,1);
});

test('compact audio is selected only when supported and does not request the original',async()=>{
  const f=loaderFixture({opus:true});
  assert.equal(f.requests.length,0);
  const loaded=f.api.load('birds');
  assert.equal(f.requests.length,2);
  assert.ok(f.requests.every(r=>r.path.includes('/birds-loop/')));
  f.respond(0,2,'OggS compact bytes');
  assert.equal(await loaded,'blob:track-1');
  assert.equal(f.blobs[0].type,'audio/ogg');
  assert.equal(f.requests.length,2);
});

test('missing or malformed compact audio falls back to original MP3',async()=>{
  for(const missing of [true,false]){
    const f=loaderFixture({opus:true});
    const loaded=f.api.load('birds');
    if(missing)f.requests[0].resolve({ok:false});
    else f.respond(0,2,'not an Ogg file');
    await flush();
    assert.equal(f.requests.length,6);
    assert.ok(f.requests.slice(2).every(r=>r.path.includes('/birds/')));
    f.respond(2,4);
    assert.equal(await loaded,'blob:track-1');
    assert.equal(f.blobs[0].type,'audio/mpeg');
  }
});

test('all compact renditions match their manifest and preserve the original source mapping',()=>{
  const orig=JSON.parse(source('assets/music/sources.json'));
  const manifest=JSON.parse(source('assets/music/loops.json'));
  assert.equal(manifest.tracks.length,orig.length);
  for(const t of manifest.tracks){
    const original=orig.find(s=>s.chunks[0].startsWith(t.id+'/'));
    assert.equal(t.sourceSha256,original.sha256);
    const bytes=Buffer.from(t.parts.map(p=>source('assets/music/'+p).trim()).join(''),'base64');
    assert.equal(bytes.length,t.bytes);
    assert.ok(bytes.length<original.bytes);
    assert.equal(bytes.subarray(0,4).toString(),'OggS');
    assert.equal(createHash('sha256').update(bytes).digest('hex'),t.sha256);
  }
});

function battleFixture({path='/alchemist-workshop/',muted=false,bridge=true,blocked=false,recordings=true}={}){
  const docEvents={},navEvents={},requests=[],audios=[],nodes=[],buttons=[],timers=[],villageStates=[];
  const store=new Map(muted?[['willowmere-overworld-music-enabled-v1','0']]:[]);
  let oscillatorCount=0,interval=null;
  const param=()=>({value:0,targets:[],setTargetAtTime(value){this.value=value;this.targets.push(value);},
    setValueAtTime(value){this.value=value;},exponentialRampToValueAtTime(value){this.value=value;}});
  const node=()=>{const n={connections:[],connect(to){this.connections.push(to);},disconnect(){this.disconnected=true;},
    threshold:param(),knee:param(),ratio:param(),attack:param(),release:param(),gain:param(),delayTime:param(),
    frequency:param(),Q:param(),detune:param()};nodes.push(n);return n;};
  class Engine{
    constructor(){this.destination={};this.currentTime=1;this.state='suspended';this.sampleRate=1000;
      if(!bridge)this.createMediaElementSource=undefined;}
    createGain(){return node();}createBiquadFilter(){return node();}createDelay(){return node();}
    createDynamicsCompressor(){return node();}createMediaElementSource(audio){const n=node();audio.sourceNode=n;return n;}
    createOscillator(){oscillatorCount++;return {...node(),start(){},stop(){}};}
    createBuffer(_channels,n){return {getChannelData:()=>new Float32Array(n)};}
    createBufferSource(){return {...node(),start(){}};}
    async resume(){this.state='running';}
  }
  class Audio{
    constructor(){this.listeners={};this.paused=true;this.currentTime=0;this.duration=90;this.plays=0;this.blocked=blocked;audios.push(this);}
    setAttribute(){}addEventListener(name,fn){this.listeners[name]=fn;}
    async play(){this.plays++;if(this.blocked)throw new Error('Tap required');if(this.wait)await this.wait.promise;this.paused=false;}
    pause(){this.paused=true;this.pauses=(this.pauses||0)+1;}
    removeAttribute(){}load(){}
  }
  const document={hidden:false,readyState:'complete',body:{append:button=>buttons.push(button)},
    createElement:()=>({style:{},attributes:{},setAttribute(name,value){this.attributes[name]=value;}}),addEventListener:(name,fn)=>docEvents[name]=fn};
  const window={Audio,AudioContext:Engine,location:{pathname:path},addEventListener:(name,fn)=>navEvents[name]=fn,
    WillowmereMusic:{refreshButton(){if(window.WillowmereBattleMusic)villageStates.push({...window.WillowmereBattleMusic.status()});}},
    WillowmereRecordedMusic:{load(track,{signal}){const task=deferred();requests.push({track,signal,...task});return task.promise;}}};
  if(!recordings)delete window.WillowmereRecordedMusic;
  vm.runInNewContext(source('battle-music.js'),{window,document,AbortController,
    localStorage:{getItem:key=>store.get(key)??null,setItem:(key,value)=>store.set(key,value)},
    setTimeout:callback=>(timers.push(callback),timers.length),setInterval:callback=>(interval=callback,1),clearInterval:()=>{interval=null;}});
  return {api:window.WillowmereBattleMusic,document,docEvents,navEvents,requests,audios,nodes,buttons,store,villageStates,
    gesture(){docEvents.pointerdown({target:{}});},drainFades(){while(timers.length)timers.shift()();},
    resolve(index){requests[index].resolve('blob:'+requests[index].track);},oscillators:()=>oscillatorCount,clock:()=>interval};
}

test('workshop music waits for a gesture and plays the uploaded track through the effects and duck bus',async()=>{
  const f=battleFixture();assert.equal(f.requests.length,0);assert.equal(f.api.status().track,'alchemist1');
  await f.api.resume();assert.equal(f.requests.length,0,'programmatic resume is not permission to fetch');
  f.gesture();f.gesture();await flush();assert.equal(f.requests.length,1);assert.equal(f.api.status().loading,true);
  let effectBus;f.api.effect((_context,bus)=>{effectBus=bus;});assert.ok(effectBus);
  f.resolve(0);await flush();assert.equal(f.audios.length,1);assert.equal(f.audios[0].paused,false);
  assert.equal(f.audios[0].sourceNode.connections[0].connections[0],effectBus);
  assert.equal(f.api.status().unlocked,true);assert.equal(f.oscillators(),0);assert.equal(f.clock(),null);
  f.api.scene('alchemist-workshop');await flush();f.resolve(1);await flush();
  let embeddedBus;f.api.effect((_context,bus)=>{embeddedBus=bus;});
  f.api.duck(.5);assert.equal(embeddedBus.gain.value,.21,'effects and recording share the existing duck');
  f.api.setEnabled(false);assert.equal(f.audios.at(-1).paused,true);
});

test('a changed cue, stop or mute cannot be undone by a late source response',async()=>{
  const f=battleFixture();f.gesture();await flush();
  f.api.scene('puzzle');await flush();assert.equal(f.requests[0].signal.aborted,true);
  f.resolve(0);await flush();assert.equal(f.audios.length,0);
  f.resolve(1);await flush();assert.equal(f.audios[0].src,'blob:puzzle1');
  f.api.scene('mystery');await flush();f.drainFades();assert.equal(f.audios[0].paused,true);
  f.api.setEnabled(false);assert.equal(f.requests[2].signal.aborted,true);
  f.resolve(2);await flush();assert.equal(f.audios.length,1);assert.equal(f.api.status().unlocked,false);
  f.api.setEnabled(true);await flush();f.api.stop();f.resolve(3);await flush();
  assert.equal(f.audios.length,1);assert.equal(f.api.status().battle,'');
});

test('a slow embedded load updates the village music control when playback becomes ready',async()=>{
  const f=battleFixture({path:'/village-2d/'});f.api.scene('puzzle');f.gesture();await flush();
  assert.equal(f.villageStates.at(-1).loading,true);assert.equal(f.buttons.length,0);
  f.resolve(0);await flush();
  assert.equal(f.villageStates.at(-1).loading,false);assert.equal(f.villageStates.at(-1).unlocked,true);
  f.api.setEnabled(false);assert.equal(f.villageStates.at(-1).enabled,false);
});

test('hidden tabs and pagehide cancel loading and safely resume the selected cue',async()=>{
  for(const hide of ['visibility','pagehide']){
    const f=battleFixture();f.gesture();await flush();
    if(hide==='visibility'){f.document.hidden=true;f.docEvents.visibilitychange();}else f.navEvents.pagehide();
    assert.equal(f.requests[0].signal.aborted,true);f.resolve(0);await flush();assert.equal(f.audios.length,0);
    if(hide==='visibility'){f.document.hidden=false;f.docEvents.visibilitychange();}else f.navEvents.pageshow();
    await flush();f.resolve(1);await flush();assert.equal(f.audios[0].paused,false);
    f.audios[0].currentTime=12;f.document.hidden=true;f.docEvents.visibilitychange();
    assert.equal(f.audios[0].paused,true);
    f.document.hidden=false;f.docEvents.visibilitychange();await flush();f.resolve(2);await flush();
    f.audios[1].listeners.loadedmetadata();assert.equal(f.audios[1].currentTime,12);
  }
});

test('browser-blocked recording playback retries on a later gesture without a new download',async()=>{
  const f=battleFixture({blocked:true});f.gesture();await flush();f.resolve(0);await flush();
  assert.equal(f.api.status().unlocked,false);assert.equal(f.audios[0].paused,true);
  f.audios[0].blocked=false;f.gesture();await flush();
  assert.equal(f.audios[0].paused,false);assert.equal(f.api.status().unlocked,true);assert.equal(f.requests.length,1);
});

test('muting also stops a play promise that resolves after cancellation',async()=>{
  const f=battleFixture();f.gesture();await flush();f.resolve(0);await flush();
  const audio=f.audios[0];audio.pause();audio.wait=deferred();const pending=f.api.resume();
  f.api.setEnabled(false);assert.equal(audio.paused,true);
  audio.wait.resolve();await pending;assert.equal(audio.paused,true);assert.equal(f.api.status().unlocked,false);
});

test('saved mute delays uploads and recordings support browsers without a media bridge',async()=>{
  const f=battleFixture({muted:true,bridge:false});f.gesture();await flush();assert.equal(f.requests.length,0);
  f.buttons[0].onclick();await flush();f.resolve(0);await flush();
  assert.equal(f.audios[0].volume,.68);assert.equal(f.api.status().unlocked,true);
  f.api.scene('puzzle');await flush();f.resolve(1);await flush();
  assert.equal(f.audios[1].volume,.4);f.api.duck(.5);assert.equal(f.audios[1].volume,.2);
  f.api.start('rat');await flush();f.drainFades();assert.equal(f.audios[1].paused,true);
  assert.equal(f.requests[2].track,'three-cries-above-strings');
  f.resolve(2);await flush();assert.equal(f.audios[2].volume,.52);
  f.api.start('slime');await flush();f.drainFades();assert.equal(f.audios[2].paused,true);
  assert.ok(f.oscillators()>0);assert.ok(f.clock(),'unaffected enemies retain their procedural scores');
});

test('rat and crow music controls name the uploaded recordings without changing playback',async()=>{
  for(const [enemy,track,title,fallback] of [
    ['rat','three-cries-above-strings','Three Cries Above','Teeth in the Bracken'],
    ['crow','birds','Birds','Three Cries Above']
  ]){
    const f=battleFixture({path:'/combat/'});f.api.start(enemy);
    const button=f.buttons[0];
    assert.equal(button.title,title);
    assert.equal(button.attributes['aria-label'],'Play '+title+' music');
    assert.equal(f.requests.length,0);
    f.gesture();await flush();
    assert.equal(f.requests[0].track,track);
    f.resolve(0);await flush();
    assert.equal(f.audios[0].src,'blob:'+track);
    assert.equal(button.attributes['aria-label'],'Turn off '+title+' music');
    f.api.setEnabled(false);
    assert.equal(button.attributes['aria-label'],'Play '+title+' music');
    assert.equal(f.audios[0].paused,true);
    const legacy=battleFixture({path:'/combat/',recordings:false});legacy.api.start(enemy);
    assert.equal(legacy.buttons[0].title,fallback);
  }
});
