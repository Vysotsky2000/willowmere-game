import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import patterns from '../combat/legacy-encounters.js';
const model=readFileSync(new URL('../combat/legacy-encounters.js',import.meta.url),'utf8');
const html=readFileSync(new URL('../combat/index.html',import.meta.url),'utf8');
test('Only the two intended narrative encounters get old mechanics; test kit and ordinary battles do not',()=>{
 assert.equal(patterns.applies('cellar-rats','tavern',false),'mice');
 assert.equal(patterns.applies('bellwraith','cottage',false),'shield');
 for(const [id,source,kit] of [['rat','roam',false],['rat-duke','tavern',false],['bellwraith','roam',false],['cellar-rats','tavern',true],['bellwraith','cottage',true],['crow','roam',false]])
  assert.equal(patterns.applies(id,source,kit),null,[id,source,kit].join('/'));
 const bell={};
 assert.deepEqual(Array.from({length:8},()=>patterns.ringAttack(bell)),[true,false,false,true,false,false,true,false]);
 assert.match(html,/mountRats\(M,panel,exercise\)/);
 assert.match(html,/shield=await window\.WillowmereLegacyEncounters\.askShield\(M,b\)/);
 assert.match(html,/shield==='blocked'\|\|\(shield===null&&Math.random\(\)<M.guardChance\(b\)\)/);
});
test('A wrong mouse nibbles at most once and never resolves; first correct tap dashes, next lands the real answer once',()=>{
 const a=patterns.makeMouseRound(30,[24,30,36],100);
 assert.equal(a(0,110).kind,'ignore');
 assert.equal(a(24,230).kind,'nibble');assert.equal(a(24,250).kind,'ignore');
 assert.equal(a(30,300).kind,'scurry');
 assert.equal(a(30,350).kind,'ignore','fast duplicate click is not a chase');
 assert.equal(a(36,400).kind,'nibble');
 assert.deepEqual(a(30,300+patterns.SCURRY_MS),{kind:'strike',responseMs:200});
 assert.equal(a(30,1000).kind,'ignore');
 const still=patterns.makeMouseRound(30,[24,30,36],100);
 assert.equal(still(30,300,true).kind,'scurry');
 assert.deepEqual(still(30,360,true),{kind:'strike',responseMs:200});
});

test('Defense draws cover varied two-digit minus one-digit facts without borrowing',()=>{
 const values=new Set();
 for(const x of [0,.25,.5,.75,.99999])for(const y of [0,.5,.99999])for(const z of [0,.5,.99999]){
  const draws=[x,y,z],q=patterns.defenseQuestion(()=>draws.shift());
  assert.equal(q.kind,'Subtraction');
  assert.match(q.question,/^\d{2} − [1-9] = \?$/);
  assert(q.a%10>=q.b);
  assert.equal(q.question,q.a+' − '+q.b+' = ?');
  assert.equal(q.answer,q.a-q.b);
  values.add(q.question);
 }
 assert(values.size>=30);
});

function fixture({motion=false,exercise}={}){
 let now=0,tick=null,docEvent=null;
 function el(){
  const events={};
  return {dataset:{},setAttribute(){},addEventListener:(k,f)=>events[k]=f,click(){if(!this.disabled)events.click?.();}};
 }
 const clock=el(),toggle=el(),buttons=[el(),el(),el()];
 const panel={querySelector:k=>k.includes('clock')?clock:toggle,querySelectorAll:()=>buttons};
 const host={querySelector:()=>panel};panel.parentNode=host;
 const document={hidden:false,addEventListener:(k,f)=>docEvent=f,removeEventListener:()=>docEvent=null};
 const ctx=vm.createContext({performance:{now:()=>now},document,matchMedia:()=>({matches:motion}),setInterval:f=>(tick=f,1),clearInterval:()=>tick=null});
 vm.runInContext(model,ctx);
 const battle={id:'bellwraith'},M={battle,$:()=>host,esc:s=>s,numberChoices:n=>{
  const choices=[n-2,n,n+2];buttons.forEach((b,i)=>{b.dataset.shieldValue=String(choices[i]);});return choices;
 }};
 const p=ctx.WillowmereLegacyEncounters.askShield(M,battle,{exercise});
 return {M,p,host,clock,toggle,buttons,advance(ms){now+=ms;tick?.();},visible(yes){document.hidden=!yes;docEvent?.();}};
}

test('Real rendered shield answers settle block and wrong exactly once; timed defense pauses while hidden',async()=>{
 let f=fixture();
 assert.equal(f.clock.textContent,'11s remaining');f.buttons[1].click();f.buttons[0].click();
 assert.equal(await f.p,'blocked');assert(f.buttons.every(x=>x.disabled));
 f=fixture();f.buttons[0].click();assert.equal(await f.p,'wrong');
 f=fixture();f.advance(3000);assert.equal(f.clock.textContent,'8s remaining');
 f.visible(false);f.advance(30000);f.visible(true);f.advance(7999);
 assert(!f.buttons[1].disabled);f.advance(1);assert.equal(await f.p,'expired');
});
test('Untimed and stale battle state never force a hit after the original timer',async()=>{
 let f=fixture({motion:true});assert.equal(f.clock.textContent,'No time limit');
 f.advance(42000);f.buttons[1].click();assert.equal(await f.p,'blocked');
 f=fixture();f.toggle.click();f.advance(42000);f.buttons[1].click();assert.equal(await f.p,'blocked');
 f=fixture();f.M.battle={};f.advance(130);assert.equal(await f.p,'stale');
});

test('An encounter can provide the exact defense shown in its story cue; toggling pace preserves it',async()=>{
 const q={a:27,b:4,answer:23,question:'27 − 4 = ?',kind:'Subtraction'};
 const f=fixture({exercise:q});
 assert.match(f.host.innerHTML,/27 − 4 = \?/);
 const question=f.host.innerHTML;
 f.toggle.click();f.toggle.click();
 assert.equal(f.host.innerHTML,question);
 f.buttons.find(b=>b.dataset.shieldValue==='23').click();
 assert.equal(await f.p,'blocked');
});
