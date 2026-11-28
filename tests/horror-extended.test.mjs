import test from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';import {readFileSync} from 'node:fs';
const nodes=[];const element=()=>{const e={hidden:true,style:{},setAttribute(){},addEventListener(){},remove(){}};nodes.push(e);return e;};
const c={window:{},document:{createElement:element,body:{append(){}},addEventListener(){},removeEventListener(){},hidden:false},localStorage:{getItem(){return null;},setItem(){}},Math};vm.createContext(c);
for(const f of ['horror-director','hollow-pilgrim','horror-hide','bridge-horror','horror-audio'])vm.runInContext(readFileSync(new URL('../horror/'+f+'.js',import.meta.url),'utf8'),c);
const sprite={complete:true,naturalWidth:1};
test('bridge outcome caps XP loss, chooses rescue destination and preserves all other progress',()=>{
 for(const xp of [0,1,99])for(const rescued of [false,true]){const original={xp,gold:35,hp:2,inventory:{sword:3},skills:{Hide:6},story:{healerRescued:rescued,mill:true},completed:{shop:true},level:4};const snapshot=JSON.stringify(original);const r=c.window.WillowmereBridgeHorror.outcome(original);assert.equal(r.state.xp,Math.max(0,xp-2));assert.equal(r.state.gold,35);assert.equal(r.state.hp,2);assert.equal(r.state.inventory,original.inventory);assert.equal(r.state.story,original.story);assert.equal(r.state.skills,original.skills);assert.equal(r.state.level,4);assert.equal(r.healer,rescued);assert.equal(r.state.villagePosition.x,rescued?438:260);assert.equal(JSON.stringify(original),snapshot);}
});
test('bridge cancellation, hidden interruption and persisted long cooldown never deduct XP',()=>{
 let now=10000,wakes=0,stops=0;const memory=new Map();const options={sprite,audio:{sound(){},hush(){}},storage:{getItem:k=>memory.get(k),setItem:(k,v)=>memory.set(k,v)},key:'slot-bridge',clock:()=>now,stopPlayer:()=>stops++,wake:()=>wakes++};
 const b=c.window.WillowmereBridgeHorror.create(options),s={hero:{x:1248,y:662},moved:1,blocked:false,forced:false};assert.equal(b.eligible(s),true);b.start(s,()=>0);for(let i=0;i<40;i++)b.tick(.1,s);assert.equal(stops,1);b.cancel();assert.equal(b.locked(),false);assert.equal(wakes,0);const reloaded=c.window.WillowmereBridgeHorror.create(options);assert.equal(reloaded.eligible(s),false);now+=c.window.WillowmereBridgeHorror.COOLDOWN+1;assert.equal(reloaded.eligible(s),true);
 const d=c.window.WillowmereHorrorDirector.create({events:[reloaded],random:()=>0});d.force('bridge',s);d.tick(.1,{...s,blocked:true});assert.equal(reloaded.status().active,false);assert.equal(wakes,0);
});
test('bridge cinematic resolves once after running sounds, impact and fade',()=>{
 let wakes=0;const sounds=[];const b=c.window.WillowmereBridgeHorror.create({sprite,audio:{sound:k=>sounds.push(k),hush(){}},storage:{getItem(){},setItem(){}},key:'x',stopPlayer(){},wake:()=>wakes++});const s={hero:{x:1248,y:662},moved:1};b.start(s,()=>0);for(let i=0;i<130;i++)b.tick(.1,s);assert.equal(wakes,1);assert.ok(sounds.includes('run'));assert.equal(sounds.filter(x=>x==='impact').length,1);b.cancel();assert.equal(b.locked(),false);
});
test('Hide uses existing skill bonus and arithmetic+d20 service; close approach raises DC',()=>{
 const hero={x:100,y:100};let config,closed=0,heard=0,hidden=0;const h=c.window.WillowmereHorrorHide.create({hero,buildings:[],trees:[{x:100,front:110}],bonus:()=>7,stopPlayer(){},challenge:{open:x=>(config=x,{close(){closed++;}})},notify(){}});
 h.connect({aware:()=>true,distance:()=>80,hide(){hidden++;},hear(){heard++;}});h.begin();assert.equal(config.skillName,'Hide');assert.equal(config.skillBonus,7);assert.equal(config.dc,14);assert.equal(config.quickRules,true);assert.match(config.storyResult({success:false}).title,/spotted/);assert.equal(h.checking(),true);config.onComplete({success:true});assert.equal(hidden,1);hero.x+=6;h.tick(.1,false);assert.equal(heard,1);h.cancel();assert.equal(h.concealed(),false);h.tick(9,false);h.begin();h.cancel();assert.equal(closed,1);
});
test('own Hide challenge pauses director; other gameplay cancels it',()=>{
 let ticks=0,cancels=0;const e={id:'x',eligible:()=>true,start:()=>true,tick(){ticks++;return true;},cancel(){cancels++;}};const d=c.window.WillowmereHorrorDirector.create({events:[e]});const s={hero:{x:0,y:0},moved:0};d.force('x',s);d.tick(.1,{...s,suspended:true});assert.equal(ticks,0);assert.equal(d.status().event,'x');d.tick(.1,{...s,blocked:true});assert.equal(cancels,1);
});
test('audio does not create a context before a gesture; teardown is safe when unsupported',()=>{c.window.addEventListener=()=>{};const audio=c.window.WillowmereHorrorAudio.create();assert.equal(audio.status().unlocked,false);audio.tick({x:1,y:1},false);audio.sound('step',1,1);audio.unlock();assert.equal(audio.status().voices,0);audio.dispose();});
test('unlocked audio reuses one context and caps/reclaims its voices',()=>{
 let contexts=0;const sources=[];const param=()=>({value:0,setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){},setTargetAtTime(){},cancelScheduledValues(){}});
 const node=()=>({connect(){},disconnect(){},gain:param(),frequency:param(),Q:param(),pan:param()});
 c.window.AudioContext=class{constructor(){contexts++;this.currentTime=0;this.state='running';this.sampleRate=100;this.destination={};}createGain(){return node();}createBiquadFilter(){return node();}createStereoPanner(){return node();}createBuffer(){return{getChannelData:()=>new Float32Array(200)};}createBufferSource(){const s={...node(),start(){},stop(){}};sources.push(s);return s;}resume(){return Promise.resolve();}suspend(){return Promise.resolve();}close(){return Promise.resolve();}};
 const a=c.window.WillowmereHorrorAudio.create();a.unlock();a.unlock();assert.equal(contexts,1);a.tick({x:0,y:0},false);for(let i=0;i<12;i++)a.sound('knock',0,0);assert.equal(a.status().voices,5);for(const s of sources)s.onended?.();assert.equal(a.status().voices,0);a.dispose();delete c.window.AudioContext;
});
test('existing save normalization adds trainable Hide without resetting saved ranks or progress',()=>{
 const html=readFileSync(new URL('../combat/index.html',import.meta.url),'utf8');const code=html.slice(html.indexOf('M.CLASSES={'),html.indexOf('M.s=M.load();'));
 for(const rank of [undefined,5]){const saved={started:true,className:'Rogue',level:4,xp:61,gold:37,hp:3,maxHp:8,weapon:1,armor:1,stats:{DEX:16},skills:{'Open Lock':4,...(rank===undefined?{}:{Hide:rank})},feats:[],story:{healerRescued:true},inventory:{lockpickTools:true}};
 const scope={M:{KEY:'test',WEAPONS:[{},{}]},localStorage:{getItem:()=>JSON.stringify(saved)}};vm.runInNewContext(code,scope);const loaded=scope.M.load();assert.equal(loaded.skills.Hide,rank??0);assert.equal(scope.M.SKILL_ABILITY.Hide,'DEX');assert.equal(loaded.skills['Open Lock'],4);assert.equal(loaded.xp,61);assert.equal(loaded.gold,37);assert.equal(loaded.story.healerRescued,true);assert.equal(loaded.inventory.lockpickTools,true);}
});
