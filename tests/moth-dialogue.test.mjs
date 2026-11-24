import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import moth from '../healer/moth-dialogue.js';
import badges from '../badges/progress.js';
const html=readFileSync(new URL('../healer/index.html',import.meta.url),'utf8');
test('Moth answers optional story topics without parroting or storing any typed text',()=>{
 assert.equal(moth.limit,120);
 assert.equal(moth.answer('   '),null);
 assert.match(moth.answer('Are you really Moth?'),/not the same as being him/);
 assert.match(moth.answer('Is Alden safe?'),/behind the boards/);
 assert.match(moth.answer('Where are the shadows?',1),/under the treatment table and in the dark corner/);
 assert.doesNotMatch(moth.answer('Where are the shadows?',1),/sickbed/);
 assert.match(moth.answer('Where are the shadows?',7),/only one still standing/);
 assert.match(moth.answer('Can I help?',7),/shadow you have to fight/);
 assert.doesNotMatch(moth.answer('<img src=x onerror=test()>'),/onerror|<img/);
 assert.ok(moth.prompts.every(p=>moth.answer(p)));
 assert.doesNotMatch(html,/id="moth-question"/);
 assert.match(html,/#moth-prompts button,#moth-actions button[^}]+min-height:44px/);
 assert.match(html,/id="moth-reply-live"[^>]+role="status" aria-live="polite"/);
});
test('Real room handlers offer talk before rescue but keep Shadecat fight independent, then return to normal',()=>{
 let story={healerShades:0},fighting=false,dialog=null,foe=null,curedVisits=0;
 const node=()=>({hidden:false,value:'',textContent:'',listeners:{},addEventListener(k,f){this.listeners[k]=f;},append(...b){(this.children??=[]).push(...b);},replaceChildren(){this.children=[];},focus(){}});
 const dialogShade=node(),mothTalk=node(),mothActions=node(),mothReply=node(),mothReplyLive=node(),mothPrompts=node();
 const hero={story,hp:3,xp:7},mothRiddleProgress=node();let saves=0;
 const ctx={dialogShade,mothTalk,mothActions,mothReply,mothReplyLive,mothPrompts,mothRiddleProgress,badgeProgress:badges,reducedMotion:{matches:true},syncMothTethers(){},clearTimeout(){},mothDialogue:{...moth,dodgeQuestion:()=>moth.dodgeQuestion(()=>0)},
  shadowedMothPortrait:'shadow',primeMothDodge(){},dialogActions:node(),interact:node(),document:{createElement:node},
  openDialog:(title,text,choices,portrait,effect)=>{dialogShade.hidden=false;dialog={title,text,choices,portrait,effect};},read:()=>hero,save:()=>{saves++;},
  closeDialog:()=>{dialogShade.hidden=true;mothTalk.hidden=true;},curedMoth(){curedVisits++;},toast(){},encounter:m=>{foe=m;},get fighting(){return fighting;}};
 const take=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
 vm.runInNewContext(take(' let mothConversation=', ' function askAldenQuestion(')+take(' function speakCat(', ' function skillCheck('),ctx);
 ctx.speakCat();assert.deepEqual(Array.from(dialog.choices,c=>c.label),['I’ll find him','Talk to Moth']);
 dialog.choices[1].act();assert.equal(mothTalk.hidden,false);assert.equal(dialog.effect,'talk');
 mothPrompts.children.find(button=>button.textContent==='Where are the shadows?').listeners.click();
 assert.match(mothReplyLive.textContent,/sickbed/);
 assert.match(mothReplyLive.textContent,/Moth:/);
 const riddle=mothPrompts.children.find(button=>button.textContent==='Tell me a riddle');
 riddle.listeners.click();assert.match(mothReplyLive.textContent,/tongue/);
 const tap=label=>mothPrompts.children.find(button=>button.textContent===label).listeners.click();
 tap('A spoon');assert.equal(dialog.effect,'hit');assert.equal(hero.hp,2);
 assert.equal(dialog.choices[0].label,'Try the riddle again');dialog.choices[0].act();
 assert.match(mothReplyLive.textContent,/tongue/);
 tap('A bell');assert.match(mothReplyLive.textContent,/announces me/);
 tap('Tell me a riddle');tap('Whiskers');
 tap('Tell me a riddle');tap('A candle');
 assert.match(mothReplyLive.textContent,/Riddlekeeper badge is yours/);
 assert.match(mothRiddleProgress.textContent,/badge earned/);
 assert.equal(saves,4);
 hero.hp=3;saves=0;
 assert.equal(mothPrompts.children.filter(button=>!button.hidden).length,5);
 assert.deepEqual(Array.from(mothActions.children,button=>button.textContent),['Pet him','Scratch behind his ears','Pull his tail']);
 for(const action of mothActions.children){
  action.listeners.click();assert.equal(dialog.title,'Dodge the shadow!');assert.equal(dialog.effect,'windup');assert.match(dialog.text,/2 × 2 = \?/);
  dialog.choices.find(c=>c.label==='4').act();assert.equal(dialog.title,'Clean dodge!');assert.equal(dialog.effect,'dodge');
  dialog.choices[0].act();assert.equal(mothTalk.hidden,false);
 }
 assert.equal(hero.hp,3);assert.equal(saves,0);
 mothActions.children[0].listeners.click();
 const miss=dialog.choices.find(c=>c.label==='2').act;miss();miss();
 assert.equal(dialog.title,'A lightning swat');assert.equal(dialog.effect,'hit');assert.equal(hero.hp,2);assert.equal(saves,1);
 dialog.choices[0].act();hero.hp=1;
 mothActions.children[1].listeners.click();dialog.choices.find(c=>c.label==='2').act();
 assert.equal(hero.hp,1);assert.equal(saves,1);assert.equal(hero.xp,7);
 dialog.choices[0].act();mothActions.children[2].listeners.click();dialog.choices.find(c=>c.label==='Step back').act();
 assert.equal(mothTalk.hidden,false);assert.equal(saves,1);
 ctx.closeDialog();story.healerShades=7;ctx.speakCat();assert.equal(dialog.choices[0].label,'Fight the possessing shade');
 dialog.choices[0].act();assert.equal(foe.id,'shadecat');assert.equal(foe.foe,'shadecat');
 fighting=true;const old=dialog;ctx.startMothTalk();assert.equal(dialog,old);
 fighting=false;story.healerCatFreed=true;ctx.speakCat();assert.equal(curedVisits,1);
 ctx.startMothTalk();assert.equal(curedVisits,1);assert.equal(dialog,old);
});

test('Riddles and playful replies vary, preserve quest clues and discard the input',()=>{
 const chat=moth.createSession();
 const first=chat.ask('Offer an imaginary fish');assert.match(first.text,/fish/i);
 const second=chat.ask('Offer an imaginary fish');assert.notEqual(first.text,second.text);
 const riddle=chat.ask('Tell me a riddle');assert.ok(riddle.prompts.includes('A bell'));
 assert.equal(chat.ask('A spoon').wrongRiddle,true);
 assert.match(chat.ask('Riddle hint').text,/collar/);
 assert.match(chat.ask('Where are the shadows?',5).text,/treatment table/);
 assert.match(chat.ask("I guess it's a bell.").text,/announces me/);
 assert.match(chat.ask('Tell me a riddle').text,/box/);
 assert.match(chat.ask('This is too scary').text,/keep it quiet/);
 assert.match(chat.ask('Whiskers').text,/boxes are the wrong size/);
 for(const [answer,id] of [['A candle','candle'],['A comb','comb'],['Footprints','footprints']]){
   assert.ok(chat.ask('Tell me a riddle').prompts.includes(answer));
   assert.equal(chat.ask(answer).riddleSolved,id);
 }
 const joined=moth.createSession(['bell','whiskers']);
 assert.ok(joined.ask('Tell me a riddle').prompts.includes('A candle'));
 assert.ok(!chat.ask('xyzzy-raw-input').text.includes('xyzzy-raw-input'));
 assert.deepEqual(moth.createSession().prompts(),[...moth.prompts]);
});

test('Moth’s no-timer dodge has one valid answer and no duplicates',()=>{
 for(let a=0;a<8;a++)for(let b=0;b<8;b++)for(let pos=0;pos<3;pos++){
   const input=[(a+.5)/8,(b+.5)/8,(pos+.5)/3], question=moth.dodgeQuestion(()=>input.shift());
   assert.equal(question.correct,(a+2)*(b+2));
   assert.equal(question.choices[pos],question.correct);
   assert.equal(new Set(question.choices).size,3);
   assert.ok(question.choices.every(n=>n>0));
 }
});

test('Cottage torch follows the hero and does not wash out far shadows',()=>{
 const body=html.slice(html.indexOf(' function paintTorchBounce('),html.indexOf(' function paintForeground('));
 const sandbox={Math};
 vm.runInNewContext(body,sandbox);
 const glow=[];
 const g={save(){},restore(){},beginPath(){},arc(){},fill(){},createRadialGradient(...args){
  const result={args,stops:[]};glow.push(result);return {addColorStop:(...v)=>result.stops.push(v)};
 }};
 sandbox.paintTorchBounce(g,{x:400,y:800,face:'right'},0,true);
 sandbox.paintTorchBounce(g,{x:500,y:820,face:'left'},900,true);
 assert.deepEqual(glow[0].args,[435,701,0,435,701,188]);
 assert.deepEqual(glow[1].args,[474,721,0,474,721,188]);
 assert.deepEqual(glow[0].stops,glow[1].stops);
 assert.match(glow[0].stops.at(-1)[1],/,0\)$/);
 assert.match(html,/darkness:\.39/);
 assert.match(html,/atmosphere\(g,now\);\s+paintTorchBounce\(g,hero,now,calm\)/);
});

