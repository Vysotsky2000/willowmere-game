import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const file=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const source=file('battle-music.js');
const zones=['mara-counter','forest','fishing','diving','swimming','river-wraith'];
const rooms=['healer','tavern','shop','forest-cottage','house-books','west-cottage','alchemist-workshop','garden-roots','sluice-warden'];
const foes=Array.from(file('combat/index.html').split('M.FOES={')[1].split('\n};')[0]
  .matchAll(/^\s*['"]?([a-z-]+)['"]?:\s*\{name:/gm),m=>m[1]);

function mock(path='/combat/',store={}){
  const docEvents={},navEvents={},buttons=[];
  const param=()=>({value:0,setTargetAtTime(){},setValueAtTime(){},exponentialRampToValueAtTime(){}});
  const node=()=>({connect(){},disconnect(){},threshold:param(),knee:param(),ratio:param(),attack:param(),
    release:param(),gain:param(),delayTime:param(),frequency:param(),Q:param(),detune:param()});
  let audio,interval=null,notes=[];
  const filters=[];
  class Audio {
    constructor(){audio=this;this.state='suspended';this.currentTime=1;this.destination={};this.sampleRate=1024;}
    createGain(){return node();} createDelay(){return node();}
    createBiquadFilter(){
      const filter=node();
      filter.frequency.setTargetAtTime=value=>{filter.frequency.value=value;};
      filters.push(filter);return filter;
    }
    createDynamicsCompressor(){return node();}
    createOscillator(){
      const osc=node();let pitch;osc.frequency.setValueAtTime=x=>{pitch=x;};
      osc.start=t=>notes.push([t,osc.type,pitch]);osc.stop=()=>{};return osc;
    }
    createBuffer(_num,n){return {getChannelData:()=>new Float32Array(n)};}
    createBufferSource(){return {...node(),start(){}};}
    resume(){this.state='running';return Promise.resolve();}
  }
  const document={readyState:'complete',hidden:false,body:{append:x=>buttons.push(x)},
    createElement:()=>({style:{},setAttribute(){}}),addEventListener:(id,fn)=>docEvents[id]=fn};
  const window={AudioContext:Audio,location:{pathname:path},addEventListener:(id,fn)=>navEvents[id]=fn};
  vm.runInNewContext(source,{window,document,setTimeout:f=>f(),setInterval:f=>(interval=f,1),
    clearInterval:()=>{interval=null;},localStorage:{getItem:k=>store[k]||null,setItem:(k,v)=>{store[k]=v;}}});
  return {document,api:window.WillowmereBattleMusic,docEvents,navEvents,buttons,filters,
    clock:()=>interval, async sample(){
      notes=[];await window.WillowmereBattleMusic.resume();
      if(interval){const t0=audio.currentTime;
        for(let t=0;t<28;t+=.1){audio.currentTime=t0+t;interval();}
        return JSON.stringify(notes.map(([t,...rest])=>[Math.round((t-t0)*1000),...rest]));
      }return '[]';
    }};
}

test('every actual combat enemy and alternate duel has a distinct scheduled score',async()=>{
  assert.equal(foes.length,25);
  const f=mock(),scores=new Set();
  for(const id of [...foes,'sluice-warden','moth-scratch','river-wraith']){
    f.api.start(id);
    assert.notEqual(f.api.status().battle,'ordinary',id);
    const signature=await f.sample();
    assert.notEqual(signature,'[]',id);
    assert.equal(scores.has(signature),false,id);
    scores.add(signature);f.api.stop();
    assert.equal(f.clock(),null);
  }
});
test('the Memory Thief muffles the score, leaves both losses silent, and restores combat music',async()=>{
  const f=mock();
  f.api.start('memory-thief');
  await f.api.resume();
  const filter=f.filters[0];
  assert.equal(filter.frequency.value,18000);
  f.api.memoryBeat('still');
  assert.equal(filter.frequency.value,360);
  f.api.memoryBeat('reach');
  assert.equal(filter.frequency.value,260);
  f.api.memoryBeat('loss');
  assert.equal(await f.sample(),'[]');
  f.document.hidden=true;f.docEvents.visibilitychange();
  f.document.hidden=false;f.docEvents.visibilitychange();
  assert.equal(await f.sample(),'[]','returning to the loss message must remain silent');
  f.api.memoryBeat('fight');
  assert.notEqual(await f.sample(),'[]');
  f.api.setEnabled(false);
  f.api.memoryBeat('portrait');
  assert.equal(await f.sample(),'[]');
});
test('each live interior loads its score and every activity has a different cue',async()=>{
  const scores=new Set();
  for(const room of rooms){
    assert.match(file(room+'/index.html'),/battle-music\.js\?v=(?:score3|mara1|uploaded1)/,room);
    const f=mock('/'+room+'/');
    assert.ok(f.api.status().battle,room);
    assert.equal(f.api.status().contextState,'none','no automatic audio');
    scores.add(await f.sample());
  }
  const f=mock('/village-2d/');
  for(const zone of [...zones,'healer','moth-talk']){
    f.api.scene(zone);
    scores.add(await f.sample());
    f.api.scene('');
    assert.equal(f.clock(),null);
  }
  assert.equal(scores.size,rooms.length+zones.length+2);
  assert.equal(f.buttons.length,0,'the village owns the only music button');
});
test('music switches cleanly, respects saved mute and pauses in the background',async()=>{
  const f=mock('/tavern/',{'willowmere-overworld-music-enabled-v1':'0'});
  assert.equal(await f.sample(),'[]');
  f.buttons[0].onclick();
  assert.notEqual(await f.sample(),'[]');
  f.document.hidden=true;f.docEvents.visibilitychange();
  assert.equal(f.clock(),null);
  assert.equal(await f.sample(),'[]');
  f.document.hidden=false;f.docEvents.visibilitychange();
  assert.ok(f.clock());
  f.navEvents.pagehide();
  assert.equal(f.clock(),null);
  f.navEvents.pageshow();assert.ok(f.clock());
  f.api.stop();assert.equal(f.clock(),null);
});
