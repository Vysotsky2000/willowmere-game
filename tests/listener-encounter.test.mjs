import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const root=path.resolve(import.meta.dirname,'..');
const defense=fs.readFileSync(path.join(root,'combat/legacy-encounters.js'),'utf8');
const js=fs.readFileSync(path.join(root,'listener-encounter.js'),'utf8');
const html=fs.readFileSync(path.join(root,'house-books/index.html'),'utf8');
const combat=fs.readFileSync(path.join(root,'combat/index.html'),'utf8');
const css=fs.readFileSync(path.join(root,'listener-encounter.css'),'utf8');
assert.ok(fs.statSync(path.join(root,'assets/creature-listener-v1.webp')).size>50_000);
assert.match(css,/wm-listener-answers/);
assert.match(html,/window\.WillowmereListener\.make/);
assert.match(html,/listener\.update\(now/);
assert.match(html,/listener\.paint\(g,now\)/);
assert.match(combat,/listener:\{name:"The Listener"/);
assert.match(combat,/image\('listener','\/assets\/creature-listener-v1.webp'\)/);

for(const page of [html,fs.readFileSync(path.join(root,'dist/house-books/index.html'),'utf8')]){
 assert.match(page,/<script src="\/combat\/legacy-encounters\.js\?[^"]+"><\/script><script src="\/listener-encounter\.js\?[^"]+"><\/script>/);
}

function element(tag){
 return {tag,children:[],className:'',style:{},attributes:{},listeners:{},hidden:false,textContent:'',
  append(...items){this.children.push(...items);},replaceChildren(...items){this.children=[...items];},
  remove(){this.removed=true;},
  setAttribute(key,value){this.attributes[key]=value;},
  addEventListener(event,handler){this.listeners[event]=handler;},
  classList:{add(){},remove(){}},focus(){},
  querySelector(tag){return this.children.flatMap(x=>[x,...(x.children||[])]).find(x=>x.tag===tag)||null;}};
}
async function run(outcome){
 const correct=outcome==='correct';
 let clock=0;
 const body=element('body'),timeouts=[],intervals=[];
 const document={hidden:false,body,createElement:element};
 const state={story:{libraryPageRead:true,libraryShadeDefeated:true}};
 const hero={x:480,y:760};let escaped=0,fought=0,whispers=[];
 const window={WillowmereMoonScare:{play:()=>Promise.resolve(true)}};
 const math=Object.create(Math);math.random=()=>.3;
 const context={window,globalThis:window,document,Image:class {constructor(){this.complete=true;this.naturalWidth=100;}},performance:{now:()=>clock},Math:math,
  setTimeout:(callback,delay)=>{timeouts.push({callback,delay});return timeouts.length;},
  setInterval:(callback,delay)=>{intervals.push({callback,delay});return intervals.length;},
  clearInterval:()=>{},clearTimeout:()=>{}};
 vm.runInNewContext(defense,context,{filename:'legacy-encounters.js'});
 vm.runInNewContext(js,context,{filename:'listener-encounter.js'});
 const director=window.WillowmereListener.make({hero,read:()=>state,save:s=>assert.equal(s,state),
  onEscape:()=>escaped++,onFight:()=>fought++,onWhisper:line=>whispers.push(line),onFreeze:()=>{}});
 const travel=start=>{for(let i=0;i<10;i++){clock=start+i*100;hero.x+=10;director.update(clock,true);}};
 travel(6000);
 assert.equal(director.debug().phase,1,'first omen is a fleeting sighting');
 travel(16500);
 assert.equal(director.debug().phase,2,'second event is a false alarm');
 assert.equal(whispers.length,1);
 travel(26000);
 assert.equal(director.debug().active,true,'a later event becomes an ambush');
 await Promise.resolve();
 const modal=body.children.find(x=>x.className==='wm-listener-panic');
 assert.ok(modal,'the timed latch escape appears');
 const card=modal.children[0],question=card.children.find(x=>x.className==='wm-listener-question');
 const answerArea=card.children.find(x=>x.className==='wm-listener-answers');
 const values=question.textContent.match(/^(\d{2}) − (\d) = \?$/);
 assert.ok(values,question.textContent);
 const a=Number(values[1]),b=Number(values[2]);
 assert.ok(a%10>=b,'timed escape fits within the ones column');
 const answer=a-b;
 assert.equal(new Set(answerArea.children.map(x=>Number(x.textContent))).size,3);
 if(outcome==='expired'){
  const timer=intervals.find(x=>x.delay===95);
  assert.ok(timer);
  document.hidden=true;
  clock+=40000;timer.callback();
  document.hidden=false;
  for(let elapsed=0;elapsed<8999;elapsed+=100){clock+=Math.min(100,8999-elapsed);timer.callback();}
  assert.equal(state.story.libraryListenerResolved,undefined,'the full nine visible seconds are available');
  clock++;timer.callback();
 }else{
  const selected=answerArea.children.find(x=>(Number(x.textContent)===answer)===correct);
  assert.ok(selected,'expected answer option exists');selected.listeners.click();
 }
 const cleanup=timeouts.find(x=>x.delay===(correct?1050:750));assert.ok(cleanup);cleanup.callback();
 assert.equal(state.story.libraryListenerResolved,true,'the one-time event persists without resetting quest state');
 assert.equal(escaped,Number(correct));assert.equal(fought,Number(!correct));
 assert.equal(state.xp||0,correct?5:0,'correct math grants a small XP reward');
 assert.equal(director.debug().done,true);
}
await run('correct');
await run('wrong');
await run('expired');
console.log('PASS Listener: sightings, false alarms, math-survival victory, combat fallback and save isolation');