test('Moth’s scratch stays first person in the windup, dodge and hit, with motion-safe stills',()=>{
 assert.match(html,/<div id="moth-action-stage"[^>]+aria-hidden="true" hidden>/);
 assert.match(html,/class="moth-pov-claws"/);
 assert.doesNotMatch(html,/id="moth-action-hero"|id="moth-action-duck"/);
 for(const name of ['moth-pov-ready','moth-pov-duck','moth-pov-recoil','moth-pov-contact','moth-pov-overhead'])assert.match(html,new RegExp('@keyframes '+name));
 assert.match(html,/data-moth-view="dodge"\] \.moth-full-art img\{animation:moth-pov-duck/);
 assert.match(html,/data-moth-view="hit"\] \.moth-full-art img\{animation:moth-pov-recoil/);
 assert.match(html,/prefers-reduced-motion:reduce\)\{\s+\.dialog.moth-firstperson \.moth-full-art img/);
 assert.match(html,/if\(firstPerson\)dialogPanel.dataset.mothView=effect/);
});

test('Moth and the Shadow type in distinct bubbles without letter-by-letter screen reader chatter',()=>{
 const start=html.indexOf(' let mothConversation='),end=html.indexOf(' const mothPromptButtons=',start);
 const make=()=>({textContent:'',children:[],append(...x){this.children.push(...x);},replaceChildren(){this.children=[];}});
 const reply=make(),live=make(),jobs=new Map();let id=0;
 const ctx={mothReply:reply,mothReplyLive:live,syncMothTethers(){},document:{createElement:make},reducedMotion:{matches:false},
  setTimeout(fn){jobs.set(++id,fn);return id;},clearTimeout(i){jobs.delete(i);}};
 vm.runInNewContext(html.slice(start,end),ctx);
 function drain(){while(jobs.size){const [i,fn]=jobs.entries().next().value;jobs.delete(i);fn();}}
 ctx.showMothReply('Shadow: Hush.\nMoth: Fish.');
 assert.equal(reply.children.length,1);
 assert.equal(reply.children[0].className,'moth-speech moth-speech--shadow');
 assert.equal(reply.children[0].children[1].textContent,'H');
 assert.equal(live.textContent,'Shadow: Hush.\nMoth: Fish.');
 drain();
 assert.equal(reply.children[1].className,'moth-speech moth-speech--moth');
 assert.equal(reply.children[1].children[1].textContent,'Fish.');
 ctx.showMothReply('Shadow: One thing.');
 ctx.showMothReply('Moth: New line.');
 drain();assert.equal(reply.children.length,1);assert.equal(reply.children[0].children[1].textContent,'New line.');
 ctx.reducedMotion.matches=true;ctx.showMothReply('Shadow: Hush.\nMoth: Fish.');assert.equal(reply.children.length,2);assert.equal(jobs.size,0);
 ctx.clearMothReply();assert.equal(reply.children.length,0);assert.equal(live.textContent,'');
});

