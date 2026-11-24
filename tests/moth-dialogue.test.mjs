import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import moth from '../healer/moth-dialogue.js';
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
 assert.match(html,/<input id="moth-question" type="text" maxlength="120" spellcheck="false" autocomplete="off"/);
 assert.match(html,/id="moth-reply" role="status" aria-live="polite"/);
});
test('Real room handlers offer talk before rescue but keep Shadecat fight independent, then return to normal',()=>{
 let story={healerShades:0},fighting=false,dialog=null,foe=null;
 const node=()=>({hidden:false,value:'',textContent:'',listeners:{},addEventListener(k,f){this.listeners[k]=f;},append(b){(this.children??=[]).push(b);},focus(){}});
 const dialogShade=node(),mothTalk=node(),mothQuestion=node(),mothReply=node(),mothPrompts=node();
 const ctx={dialogShade,mothTalk,mothQuestion,mothReply,mothPrompts,mothDialogue:moth,
  shadowedMothPortrait:'shadow',dialogActions:node(),interact:node(),document:{createElement:node},
  openDialog:(title,text,choices,portrait)=>{dialogShade.hidden=false;dialog={title,text,choices,portrait};},read:()=>({story}),
  closeDialog:()=>{dialogShade.hidden=true;mothTalk.hidden=true;},toast(){},encounter:m=>{foe=m;},get fighting(){return fighting;}};
 const take=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
 vm.runInNewContext(take(' function askMoth(', ' function askAldenQuestion(')+take(' function speakCat(', ' function skillCheck('),ctx);
 ctx.speakCat();assert.deepEqual(Array.from(dialog.choices,c=>c.label),['I’ll find him','Talk to Moth']);
 dialog.choices[1].act();assert.equal(mothTalk.hidden,false);
 mothQuestion.value='Where are the shadows?';let prevented=false;
 mothTalk.listeners.submit({preventDefault(){prevented=true;}});assert.equal(prevented,true);assert.equal(mothQuestion.value,'');assert.match(mothReply.textContent,/sickbed/);
 ctx.closeDialog();story.healerShades=7;ctx.speakCat();assert.equal(dialog.choices[0].label,'Fight the possessing shade');
 dialog.choices[0].act();assert.equal(foe.id,'shadecat');assert.equal(foe.foe,'shadecat');
 fighting=true;const old=dialog;ctx.startMothTalk();assert.equal(dialog,old);
 fighting=false;story.healerCatFreed=true;ctx.speakCat();assert.equal(dialog.portrait,'./moth-freed-portrait-v1.webp');
 assert.deepEqual(Array.from(dialog.choices,c=>c.label),['Stroke his head']);
 ctx.startMothTalk();assert.equal(dialog.portrait,'./moth-freed-portrait-v1.webp');
});
