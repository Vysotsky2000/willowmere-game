import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';

const require=createRequire(import.meta.url);
const {createCanvas}=require('@napi-rs/canvas');
const file=(name)=>readFileSync(new URL('../'+name,import.meta.url),'utf8');

test('Night Witness can be escaped through Swim without completing six numbers',()=>{
  const children=[];const notifications=[];
  function element(){return {style:{},hidden:false,append(x){children.push(x);},remove(){},setAttribute(){},textContent:'',onclick:null};}
  const s={document:{createElement:element,body:{append(){}}},window:{},Math};
  vm.runInNewContext(file('road-follower.js'),s);
  const w=s.window.WillowmereRoadFollower.create({hero:{x:150,y:150},quiet:()=>false,notify:m=>notifications.push(m),attack(){}});
  w.tick(99,500,false);
  assert.equal(w.isActive(),true,'the Night Witness should first display its numbers');
  assert.equal(w.escapeRiver(),true);
  assert.equal(w.isActive(),false,'successful Swim dissolves the encounter');
  assert.ok(notifications.some(x=>x.includes('current')));
  w.tick(1,300,false);
  assert.equal(w.isActive(),false,'the witness cannot instantly respawn after swimming');
});

test('village Swim challenge permits fleeing numbers and pauses them during the surface challenge',()=>{
  const html=file('village-2d/index.html');
  const start=html.slice(html.indexOf('function startRiverSwim()'),html.indexOf('function finishSkillCheck('));
  assert.ok(start.includes('roadFollower.escapeRiver()'));
  assert.ok(start.includes('!riverSwim.begin(place.index)'));
  assert.equal(start.includes('roadFollower.isActive()'),false);
  assert.ok(html.includes('roadFollower.tick(dt,moved,!!searchCheck||!!healerLockCheck||swimChecking||'));
});

test('scarecrow haunting animates a masked sample of the painted map without save writes',()=>{
  const scope={window:{},document:{createElement:()=>createCanvas(1,1)}};
  vm.runInNewContext(file('horror/scarecrow-haunting.js'),scope);
  const map=createCanvas(1536,1024);const g=map.getContext('2d');
  g.fillStyle='#263f20';g.fillRect(0,0,map.width,map.height);
  g.fillStyle='#796740';g.fillRect(1209,483,20,64);
  const noises=[];
  const event=scope.window.WillowmereScarecrowHaunting.create({audio:{sound:(kind)=>noises.push(kind)}});
  event.prepare(map);
  assert.equal(event.eligible({hero:{x:1200,y:520}}),true);
  assert.equal(event.eligible({hero:{x:0,y:0}}),false);
  assert.equal(event.start({preview:true}),true);
  for(let i=0;i<150;i++)event.tick(.04);
  assert.ok(event.status().position.x>10,'painted scarecrow actually moves');
  assert.ok(noises.includes('cloth'));
  event.draw(g);
  event.cancel();
  assert.equal(event.status(),null);
});

test('battle music starts on a gesture, schedules voices and stops when combat ends',async()=>{
  const events=new Map();const elements=[];let scheduled=null,oscillators=0,stops=0;const notes=[];
  const param=()=>({value:0,setTargetAtTime(){},setValueAtTime(){},exponentialRampToValueAtTime(){}});
  const node=()=>({connect(){},threshold:param(),knee:param(),ratio:param(),attack:param(),release:param(),gain:param(),delayTime:param(),frequency:param(),Q:param(),detune:param()});
  class AudioContext{
    constructor(){this.destination={};this.currentTime=1;this.state='suspended';this.sampleRate=1000;}
    createGain(){return node();}createBiquadFilter(){return node();}createDelay(){return node();}
    createDynamicsCompressor(){return node();}
    createOscillator(){oscillators++;return {...node(),start(){notes.push(this.type);},stop(){stops++;}};}
    createBuffer(_channels,n){return {getChannelData:()=>new Float32Array(n)};}
    createBufferSource(){return {...node(),start(){}};}
    resume(){this.state='running';return Promise.resolve();}
    suspend(){this.state='suspended';return Promise.resolve();}
  }
  const document={hidden:false,readyState:'complete',body:{append(x){elements.push(x);}},
    createElement:()=>({style:{},setAttribute(){},hidden:false}),
    addEventListener:(n,f)=>events.set(n,f)};
  const scope={window:{AudioContext,addEventListener(){}},document,console,localStorage:{getItem(){return null;},setItem(){}},
    setInterval:f=>(scheduled=f,1),clearInterval:()=>{scheduled=null;},setTimeout:f=>f()};
  vm.runInNewContext(file('battle-music.js'),scope);
  const music=scope.window.WillowmereBattleMusic;
  music.start('shade-bed');
  assert.equal(music.status().battle,'shades');
  assert.equal(music.status().contextState,'none','music may not autoplay on page load');
  events.get('pointerdown')({target:{}});
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(music.status().unlocked,true);
  assert.equal(typeof scheduled,'function');
  scheduled();
  assert.ok(oscillators>0,'musical notes were scheduled');
  assert.ok(stops>0,'voices clean up after playing');
  music.stop();
  assert.equal(music.status().battle,'');
  assert.equal(scheduled,null,'no timer continues outside combat');
  music.start('rat-duke');
  assert.equal(music.status().battle,'duke');
  await new Promise(resolve=>setImmediate(resolve));
  assert.ok(notes.includes('square'),'Duke Gnaw uses a distinct reed instrument');
  assert.match(elements[0].title,/Duke Gnaw/);
  music.stop();
  notes.length=0;
  music.start('cellar-rats');
  assert.equal(music.status().battle,'cellar-rats','cellar scouts get a distinct cue');
  await new Promise(resolve=>setImmediate(resolve));
  assert.ok(notes.length>0&&!notes.includes('square'));
  music.stop();
  assert.equal(elements.length,1,'one accessible music button');
  const html=file('combat/index.html');
  assert.match(html, /<script src="\/battle-music\.js\?v=uploaded\d+"><\/script>/);
  assert.ok(html.includes('window.WillowmereBattleMusic?.start(id)'));
  assert.ok(html.includes('window.WillowmereBattleMusic?.stop()'));
});
