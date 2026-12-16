/* Visual and input layer for the Dive route; the world alone commits loot. */
(function(root){
 'use strict';
 function open({practice,clapper,clam,onDone,onMarker,onWraith,audio=false}){
  const run=root.WillowmereCurrentDive.create({practice,clapper,clam});
  const panel=document.createElement('dialog');
  panel.className='wm-current-dive';
  panel.setAttribute('aria-label','Under the river');
  panel.innerHTML='<div class="wm-dive-world" aria-hidden="true"><div class="wm-dive-water"></div><div class="wm-dive-glint"></div><canvas class="wm-dive-silt"></canvas><div class="wm-dive-hero"></div><div class="wm-dive-light"></div></div>'+
   '<header class="wm-dive-top"><div class="wm-dive-air" aria-label="Breath"></div><button type="button" data-dive-surface>Surface now</button></header>'+
   '<div class="wm-dive-board"><div class="wm-dive-beat" aria-live="polite"></div><strong class="wm-dive-question"></strong><div class="wm-dive-answers"></div>'+
   '<div class="wm-dive-extra"></div><div class="wm-dive-feedback" role="status"></div></div>';
  const $=s=>panel.querySelector(s),air=$('.wm-dive-air'),answers=$('.wm-dive-answers'),extra=$('.wm-dive-extra');
  const heading=$('.wm-dive-beat'),question=$('.wm-dive-question'),feedback=$('.wm-dive-feedback');
  const surface=$('[data-dive-surface]'),dust=$('.wm-dive-silt'),ink=dust.getContext('2d'),hero=$('.wm-dive-hero');
  const still=!!root.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  let frame,last=null,ending,closed=false,current='init',stamp=-1,lastAir=-1,time=0,burst=0,pulse='',anim,audioCtx,quiet=false;
  let lastPaint=-Infinity, lastPaintPhase='',paintW=0,paintH=0,lastGlow='',lastBubbles=-1,lastAirState='';
  for(let i=0;i<6;i++)air.append(document.createElement('i'));
  function button(where,name,text,value){
   const b=document.createElement('button');b.type='button';b.dataset[name]=value;b.textContent=text;where.append(b);return b;
  }
  function detach(outcome){
   if(closed)return;
   if(outcome!=='surfaced'&&['descent','bed','ascent','practice'].includes(run.view().phase))run.leave();
   closed=true;cancelAnimationFrame(frame);clearTimeout(ending);anim?.cancel();
   document.removeEventListener('visibilitychange',visible);root.removeEventListener('pagehide',pageGone);
   audioCtx?.close().catch(()=>{});
   panel.close();panel.remove();
   if(outcome==='marker')onMarker?.();else if(outcome==='wraith')onWraith?.();
   else onDone({outcome,run:run.view()});
  }
  function pageGone(){
   // The final kick already succeeded. The remaining timer is just animation;
   // leaving during it must not turn a completed dive into an abandoned one.
   detach(run.view().phase==='surfaced'?'surfaced':'pagehide');
  }
  function plotAir(v){
   const level=v.air/v.maxAir, bubbles=Math.ceil(level*6);
   const glow=level.toFixed(3);
   if(lastGlow!==glow){lastGlow=glow;panel.style.setProperty('--air-v',glow);}
   const seconds=Math.ceil(v.air/1000);
   if(lastAir!==seconds){lastAir=seconds;panel.dataset.breath=seconds;}
   if(lastBubbles!==bubbles){
    lastBubbles=bubbles;
    air.setAttribute('aria-label',bubbles?bubbles+' of 6 breaths':'Out of breath');
    for(let i=0;i<6;i++)air.children[i].classList.toggle('empty',i>=bubbles);
   }
   const airState=level<.25?'low':'ok';
   if(lastAirState!==airState){lastAirState=airState;panel.dataset.air=airState;}
   if(level<.25&&!quiet&&['descent','bed','ascent'].includes(v.phase)){quiet=true;waterSound(true);}
  }
  function waterSound(low){
   if(!audio||document.hidden)return;
   const Audio=root.AudioContext||root.webkitAudioContext;
   if(!Audio)return;
   try{
    audioCtx??=new Audio();if(audioCtx.state!=='running')return;
    const t=audioCtx.currentTime,osc=audioCtx.createOscillator(),gain=audioCtx.createGain();
    osc.type='sine';osc.frequency.setValueAtTime(low?78:133,t);
    osc.frequency.exponentialRampToValueAtTime(low?41:63,t+(low?.55:.19));
    gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(low?.045:.015,t+.035);
    gain.gain.exponentialRampToValueAtTime(.0001,t+(low?.58:.22));
    osc.connect(gain).connect(audioCtx.destination);osc.start(t);osc.stop(t+(low?.59:.23));
   }catch(_){}
  }
  function render(force=false){
   const v=run.view(),phase=v.phase,newPhase=current!==phase;
   current=phase;panel.dataset.phase=current;
   panel.style.setProperty('--depth-v',(v.depth/100).toFixed(4));
   panel.dataset.glint=String(v.canTakeClapper||(!v.reachedBed&&v.depth>58));
   plotAir(v);
   const hasFind=v.loot.clapper||v.loot.clam;
   const bedLine=v.canTakeClapper?'Lift the clapper.':v.canTakeClam?'Take a clam, or swim up.':hasFind?'Answer to swim up and keep your finds.':'You reached the steps. Swim up.';
   const line=({practice:'Try one kick.',descent:v.depth>=49?'Dive to the glint.':'Kick past the roots.',bed:bedLine,ascent:hasFind?'Answer to swim up with your finds.':'Kick toward the light.',drowned:'Out of breath. Back on the bank.',surfaced:'You broke the surface.'})[phase];
   if(line&&heading.textContent!==line)heading.textContent=line;
   surface.hidden=!['practice','descent','bed','ascent'].includes(phase);
   surface.textContent=phase==='ascent'?(hasFind?'Quit & lose finds':'Leave dive'):phase==='bed'?'Swim up':'Surface now';
   if(force||newPhase||stamp!==v.question?.serial){
    stamp=v.question?.serial;
    question.textContent=v.question?.text||'';question.hidden=!v.question;
    answers.replaceChildren();
    if(v.question)for(const n of v.question.options)button(answers,'diveAnswer',''+n,''+n);
    if(phase==='drowned'){button(answers,'diveRetry','Try again','yes');button(answers,'diveLeave','Back to village','yes');}
   }
   if(force||newPhase||phase==='bed'){
    extra.replaceChildren();
    if(phase==='bed'){
     if(v.canTakeClapper)button(extra,'diveTake','Lift the clapper','clapper');
     if(v.canTakeClam)button(extra,'diveTake','Gather a river clam','clam');
    }
    if(phase==='practice'||(phase==='descent'&&v.depth===0)){
     if(onMarker)button(extra,'diveMarker','Ferryman’s marker','yes');
     if(onWraith)button(extra,'diveWraith','Deep water · optional','yes');
    }
   }
   return v;
  }
  function response(event,keyboard=false){
   if(!event)return;
   const v=render(true);
   pulse=event;burst=time;
   if(['kick','glide','steady','bed','slip','surfaced'].includes(event))waterSound(false);
   feedback.textContent=({kick:'Strong kick',glide:'Glide!',steady:'Keep going',slip:'The current pulls you back.', 'practice-miss':'Try that kick again.'})[event]||'';
   if(!still&&hero.animate&&['kick','glide','steady','slip','bed'].includes(event)){
    anim?.cancel();
    const y=event==='slip'?17:event==='glide'?-27:event==='steady'?-10:-17;
    anim=hero.animate([{translate:'0 0'},{translate:'0 '+y+'px',rotate:event==='slip'?'8deg':'-8deg'},{translate:'0 0'}],
     {duration:event==='glide'?650:430,easing:'ease-out'});
   }
   if(event==='left'){detach('left');return;}
   if(event==='surfaced'){ending=root.setTimeout(()=>detach('surfaced'),still?550:1300);return;}
   if(keyboard||v.phase==='drowned'||v.phase==='bed')(answers.querySelector('button')||extra.querySelector('button')||surface).focus();
  }
  function draw(v){
   if(!ink)return;
   const w=dust.clientWidth,h=dust.clientHeight;if(!w||!h)return;
   const d=Math.min(1.5,root.devicePixelRatio||1);
   const pixelW=Math.round(w*d),pixelH=Math.round(h*d);
   const resized=pixelW!==paintW||pixelH!==paintH;
   const phaseChanged=lastPaintPhase!==v.phase;
   // Particle paint is independent of the full-speed input and breath clock.
   // In reduced motion, the field is a still image between phases or resizes.
   if(!resized&&!phaseChanged&&(still||time+2<lastPaint+1000/30))return;
   lastPaint=time;lastPaintPhase=v.phase;paintW=pixelW;paintH=pixelH;
   if(dust.width!==pixelW||dust.height!==pixelH){dust.width=pixelW;dust.height=pixelH;}
   ink.setTransform(d,0,0,d,0,0);ink.clearRect(0,0,w,h);
   const t=still?.41:time*.00034, fast=v.phase==='ascent'?1.8:1;
   const wave=still?0:Math.max(0,1-(time-burst)/740);
   for(let i=0;i<40;i++){
    const s=(i*.6180339)%1, l=(s+t*(.36+(i%7)*.09)*fast)%1;
    const x=w*((i*.38623)%1)+Math.sin(l*5+i)*w*.021;
    const y=h*(1-l), size=(.35+(i%5)*.25)*(i%11===0?1.9:1);
    const opacity=Math.sin(Math.PI*l)*(.12+(i%6)*.032);
    ink.beginPath();ink.ellipse(x,y,size,size*(i%7===0?1.36:.85),0,0,Math.PI*2);
    if(i%7===0){ink.lineWidth=.55;ink.strokeStyle='rgba(174,224,210,'+opacity+')';ink.stroke();}
    else{ink.fillStyle='rgba(223,229,193,'+opacity+')';ink.fill();}
   }
   if(wave&&['kick','glide','steady','bed','surfaced','slip'].includes(pulse)){
    const reach=(1-wave)*(pulse==='glide'?1.7:1);
    for(let i=0;i<21;i++){
     const side=i%2?1:-1, p=(i*.619)%1;
     const x=w*(.5+side*p*(.06+reach*.22));
     const y=h*(.62-reach*(.04+p*.22))+(i%3)*4;
     ink.beginPath();ink.arc(x,y,1.1+p*1.8,0,Math.PI*2);
     ink.lineWidth=.65;ink.strokeStyle='rgba(191,230,215,'+(wave*(.14+p*.38))+')';ink.stroke();
    }
   }
  }
  function visible(){last=null;if(document.hidden)anim?.pause();else if(anim?.playState==='paused')anim.play();}
  function tick(now){
   if(closed)return;
   if(!document.hidden){
    const diff=last===null?0:now-last;time+=diff;
    const change=run.tick(diff);if(change)response(change);
    const v=run.view();plotAir(v);draw(v);last=now;
   }else last=null;
   frame=requestAnimationFrame(tick);
  }
  panel.addEventListener('click',e=>{
   const b=e.target.closest('button');if(!b||closed)return;
   const d=b.dataset,keyboard=e.detail===0;
   if(d.diveSurface!==undefined){
    response(run.view().phase==='ascent'?run.leave():run.ascend(),keyboard);
   }else if(d.diveAnswer!==undefined){response(run.answer(+d.diveAnswer),keyboard);}
   else if(d.diveTake){if(run.collect(d.diveTake)){render(true);(extra.querySelector('button')||surface).focus();}}
   else if(d.diveRetry){if(run.retry()){quiet=false;feedback.textContent='';render(true);answers.firstElementChild?.focus();}}
   else if(d.diveLeave){detach('left');}
   else if(d.diveMarker){detach('marker');}
   else if(d.diveWraith){detach('wraith');}
  });
  panel.addEventListener('cancel',event=>{event.preventDefault();if(run.view().phase!=='surfaced')detach('left');});
  document.body.append(panel);render(true);panel.showModal();
  document.addEventListener('visibilitychange',visible);root.addEventListener('pagehide',pageGone);
  frame=requestAnimationFrame(tick);
  return {cancel:()=>detach('left')};
 }
 root.WillowmereCurrentDiveView=Object.freeze({open});
})(window);
