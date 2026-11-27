import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {createRequire} from 'node:module';
import {readSceneRaster} from '../tools/assets/read-scene-raster.mjs';
const require=createRequire(import.meta.url),M=require('../west-cottage/model.js'), {loadImage,createCanvas,Path2D}=require('@napi-rs/canvas');
globalThis.Path2D=Path2D;
const file=name=>fs.readFileSync(new URL('../'+name,import.meta.url),'utf8');
const art=new URL('../west-cottage/scene-raster.json',import.meta.url);
const initial={gold:20,story:{healerRescued:true,villagerFlowerAsked:true,unknownOldFlag:true},inventory:{villagerFlower:true,unknownOldItem:true},armor:2};
test('West Cottage can be visited after rescue, and only correct ordered work grants the optional letter once',()=>{
 assert.equal(M.canEnter({story:{healerDoorOpen:true}}),false);
 assert.equal(M.step({story:{}},'flower').status,'locked');
 assert.equal(M.step(initial,'window').status,'unavailable');
 assert.equal(M.stage(initial),0);
 const s1=M.step(initial,'flower').save;assert(s1);assert.equal(M.stage(s1),1);
 for(const input of ['',null,'0','5','12.0','12 nonsense'])assert.equal(M.step(s1,'hearth',input).status,'retry');
 const s2=M.step(s1,'hearth',' 12 ').save;assert.equal(M.stage(s2),2);
 assert.equal(M.step(s2,'candle','10').status,'retry');
 const s3=M.step(s2,'candle','11').save;assert.equal(M.stage(s3),3);assert(!M.hasLetter(s3));
 const s4=M.step(JSON.parse(JSON.stringify(s3)),'window').save;assert.equal(M.stage(s4),4);assert(M.hasLetter(s4));
 assert.equal(M.step(s4,'window').status,'unavailable');
 const expected=structuredClone(initial);expected.story.lastMorningStage=4;expected.inventory.lastMorningLetter=true;assert.deepEqual(s4,expected);
 assert.equal(M.stage(initial),0);assert.equal(M.stage({inventory:{lastMorningLetter:true}}),4);
 assert.equal(require('../assets/willowmere-inventory.js').KEEPSAKES.lastMorningLetter.detail,M.letter.text);
});
test('Nell’s firewood memory is free, replayable, guarded and independent of sunrise',()=>{
 const untouched=structuredClone(initial);
 assert.equal(M.finishFirewood({story:{healerRescued:false}}).status,'locked');
 const {status,save}=M.finishFirewood(initial);
 assert.equal(status,'ok');assert.deepEqual(initial,untouched);
 assert.deepEqual(save,{...untouched,story:{...untouched.story,nellFirewoodDone:true}});
 assert(M.firewoodDone(JSON.parse(JSON.stringify(save))));
 assert.equal(M.finishFirewood(save).status,'remembered');
 assert.equal(M.stage(save),0);assert.equal(M.hasLetter(save),false);
 assert.equal(M.step(save,'flower').save.story.nellFirewoodDone,true);
});
test('firewood story has three real distinct illustrations and no collision layer',async()=>{
 const snaps=[];
 for(const part of ['basket','note','bundle']){
  const path='west-cottage/wood-'+part+'.svg',raw=file(path);
  const image=await loadImage(Buffer.from(raw));
  const canvas=createCanvas(190,134),ctx=canvas.getContext('2d');ctx.drawImage(image,0,0,190,134);
  const bytes=ctx.getImageData(0,0,190,134).data;
  assert.equal(bytes[3],0);assert(bytes.some((v,i)=>i%4===3&&v>200));snaps.push(Buffer.from(bytes).toString('base64'));
 }
 assert.equal(new Set(snaps).size,3);
 assert(!Object.keys(M.defs.foreground).some(k=>k.startsWith('wood-')));
});
test('the blue footprints block both movement methods and the marked sill remains a clear exit',()=>{
 for(const [x,y,targetX,targetY] of [[512,700,512,320],[552,668,244,671],[390,1040,128,1040],[550,920,912,943],
  [690,830,858,814],[615,500,839,467],[515,650,424,540],[180,1230,180,1460],[845,1240,845,1450]]){
  const p={x,y},target={x:targetX,y:targetY};assert(M.walkable(x,y),JSON.stringify(p));assert(!M.walkable(targetX,targetY),JSON.stringify(target));
  assert(!M.clear(p,target));assert.equal(M.findPath(p,target),null);
  M.advance(p,targetX-x,targetY-y);assert(M.walkable(p.x,p.y));assert(Math.hypot(p.x-targetX,p.y-targetY)>10);
 }
 assert(M.clear(M.SPAWN,{x:512,y:1483}));assert(M.clear({x:512,y:1100},{x:886,y:1130}));
 let origin=M.SPAWN;
 for(const p of [...M.stages,{x:512,y:1483}]){
  const route=M.findPath(origin,p);assert(route?.length);
  for(const q of route){assert(M.clear(origin,q),p.id);origin=q;}
 }
});
test('actual cropped raised layers keep floor, doorway and hearth transparent and do not hide a hero from the front',async()=>{
 const map=await loadImage(readSceneRaster(art));assert.deepEqual([map.width,map.height],[1024,1536]);
 const layers=M.layers(map,createCanvas),out=createCanvas(1024,1536).getContext('2d');
 assert.equal(layers.length,10);assert(!layers.some(x=>x.id==='hearth'));
 for(const l of layers)out.drawImage(l.canvas,l.x,l.y);
 for(const [x,y] of [[500,1440],[530,720],[550,1140],[870,1040],[814,439],[560,405],[298,667],[322,376]])assert.equal(out.getImageData(x,y,1,1).data[3],0,'clear '+x+','+y);
 for(const [x,y] of [[24,500],[985,580],[114,1361],[900,1400],[130,500],[318,613],[900,756],[912,924],[139,955]])assert.equal(out.getImageData(x,y,1,1).data[3],255,'raised '+x+','+y);
 for(const [id,from] of [['bed',{x:206,y:748}],['stool',{x:320,y:758}],['sewing-table',{x:828,y:976}],['basket',{x:913,y:1030}],['chest',{x:112,y:1190}]]){
  while(M.walkable(from.x,from.y-1))from.y--;
  assert(from.y>M.depths[id],id+' front boots are in front of prop depth');
 }
});
test('Nell’s real village dialogue still gives the old flower route and offers the playable cottage to old post-healer saves',()=>{
 const page=file('village-2d/index.html'),a=page.indexOf('function inspectFlowerVillager(){'),b=page.indexOf('function askFlowerVillager(){',a);
 let save=initial,p;
 const scope={readProgress:()=>save,questPanel:(title,line,art,choices)=>p={title,line,choices},villagerArt:'nell'};
 vm.runInNewContext(page.slice(a,b)+';this.inspect=inspectFlowerVillager;',scope);
 scope.inspect();assert(p.choices.some(c=>c.action==='enter-west-cottage'));assert(p.choices.some(c=>c.action==='villager-deliver'));
 save={story:{healerRescued:true,villagerFlowerDone:true},inventory:{}};scope.inspect();assert(p.choices.some(c=>c.action==='enter-west-cottage'));
 save={story:{healerRescued:true},inventory:{}};scope.inspect();assert(p.choices.some(c=>c.action==='villager-flower-offer'));
 save={story:{},inventory:{}};scope.inspect();assert(!p.choices.some(c=>c.action==='enter-west-cottage'));assert(p.choices.some(c=>c.action==='villager-accept'));
 assert.match(page,/location\.assign\('\/west-cottage\/'\)/);assert.match(page,/bonusLetter\+optional/);assert.match(page,/letter-read-lastMorningLetter/);
 const room=file('west-cottage/room.js'),html=file('west-cottage/index.html');
 assert.match(room,/location\.replace\('\/village-2d\/'\)/);assert.match(room,/hero\.y>=1478/);
 assert.match(html,/inputmode="numeric"/);assert.match(room,/prefers-reduced-motion/);
});