test('Talk uses the full-bleed portrait and the two speech tails attach to distinct art anchors',()=>{
 const sceneSetup=html.slice(html.indexOf(' function mothTetherPath('),html.indexOf(" window.addEventListener('resize',syncMothTethers);"));
 const classList=()=>{const active=new Set();return {contains:k=>active.has(k),toggle(k,v){if(v)active.add(k);else active.delete(k);}};};
 const node=(rect)=>({hidden:true,classList:classList(),getBoundingClientRect:()=>rect,
   attrs:new Map([['hidden','']]),hasAttribute(k){return this.attrs.has(k);},toggleAttribute(k,v){if(v)this.attrs.set(k,'');else this.attrs.delete(k);},setAttribute(k,v){this.attrs.set(k,v);}});
 const rect=(left,top,width,height)=>({left,top,width,height,right:left+width,bottom:top+height});
 const scene=rect(0,0,393,852),mouth=node(rect(214.185,559.764,0,0)),shadow=node(rect(345.84,545.28,0,0));
 const mothFullTails=node(scene),mothFullArt=node(),mothFullAnchors=node(),dialogShade=node(),dialogPanel=node();
 const style=new Map();dialogPanel.style={getPropertyValue:k=>style.get(k),setProperty:(k,v)=>style.set(k,v)};
 const mothReply=node(rect(0,250,393,306)),mouthPath=node(),shadowPath=node();
 let replies={moth:[node(rect(18,382,240,70))],shadow:[node(rect(127,280,248,70))]}, raf;
 mothReply.querySelectorAll=selector=>replies[selector.split('--')[1]]||[];
 const ctx={dialogShade,dialogPanel,mothFullArt,mothFullAnchors,mothFullTails,mothReply,
   mothTethers:[{speaker:'moth',anchor:mouth,path:mouthPath},{speaker:'shadow',anchor:shadow,path:shadowPath}],
   requestAnimationFrame(fn){raf=fn;return 1;}};
 vm.runInNewContext(sceneSetup,ctx);
 ctx.setMothTalkScene(true);
 assert.equal(dialogPanel.classList.contains('moth-fullscreen'),true);assert.equal(mothFullArt.hidden,false);
 assert.equal(mothFullTails.hasAttribute('hidden'),false);
 ctx.syncMothTethers();raf();
 assert.match(mouthPath.attrs.get('d'),/L214\.185 559\.764/);
 assert.match(shadowPath.attrs.get('d'),/L345\.84 545\.28/);
 // Replacing an answer should remove the previous voice's leader immediately.
 replies={moth:replies.moth};ctx.syncMothTethers();raf();assert.equal(shadowPath.attrs.get('d'),'');
 ctx.setMothTalkScene(false);
 assert.equal(dialogPanel.classList.contains('moth-fullscreen'),false);assert.equal(mothFullTails.hasAttribute('hidden'),true);
 assert.equal(mouthPath.attrs.get('d'),'');
 ctx.setMothTalkScene(true,false);assert.equal(mothFullArt.hidden,false);assert.equal(mothFullTails.hasAttribute('hidden'),true);
 assert.match(html,/id="moth-full-art"[^>]*><img src="\.\/moth-possessed-portrait-v1\.webp"/);
 assert.match(html,/\.moth-fullscreen #moth-reply\{grid-row:2;position:relative/);
 assert.match(html,/\.moth-fullscreen \.moth-talk-controls\{grid-row:3;[^}]+max-height:min\(36dvh,300px\);overflow:auto/);
 assert.equal(style.get('--moth-mouth-y'),'548px');
 for(const [h,controlsTop] of [[852,568],[740,366],[500,291],[393,225]]){
   const layout=ctx.mothMouthLayout({top:0,height:h},{bottom:controlsTop});
   assert.ok(layout.mouth<=controlsTop-8);assert.ok(layout.shadow<layout.mouth);
   assert.ok(Math.abs(layout.artTop+.74*layout.artHeight-layout.mouth)<=.5);
 }
 assert.match(html,/setMothTalkScene\(speaking\|\|firstPerson,speaking\)/);
});
