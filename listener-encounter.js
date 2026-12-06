/* The Listener: a paced, unpredictable stalking-and-survival encounter.
   It runs only while the player can walk, never during story dialogues.
   No saves or quests are reset; the first ambush is a one-time character event. */
(()=>{'use strict';
const art='/assets/creature-listener-v1.webp';
function make(options){
 const {hero,read,save,onFight,onEscape,onWhisper,onFreeze}=options;
 const portrait=new Image();portrait.src=art;
 const scene={phase:0,steps:0,next:performance.now()+4500,spot:null,until:0,active:false,done:!!read().story.libraryListenerResolved};
 let last={x:hero.x,y:hero.y};
 function cue(kind){
  try{const Context=window.AudioContext||window.webkitAudioContext;if(!Context)return;
   const ctx=new Context();ctx.resume().catch(()=>{});
   const osc=ctx.createOscillator(),gain=ctx.createGain(),low=ctx.createBiquadFilter(),t=ctx.currentTime+.01;
   osc.type=kind==='slam'?'triangle':'sawtooth';osc.frequency.setValueAtTime(kind==='slam'?135:82,t);osc.frequency.exponentialRampToValueAtTime(kind==='slam'?29:42,t+.36);
   low.type='lowpass';low.frequency.value=kind==='slam'?440:190;
   gain.gain.setValueAtTime(.001,t);gain.gain.exponentialRampToValueAtTime(kind==='slam'?.12:.055,t+.025);
   gain.gain.exponentialRampToValueAtTime(.001,t+.41);
   osc.connect(low);low.connect(gain);gain.connect(ctx.destination);osc.start(t);osc.stop(t+.45);
   setTimeout(()=>ctx.close().catch(()=>{}),700);
  }catch(e){/* Motion and the visual scene remain playable if audio is blocked. */}
 }
 function glimpse(now){
  const side=Math.random()<.5?-1:1;
  const x=Math.max(100,Math.min(924,hero.x+side*(115+Math.random()*70)));
  const y=Math.max(195,Math.min(1340,hero.y-55-Math.random()*70));
  scene.spot={x,y,shift:side*7};scene.until=now+450+Math.random()*350;
  scene.next=now+7300+Math.random()*5100;scene.steps=0;
  cue('breath');
 }
 function paint(ctx,now){
  if(!scene.spot||now>=scene.until||!portrait.complete||!portrait.naturalWidth)return;
  const remain=(scene.until-now)/800,alpha=Math.min(.6,.24+Math.abs(Math.sin(now*.027))*.2)*Math.min(1,remain*3);
  ctx.save();ctx.globalAlpha=alpha;
  ctx.filter='brightness(.57) contrast(1.22) drop-shadow(0 0 15px #a8c6dd33)';
  ctx.drawImage(portrait,scene.spot.x-57+scene.spot.shift*(1-remain),scene.spot.y-233,114,246);
  ctx.restore();
 }
 function panic(){
  const task=window.WillowmereLegacyEncounters.defenseQuestion();
  const values=[task.answer-1,task.answer,task.answer+1];
  for(let i=values.length-1;i>0;i--){
   const j=Math.floor(Math.random()*(i+1));[values[i],values[j]]=[values[j],values[i]];
  }
  const root=document.createElement('div');root.className='wm-listener-panic';root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-label','The Listener is pursuing you. Answer the math question to escape.');
  const card=document.createElement('section');card.className='wm-listener-panic-card';
  const face=document.createElement('img');face.className='wm-listener-panic-eyes';face.src=art;face.alt='';
  const label=document.createElement('p');label.className='wm-listener-panic-label';label.textContent='The Listener is coming';
  const heading=document.createElement('h2');heading.textContent='SEAL THE IRON LATCH';
  const description=document.createElement('p');description.textContent='A long hand is sliding between the shelves. Solve the subtraction to seal the latch!';
  const question=document.createElement('div');question.className='wm-listener-question';question.textContent=task.question;
  const answers=document.createElement('div');answers.className='wm-listener-answers';
  const bar=document.createElement('div');bar.className='wm-listener-timer';const fill=document.createElement('div');fill.className='wm-listener-timer-fill';bar.append(fill);
  const remaining=document.createElement('div');remaining.className='wm-listener-remaining';remaining.setAttribute('aria-live','off');
  card.append(face,label,heading,description,question,answers,bar,remaining);root.append(card);document.body.append(root);
  const maxTime=9000;let ended=false,elapsed=0,lastTick=performance.now();
  let interval=null,cleanup=null;
  function settle(success){
   const s=read();
   if(success&&!s.story.libraryListenerResolved){
    s.story.libraryListenerResolved=true;s.xp=(Number(s.xp)||0)+5;
    if(save(s)===false){
     question.textContent='THE LATCH IS SHUT';
     description.textContent='Could not save your escape.';remaining.textContent='';
     const retry=document.createElement('button');retry.type='button';retry.textContent='Try saving again';retry.style.gridColumn='1 / -1';
     retry.addEventListener('click',()=>settle(true));
     answers.replaceChildren(retry);retry.focus({preventScroll:true});
     return;
    }
   }else if(!success){
    s.story.libraryListenerResolved=true;save(s);
   }
   root.classList.add(success?'win':'fail');
   question.textContent=success?'THE LATCH SLAMS SHUT!':'IT IS THROUGH THE DOOR!';
   description.textContent=success?'You hear its claws scrape the other side.':'The shadow unfolds toward you. Draw your weapon!';
   answers.replaceChildren();
   cleanup=setTimeout(()=>{root.remove();scene.active=false;scene.done=true;if(success)onEscape?.();else onFight?.();},success?1050:750);
  }
  function finish(success){
   if(ended)return;ended=true;clearInterval(interval);fill.style.width='0%';
   settle(success);
  }
  for(const value of values){const button=document.createElement('button');button.textContent=String(value);button.addEventListener('click',()=>finish(value===task.answer));answers.append(button);}
  function tick(){if(ended)return;const now=performance.now();if(!document.hidden)elapsed+=Math.max(0,Math.min(250,now-lastTick));lastTick=now;const remainingMs=Math.max(0,maxTime-elapsed);fill.style.width=(remainingMs/maxTime*100)+'%';remaining.textContent=(remainingMs/1000).toFixed(1)+' seconds';if(remainingMs===0)finish(false);}
  interval=setInterval(tick,95);tick();
  root.querySelector('button')?.focus({preventScroll:true});
 }
 function ambush(){
  scene.active=true;scene.spot=null;onFreeze?.();
  window.WillowmereMoonScare.play({omen:'The footsteps are inside your head.'}).then(panic);
 }
 function update(now,canWalk){
  const dx=hero.x-last.x,dy=hero.y-last.y;
  last={x:hero.x,y:hero.y};
  if(scene.done||scene.active||!canWalk)return;
  const state=read();if(!state.story.libraryPageRead&&!state.story.libraryShadeDefeated)return;
  scene.steps+=Math.min(15,Math.hypot(dx,dy));
  if(now<scene.next||scene.steps<(scene.phase?85:45))return;
  if(scene.phase===0){glimpse(now);scene.phase=1;return;}
  if(scene.phase===1){
   scene.steps=0;scene.next=now+5300+Math.random()*5500;scene.phase=2;
   cue('slam');
   onWhisper?.('A heavy book slams somewhere behind you.');
   return;
  }
  if(scene.phase===2&&Math.random()<.42){scene.phase=3;ambush();return;}
  if(scene.phase===2){glimpse(now);scene.phase=3;return;}
  ambush();
 }
 function debug(){return {phase:scene.phase,active:scene.active,done:scene.done,steps:Math.round(scene.steps),visible:!!scene.spot&&performance.now()<scene.until};}
 return {update,paint,debug,art};
}
window.WillowmereListener={make};
})();