test('the real painted-room controls walk, open the correct puzzles, and preserve a wrong-answer retry',()=>{
 const panels={},frames=[],timers=[],out=[];
 let tick=0,state=structuredClone(initial);
 state.inventory.riverFishSoup=true;
 const supper=require('../assets/river-supper.js');
 class Element{
  hidden=false;open=false;value='';textContent='';items=[];events={};width=393;height=852;
  addEventListener(k,fn){this.events[k]=fn;}
  get firstElementChild(){return this.items[0];}
  replaceChildren(...items){this.items=items;}
  setAttribute(k,v){this[k]=v;}
  focus(){} select(){} closest(){return null;}
  showModal(){this.open=true;}
  close(){this.open=false;this.events.close?.();}
  getContext(){return createCanvas(1024,1536).getContext('2d');}
 }
 const element=s=>panels[s]??=(new Element());
 const input={x:0,y:0,reset(){this.x=this.y=0;}};
 class Pic{complete=false;naturalWidth=0;}
 const globals={
  document:{querySelector:s=>s.startsWith('.wmi-veil')?null:element(s),createElement:()=>new Element(),addEventListener:()=>{},activeElement:null},
  localStorage:{getItem:()=>JSON.stringify(state),setItem:(k,v)=>{assert.equal(k,'test-character');state=JSON.parse(v);}},
  location:{assign:x=>out.push(x),replace:x=>out.push(x)},requestAnimationFrame:cb=>frames.push(cb),addEventListener:()=>{},
  setTimeout:(fn,ms)=>{if(ms===1150)timers.push(fn);return 1;},clearTimeout:()=>{},
  innerWidth:393,innerHeight:852,devicePixelRatio:1,performance:{now:()=>tick},Image:Pic,matchMedia:()=>({matches:true}),Path2D,
 };
 globals.window={WillowmereWestCottage:{...M,layers:()=>[],foreground:()=>{}},WillowmereProfiles:{saveKey:()=> 'test-character'},
  WillowmereAppearance:{walkFrame:()=>1,draw(){}},WillowmereSceneRaster:{load(img){img.onload();}},WillowmereIndoorJoystick:{attach:()=>input},
  WillowmereSupper:{...supper,quiz:options=>supper.quiz({...options,random:()=>0})}};
 // Map object and drawing context are stubs; the exact alpha and raster run in the companion native test.
 const c=new Proxy({}, {get:(o,k)=>o[k]??(()=>k==='createRadialGradient'?{addColorStop(){}}:null),set:(o,k,v)=>(o[k]=v,true)});
 Element.prototype.getContext=()=>c;
 vm.runInNewContext(file('west-cottage/room.js'),globals);
 function run(n){for(let i=0;i<n;i++){tick+=62;const callbacks=frames.splice(0);for(const f of callbacks)f(tick);}}
 function walk(x,y,n){input.x=x;input.y=y;run(n);input.reset();}
 function press(){element('#action').onclick();}
 function submit(value){element('#answer').value=value;element('#question').events.submit({preventDefault(){}});}
 walk(0,-1,52);
 const beforeStory=structuredClone(state),choice=label=>element('#buttons').items.find(b=>b.textContent===label).onclick();
 const talk=element('#nell-story');assert(!talk.hidden);
 talk.onclick();assert.equal(element('#vision').items[0].items[1].src,'./wood-basket.svg?v=1');
 choice('Come back later');run(1);assert.deepEqual(state,beforeStory);
 talk.onclick();choice('Go with Nell');
 assert.match(element('#words').textContent,/should have asked/);assert.deepEqual(state,beforeStory);
 choice('Listen to Garrick');assert.equal(state.story.nellFirewoodDone,true);
 assert.equal(state.story.lastMorningStage,undefined);assert.equal(element('#vision').items[0].items[1].src,'./wood-bundle.svg?v=1');
 const afterStory=structuredClone(state);choice('Close');run(1);talk.onclick();
 assert.equal(element('#heading').textContent,'Putting it right');choice('Close');assert.deepEqual(state,afterStory);run(1);
 assert(!element('#serve-nell').hidden);element('#serve-nell').onclick();
 element('#buttons').items.find(x=>x.textContent==='9').onclick();
 assert(state.inventory.riverFishSoup);assert.match(element('#words').textContent,/Try that count again/);
 element('#buttons').items.find(x=>x.textContent==='5').onclick();
 assert(!state.inventory.riverFishSoup);assert.equal(state.story.riverSuppers.nell,true);assert.equal(state.xp,2);
 element('#buttons').items[0].onclick();run(1);assert(element('#serve-nell').hidden);
 walk(0,-1,7);walk(-1,0,7);
 assert.equal(element('#action').textContent,'Look at the moonwhite flower');assert(!element('#action').hidden);press();
 assert.equal(state.story.lastMorningStage,1);element('#buttons').items[0].onclick();
 walk(1,0,21);walk(0,-1,2);press();
 assert.equal(element('#question').hidden,false);submit('3');assert.equal(state.story.lastMorningStage,1);assert.match(element('#feedback').textContent,/count again/i);
 submit('12');assert.equal(state.story.lastMorningStage,2);element('#buttons').items[0].onclick();
 walk(-1,0,20);walk(0,-1,5);press();submit('11');assert.equal(state.story.lastMorningStage,3);element('#buttons').items[0].onclick();
 walk(1,0,6);press();assert(state.inventory.lastMorningLetter);assert.equal(timers.length,1);timers[0]();
 assert.match(element('#words').textContent,/didn’t set/);assert.deepEqual(out,[]);
 assert.equal(element('#vision').hidden,false);assert.equal(element('#vision').items[0].src,'./last-morning.svg?v=1');
 assert.match(element('#vision').items[0].alt,/sun rose.+blocked/);
 const vision=file('west-cottage/last-morning.svg');assert.match(vision,/The flower<.+Sunrise<.+Blocked!/);
 assert.match(vision,/prefers-reduced-motion:reduce/);
 element('#buttons').items[0].onclick();run(1);assert.equal(element('#action').textContent,'See the sunrise again');
 const saved=structuredClone(state);press();assert.equal(element('#vision').hidden,false);
 element('#buttons').items[1].onclick();assert(element('#vision').hidden);assert.match(element('#heading').textContent,/Letter from/);
 assert.deepEqual(state,saved);element('#buttons').items[0].onclick();element('#leave').onclick();assert.deepEqual(out,['/village-2d/']);
});
