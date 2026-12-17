
/* village-2d/current-dive.js */
/* Timed freshwater dive; no world, inventory, or save access. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.WillowmereCurrentDive=api;
})(typeof globalThis==='undefined'?globalThis:this,function(){
 'use strict';
 const maxAir=36000, fastAt=3700, maximumDepth=100, riseGoal=2.85;
 const down=[
  [7,'×',8],[9,'×',8],[26,'+',17],[59,'−',24],[8,'×',6],[9,'×',7],
  [28,'+',36],[75,'−',28],[7,'×',6],[8,'×',8],[37,'+',26],[62,'−',27]
 ];
 const up=[[9,'×',6],[46,'+',27],[81,'−',36],[8,'×',7],[38,'+',29],[73,'−',28]];
 const end=new Set(['surfaced','drowned','left']);
 const clamp=(value,lo,hi)=>Math.min(hi,Math.max(lo,value));
 function create({random=Math.random,practice=true,clapper=false,clam=true}={}){
  let phase,air,depth,rise,reachedBed,clock,streak,elapsed,step,held,prompt,downDeck,upDeck;
  function shuffle(sequence){
   const pool=sequence.slice();
   for(let i=pool.length-1;i>0;i--){
    const j=clamp(Math.floor(random()*(i+1)),0,i);
    [pool[i],pool[j]]=[pool[j],pool[i]];
   }
   return pool;
  }
  function next(){
   clock=0;
   if(!['practice','descent','ascent'].includes(phase)){prompt=null;return;}
   let fact=[7,'×',6];
   if(phase==='descent'){if(!downDeck.length)downDeck=shuffle(down);fact=downDeck.shift();}
   if(phase==='ascent'){if(!upDeck.length)upDeck=shuffle(up);fact=upDeck.shift();}
   const [a,op,b]=fact;
   const answer=op==='×'?a*b:op==='+'?a+b:a-b;
   const errors=op==='×'?[a,b]:[1,10,2];
   const decoys=shuffle([...new Set(errors.flatMap(n=>[answer-n,answer+n]))]).slice(0,2);
   prompt={text:a+' '+op+' '+b,answer,options:shuffle([answer,...decoys]),serial:++step};
  }
  function begin(lesson){
   phase=lesson?'practice':'descent';air=maxAir;depth=0;rise=0;reachedBed=false;
   clock=0;streak=0;elapsed=0;step=0;held={clapper:false,clam:false};downDeck=[];upDeck=[];next();
  }
  function drown(){phase='drowned';air=0;held={clapper:false,clam:false};next();return 'drowned';}
  function tick(ms,visible=true){
   if(!visible||!Number.isFinite(ms)||ms<=0||!['descent','bed','ascent'].includes(phase))return null;
   elapsed+=ms;clock+=ms;air=Math.max(0,air-ms*(phase==='bed'?.7:1));
   return air===0?drown():null;
  }
  function answer(value){
   if(!prompt?.options.includes(value))return null;
   if(phase==='practice'){
    if(value!==prompt.answer)return 'practice-miss';
    phase='descent';next();return 'practice';
   }
   if(value!==prompt.answer){
    streak=0;air=Math.max(0,air-4600);
    if(!air)return drown();
    if(phase==='descent')depth=Math.max(0,depth-10);
    if(phase==='ascent')rise=Math.max(0,rise-.42);
    next();return 'slip';
   }
   const quick=clock<=fastAt;
   streak=quick?streak+1:0;
   if(phase==='descent'){
    depth=Math.min(maximumDepth, depth+(quick?25:20)+(streak>=2?3:0));
    if(depth>=maximumDepth){phase='bed';reachedBed=true;next();return 'bed';}
   }else{
    rise+=quick?1.5:1;
    if(rise>=riseGoal){phase='surfaced';rise=riseGoal;next();return 'surfaced';}
   }
   next();return streak>=2?'glide':quick?'kick':'steady';
  }
  function collect(item){
   if(phase!=='bed'||!((item==='clapper'&&clapper)||(item==='clam'&&clam))||held[item])return false;
   held={...held,[item]:true};return true;
  }
  function ascend(){
   if(phase==='practice'||(phase==='descent'&&depth===0))return leave();
   if(phase!=='descent'&&phase!=='bed')return null;
   phase='ascent';rise=Math.max(0,(1-depth/maximumDepth)*riseGoal*.73);
   streak=0;next();return 'ascent';
  }
  function leave(){
   if(end.has(phase))return null;
   held={clapper:false,clam:false};phase='left';next();return 'left';
  }
  function retry(){
   if(phase!=='drowned')return false;
   begin(false);return true;
  }
  function view(){
   const level=phase==='ascent'||phase==='surfaced'?depth*(1-rise/riseGoal):depth;
   return {phase,air,maxAir,depth:level,streak,elapsed,reachedBed,loot:{...held},
    canTakeClam:phase==='bed'&&clam&&!held.clam,canTakeClapper:phase==='bed'&&clapper&&!held.clapper,
    question:prompt&&{text:prompt.text,serial:prompt.serial,options:[...prompt.options]}};
  }
  begin(practice);return {view,tick,answer,collect,ascend,leave,retry};
 }
 return {create,maxAir};
});

;

/* village-2d/current-dive-view.js */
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

;

/* village-2d/river-wraith.js */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.WillowmereWraith=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const maxBreath=3;
  const pools=[
    [[7,8],[8,9],[9,7],[8,6],[9,9],[7,7]],
    [[83,47],[72,38],[65,29],[94,58],[81,36],[76,48]]
  ];
  const pick=(n,random)=>Math.max(0,Math.min(n-1,Math.floor(random()*n)));
  function makeQuestion(round,random){
    const [a,b]=pools[round][pick(pools[round].length,random)];
    const answer=round===0?a*b:a-b;
    const swapped=answer+2*(b%10-a%10);
    const distractors=round===0?[answer-a,answer+b]:[answer+10,swapped===answer+10?answer-1:swapped];
    const choices=[answer,...distractors];
    for(let n=choices.length-1;n>0;n--){
      const k=pick(n+1,random);[choices[n],choices[k]]=[choices[k],choices[n]];
    }
    return {prompt:a+(round===0?' × ':' − ')+b,answer,choices};
  }
  function begin(random=Math.random){
    return {round:0,breath:maxBreath,end:null,questions:pools.map((_,round)=>makeQuestion(round,random))};
  }
  const question=fight=>fight.questions[fight.round];
  function act(fight,choice){
    if(!fight||fight.end)return fight;
    if(choice==='surface')return {...fight,end:'retreat'};
    const q=question(fight);
    if(!q?.choices.includes(choice))return fight;
    if(choice===q.answer){
      const round=fight.round+1;
      return {...fight,round,end:round===fight.questions.length?'won':null};
    }
    const breath=fight.breath-1;
    return {...fight,breath,end:breath?null:'air'};
  }
  return {maxBreath,question,begin,act};
});

;

/* village-2d/third-step-quest.js */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.WillowmereThirdStep=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const rewardGold=4;
 function stage(save){
   if(!save?.story?.gardenRootsComplete||save.testKit)return 'locked';
   const value=save.story.thirdStepRecovery;
   return ['looking','found','returned'].includes(value)?value:'offer';
 }
 function advance(save,action,run){
   const current=stage(save);
   if(action==='accept'&&current==='offer'){save.story.thirdStepRecovery='looking';return true;}
   if(action==='land'&&current==='looking'&&save.story.riverDiveLearned===true&&run?.clapper===true&&run.level?.reachedBed===true&&run.level?.end==='surface'){
     save.story.thirdStepRecovery='found';return true;
   }
   if(action==='return'&&current==='found'){
     save.story.thirdStepRecovery='returned';
     const amount=Number(save.gold);
     save.gold=(Number.isFinite(amount)?Math.max(0,Math.floor(amount)):0)+rewardGold;
     return true;
   }
   return false;
 }
 function hint(save){
   switch(stage(save)){
     case 'offer':return 'At the east riverbank, tap Dive and read the ferryman’s marker.';
     case 'looking':return save.story.riverDiveLearned?'Dive to the third step and lift the brass clapper.':'Practice Dive at the east riverbank first. Reach the glint, then surface.';
     case 'found':return 'At the east riverbank, tap Dive and return the clapper to the marker.';
     default:return '';
   }
 }
 return {stage,advance,hint,rewardGold};
});

;

/* assets/river-fishing.js */
(function(root,factory){
  const node=typeof module==='object'&&module.exports;
  const api=factory(node?require('./willowmere-inventory.js'):root.WillowmereInventory);
  if(node)module.exports=api;
  else root.WillowmereFishing=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(inventory){
  'use strict';
  const spot=Object.freeze({x:1301,y:574,radius:25});
  const shoals=[
    // Keep the same readable 4 → 6 → 7 progression, but each cast should
    // demand fresh arithmetic rather than repeat the three starter numbers.
    {table:4,good:[12,16,20,24,28,32,36],other:[13,18,22,27,30,33,35,38]},
    {table:6,good:[24,30,36,42,48,54],other:[27,33,39,45,51,55,56]},
    {table:7,good:[28,35,42,49,56,63],other:[29,36,45,48,54,62,64]}
  ];
  const finds=Object.freeze({
    boot:Object.freeze({id:'boot',title:'A waterlogged boot!',label:'Waterlogged boot',item:'riverBoot'}),
    perch:Object.freeze({id:'perch',title:'A river perch!',label:'River perch'}),
    pearl:Object.freeze({id:'pearl',title:'A river pearl!',label:'River pearl',item:'riverPearl'})
  });
  function available(save){return !!save&&!save.testKit;}
  function at(hero,save,reachable){return available(save)&&Math.hypot(hero.x-spot.x,hero.y-spot.y)<=spot.radius&&reachable(spot);}
  function shuffle(values,random){
    const list=values.slice();
    for(let i=list.length-1;i>0;i--){
      const j=Math.floor(random()*(i+1));
      [list[i],list[j]]=[list[j],list[i]];
    }
    return list;
  }
  function fillWave(run){
    const {table,good,other}=shoals[run.wave];
    run.table=table;
    run.bubbles=shuffle([...shuffle(good,run.random).slice(0,3),...shuffle(other,run.random).slice(0,3)],run.random);
    run.popped=new Set();
  }
  function cast(random=Math.random){
    const run={stage:'water',wave:0,progress:.23,random};
    fillWave(run);
    return run;
  }
  function advance(run,seconds){
    if(run.stage==='water'&&Number.isFinite(seconds)&&seconds>0){
      run.progress=Math.max(0,run.progress-seconds*(run.wave===0?.005:.011));
      if(run.progress===0)run.stage='escaped';
    }
    return run.stage;
  }
  function pop(run,wave,value){
    if(run.stage!=='water'||run.wave!==wave||!run.bubbles.includes(value)||run.popped.has(value))return 'unavailable';
    run.popped.add(value);
    if(value%run.table!==0){
      run.progress=Math.max(0,run.progress-.045);
      if(run.progress===0)run.stage='escaped';
      return 'slip';
    }
    run.progress+=.078;
    if(run.bubbles.some(n=>n%run.table===0&&!run.popped.has(n)))return 'pull';
    if(run.wave===shoals.length-1){run.stage='landing';return 'landing';}
    run.wave++;
    fillWave(run);
    return 'wave';
  }
  function finishLanding(run){
    if(run.stage!=='landing')return false;
    run.stage='bank';return true;
  }
  function roll(run,random=Math.random){
    if(run.stage!=='bank')return false;
    run.die=Math.min(20,Math.max(1,1+Math.floor(random()*20)));
    run.prize=finds[run.die<=4?'boot':run.die>=19?'pearl':'perch'];
    run.stage='reveal';return true;
  }
  function land(save,run){
    if(!available(save)||run?.stage!=='reveal'||!Object.values(finds).includes(run.prize))return false;
    if(run.prize.id==='perch'){if(!inventory.changePerch(save,1))return false;}
    else save.inventory={...save.inventory,[run.prize.item]:true};
    if(run.die>=16&&run.die<=18)inventory.changeIngredient(save,'riverSalmon',1);
    run.stage='done';return true;
  }
  function canGift(save){
    return !!save?.story?.healerCatFreed&&!save.testKit&&!save.story.mothFishGift&&inventory.perchCount(save)>0;
  }
  function giveFish(save){
    if(!canGift(save)||!inventory.changePerch(save,-1))return false;
    save.story.mothFishGift=true;return true;
  }
  return {spot,at,roundCount:shoals.length,count:inventory.perchCount,cast,advance,pop,finishLanding,roll,land,canGift,giveFish,thankYou:'Moth purrs so loudly his whiskers shake. He leaves the tail on your boot.'};
});

;

/* village-2d/river-relic-die.js */
/* Paint the original skill-check relic on an actual rotating icosahedron.
   Directional lighting on the reused painted triangles avoids a flat
   turntable and an abrupt flip to a different sprite. */
(function(root){
  'use strict';
  const art=new Image();
  art.src='/assets/carved-d20-still.webp';
  const phi=(1+Math.sqrt(5))/2;
  const points=[[-1,phi,0],[1,phi,0],[-1,-phi,0],[1,-phi,0],[0,-1,phi],[0,1,phi],[0,-1,-phi],[0,1,-phi],[phi,0,-1],[phi,0,1],[-phi,0,-1],[-phi,0,1]];
  const mesh=[[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],[3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]];
  const samples=[[[91,94],[230,96],[160,212]],[[227,99],[254,208],[163,213]],[[91,99],[160,212],[64,208]],[[159,48],[226,92],[94,91]],[[163,221],[248,212],[161,270]]];
  const silhouette=[[155,40],[169,39],[255,97],[264,110],[264,208],[255,219],[168,280],[157,282],[66,219],[60,207],[60,109],[67,99]];
  const clamp=(x,min,max)=>Math.min(max,Math.max(min,x));
  function rotate([x,y,z],a,b,c){
    let s=Math.sin(a),m=Math.cos(a);[y,z]=[y*m-z*s,y*s+z*m];
    s=Math.sin(b);m=Math.cos(b);[x,z]=[x*m+z*s,z*m-x*s];
    s=Math.sin(c);m=Math.cos(c);return [x*m-y*s,x*s+y*m,z];
  }
  function poly(ctx,pts){
    ctx.beginPath();ctx.moveTo(...pts[0].slice(0,2));
    for(const [x,y] of pts.slice(1))ctx.lineTo(x,y);
    ctx.closePath();
  }
  function texture(ctx,src,dst){
    const [[x0,y0],[x1,y1],[x2,y2]]=src;
    const [[u0,v0],[u1,v1],[u2,v2]]=dst;
    const det=(x1-x0)*(y2-y0)-(x2-x0)*(y1-y0);
    const a=((u1-u0)*(y2-y0)-(u2-u0)*(y1-y0))/det;
    const b=((v1-v0)*(y2-y0)-(v2-v0)*(y1-y0))/det;
    const c=((x1-x0)*(u2-u0)-(x2-x0)*(u1-u0))/det;
    const d=((x1-x0)*(v2-v0)-(x2-x0)*(v1-v0))/det;
    ctx.save();ctx.transform(a,b,c,d,u0-a*x0-c*y0,v0-b*x0-d*y0);ctx.drawImage(art,0,0,320,320);ctx.restore();
  }
  function frame(ctx,t){
    ctx.clearRect(0,0,320,320);
    const glide=1-Math.pow(1-t,3), churn=(1-Math.pow(1-t,2.25));
    const bounce=(1-t)*42*Math.abs(Math.sin(3.6*Math.PI*t));
    const cx=77+83*glide,cy=160-bounce;
    const actual=art.complete&&art.naturalWidth>0;
    const dissolve=actual?clamp((t-.88)/.12,0,1):0;
    const shadow=ctx.createRadialGradient(cx,262,7,cx,262,89);
    shadow.addColorStop(0,'#02050a89');shadow.addColorStop(1,'#02050a00');
    ctx.save();ctx.translate(cx,262);ctx.scale(1,.24);ctx.translate(-cx,-262);ctx.fillStyle=shadow;
    ctx.fillRect(cx-91,172,182,180);ctx.restore();
    if(dissolve<1){
      ctx.save();ctx.globalAlpha=1-dissolve;
      const a=.38+churn*Math.PI*4.5,b=.24+churn*Math.PI*5.4,c=-.45+churn*Math.PI*2.9;
      const p=points.map(v=>rotate(v,a,b,c));
      const xy=p.map(([x,y,z])=>[cx+x*60/(1-z*.04),cy+y*60/(1-z*.04)]);
      const visible=mesh.map((f,id)=>{
        const [a,b,c]=f.map(i=>p[i]);
        const [ux,uy,uz]=b.map((v,i)=>v-a[i]),[vx,vy,vz]=c.map((v,i)=>v-a[i]);
        const n=[uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx];
        return {f,id,n,z:(a[2]+b[2]+c[2])/3};
      }).filter(x=>x.n[2]>.0001).sort((a,b)=>a.z-b.z);
      for(const {f,id,n} of visible){
        const dest=f.map(i=>xy[i]);
        ctx.save();poly(ctx,dest);ctx.fillStyle='#5b4233';ctx.fill();ctx.clip();
        if(actual)texture(ctx,samples[id%samples.length],dest);
        const light=clamp(.80+(-.32*n[0]-.57*n[1]+.26*n[2])/4,.48,1);
        ctx.fillStyle='rgba(6,9,20,'+(1-light)+')';ctx.fillRect(0,0,320,320);ctx.restore();
        poly(ctx,dest);ctx.strokeStyle='rgba(154,120,85,'+(.18+light*.42)+')';ctx.lineWidth=1.35;ctx.stroke();
      }
      ctx.restore();
    }
    if(dissolve){
      ctx.save();ctx.globalAlpha=dissolve;poly(ctx,silhouette);ctx.clip();ctx.drawImage(art,0,0,320,320);ctx.restore();
    }
  }
  function play(canvas,active,done,reduced=false){
    const ctx=canvas?.getContext?.('2d');
    if(!ctx)return false;
    const ms=reduced?0:1450;
    let start;
    function render(now){
      if(!active())return;
      if(start===undefined)start=now;
      const t=ms?Math.min(1,(now-start)/ms):1;
      frame(ctx,t);
      if(t<1)requestAnimationFrame(render);else done();
    }
    requestAnimationFrame(render);return true;
  }
  root.WillowmereRiverDie=Object.freeze({play,frame});
})(window);

;

/* village-2d/fishing-water.js */
// The river is painted once by CSS. Draw only moving tackle and broken surface light here.
(function(root){
  'use strict';
  const tau=Math.PI*2,clamp=v=>Math.max(0,Math.min(1,v));
  function surface(canvas){
    const ctx=canvas.getContext('2d');
    const pulses=[];
    let width=1,height=1;
    function resize(){
      width=canvas.clientWidth;height=canvas.clientHeight;
      const scale=Math.min(window.devicePixelRatio||1,2);
      canvas.width=Math.round(width*scale);canvas.height=Math.round(height*scale);
      ctx.setTransform(scale,0,0,scale,0,0);
    }
    const observer=new ResizeObserver(resize);
    observer.observe(canvas);resize();
    function stroke(color,thickness,draw){
      ctx.strokeStyle=color;ctx.lineWidth=thickness;ctx.beginPath();draw();ctx.stroke();
    }
    function ellipse(x,y,rx,ry,from,to,color,thick=1){
      stroke(color,thick,()=>ctx.ellipse(x,y,rx,ry,0,from,to));
    }
    function splash(x,y,good,scale=1){
      pulses.push({x,y,good,scale,age:0});
    }
    function spray(dt,reduced){
      for(let i=pulses.length-1;i>=0;i--){
        const p=pulses[i];p.age+=dt;
        const t=p.age/.72;
        if(t>=1){pulses.splice(i,1);continue;}
        const x=p.x*width,y=p.y*height,r=(9+25*t)*p.scale;
        ctx.globalAlpha=(1-t)*(p.good?.85:.58);
        ellipse(x,y,r,r*.30,-.55,2.55,'#d9d6b9',1.4);
        ellipse(x,y,r,r*.30,3.25,5.35,'#a4b9b6',1);
        if(!reduced){
          for(let j=0;j<(p.good?9:4);j++){
            const a=j*2.4+p.x*9,spread=(12+3*(j%4))*p.scale*t;
            const px=x+Math.cos(a)*spread,py=y+Math.sin(a)*spread*.35-(13+j%3*5)*4*t*(1-t)*p.scale;
            ellipse(px,py,1.15,1.9,0,tau,'#dfdfc9',1);
          }
        }
        ctx.globalAlpha=1;
      }
    }
    function wake(x,y,depth,time,strength){
      ctx.save();ctx.translate(x,y);
      const size=(.6+depth)*Math.min(width/320,1.35);
      ctx.scale(size,size);
      for(let i=0;i<4;i++){
        const t=(time*.43+i/4)%1,r=9+t*(19+6*strength);
        ctx.globalAlpha=(1-t)*(.65+strength*.15);
        ellipse(0,-4*t,r,r*.24,.20,2.75,'#c2c8b2',1.5);
        ellipse(0,-4*t,r*1.06,r*.27,3.32,5.93,'#b9cdd0',.9);
      }
      // A pair of torn, converging crests follows the float toward shore.
      for(let side of [-1,1]){
        stroke('#bed0c455',1.2,()=>{ctx.moveTo(side*3,1);ctx.quadraticCurveTo(side*10,-2,side*(17+strength*6),-11);});
      }
      ctx.restore();
    }
    function rodAndLine(x,y,depth,impulse,clock,active){
      const w=width,h=height;
      const tx=w*(.40+.09*depth-.034*impulse),ty=h*(.355+.10*depth-.059*impulse)+Math.sin(clock*1.7)*1.3;
      const bx=w*1.035,by=h*.99;
      const cx=w*.65,cy=h*(.345+.08*depth-.085*impulse);
      function point(t){
        const u=1-t;
        return [u*u*bx+2*u*t*cx+t*t*tx,u*u*by+2*u*t*cy+t*t*ty];
      }
      if(active){
        stroke('rgba(239,225,189,.74)',.9,()=>{ctx.moveTo(tx,ty);ctx.quadraticCurveTo((tx+x)/2+6,(ty+y)/2+6-5*impulse,x,y);});
      }
      ctx.lineCap='round';
      const sections=24;
      for(let i=0;i<sections;i++){
        const t=i/sections,[a,b]=point(t),[c,d]=point((i+1)/sections);
        const radius=(1-t)**1.45*(w*.022)+.65;
        stroke('#382c22',radius+1.2,()=>{ctx.moveTo(a,b);ctx.lineTo(c,d);});
        stroke(i%5===0?'#9c7f53':'#927650',radius*.73+.15,()=>{ctx.moveTo(a-1,b);ctx.lineTo(c-.55,d);});
        stroke('#d5b88a99',Math.max(.45,radius*.15),()=>{ctx.moveTo(a-radius*.22,b);ctx.lineTo(c-radius*.2,d);});
      }
      for(const t of [.10,.13,.16,.19,.22,.25,.46,.68,.87]){
        const [a,b]=point(t),r=(1-t)*w*.011+.7;
        stroke('#3e342b',t<.3?2.6:1.7,()=>{ctx.moveTo(a-r,b+r*.43);ctx.lineTo(a+r,b-r*.43);});
      }
      ctx.lineCap='butt';
    }
    function float(x,y,depth,tilt){
      ctx.save();ctx.translate(x,y);ctx.rotate(tilt);
      const s=.7+.42*depth;
      ctx.scale(s,s);
      ctx.fillStyle='#ddd2a8';ctx.fillRect(-.85,-16,1.6,6);
      const cork=ctx.createLinearGradient(-4,0,4,0);
      cork.addColorStop(0,'#572e26');cork.addColorStop(.35,'#bd7249');cork.addColorStop(.65,'#d79b68');cork.addColorStop(1,'#724a36');
      ctx.fillStyle=cork;ctx.beginPath();ctx.ellipse(0,-5,4.3,8,0,0,tau);ctx.fill();
      ctx.fillStyle='#ddcfac';ctx.fillRect(-3.75,-3.5,7.5,2.2);
      ctx.restore();
    }
    function draw({progress,time,dt,tug,landing,banked,escaped,reduced,load,landingFrom}){
      ctx.clearRect(0,0,width,height);
      const depth=clamp(progress),clock=reduced?0:time;
      // The line stays at the cork until the hoop reaches it, then follows the pocket.
      const hook=load||(landing>0?landingFrom:null);
      const x=hook?hook.x:.56+.12*(.45-depth)+.009*Math.sin(clock*.86);
      const y=hook?hook.y:.39+depth*.42+.0025*Math.cos(clock*2);
      const wet=!escaped&&!banked&&landing<.37;
      // The load is still indistinct below the surface and inside the wet mesh.
      if(!escaped){
        const shadowX=load?load.x*width:x*width,shadowY=load?load.y*height:y*height+4;
        ctx.save();ctx.translate(shadowX,shadowY);ctx.rotate(-.17);ctx.scale(1,.38);
        const size=(load?24:10+depth*14)*Math.min(width/330,1.3);
        const shade=ctx.createRadialGradient(0,0,1,0,0,size);
        shade.addColorStop(0,load?'#1d231cf0':'#101c21b8');
        shade.addColorStop(.6,load?'#34332adc':'#13252aa1');shade.addColorStop(1,'#15232700');
        ctx.fillStyle=shade;ctx.fillRect(-size,-size,size*2,size*2);
        ctx.restore();
      }
      if(wet)wake(x*width,y*height,depth,clock,Math.max(0,tug));
      rodAndLine(x*width,y*height,depth,tug,clock,!escaped&&!banked);
      if(wet)float(x*width,y*height,depth,.16*Math.sin(clock*2.2)-.48*tug);
      spray(dt,reduced);
      return {x,y};
    }
    return {draw,splash,clear:()=>{pulses.length=0;},destroy:()=>observer.disconnect()};
  }
  root.WillowmereFishingWater={surface};
})(window);

;

/* village-2d/fishing-scene.js */
(function(root){
  'use strict';
  const fishing=root.WillowmereFishing;
  const tallSlots=[[24,43],[72,46],[33,58],[81,62],[20,73],[64,78]];
  const wideSlots=[[17,45],[47,42],[78,46],[26,70],[55,72],[85,70]];
  const clamp=n=>Math.max(0,Math.min(1,n));
  function prizeArt(prize){
    if(prize==='boot')return '<svg viewBox="0 0 42 42"><path d="M12 5Q18 3 25 7L24 20Q24 24 31 26L38 28Q41 30 38 36Q22 40 8 35L7 30Q9 18 12 5Z" fill="#322c26" stroke="#846950"/><path d="M12 5q5 5 13 2m-15 12q6 1 13-1m-14 5 10 1m1 9 17-3" fill="none" stroke="#ac9172" opacity=".66"/><path d="M8 34q15 6 30 1" fill="none" stroke="#150f0e" stroke-width="2.5"/></svg>';
    if(prize==='pearl')return '<svg viewBox="0 0 42 42"><defs><radialGradient id="river-pearl-shine" cx=".32" cy=".27"><stop stop-color="#ffeed1"/><stop offset=".46" stop-color="#cdd8cb"/><stop offset="1" stop-color="#687c81"/></radialGradient></defs><ellipse cx="21" cy="23" rx="9" ry="8.4" fill="url(#river-pearl-shine)" stroke="#cad4be"/><path d="M16 18l-4-5m12 4 2-5m-11 12-6 2" stroke="#e2e5c3" stroke-width=".85" opacity=".7"/></svg>';
    return '';
  }
  function mount({scene,closeButton,valid,read,write}){
    scene.innerHTML='<canvas class="fish-surface" aria-hidden="true"></canvas>'+
      '<h2 class="fish-heading" id="fish-rule" aria-live="polite"></h2><p class="fish-slip" role="status"></p>'+
      '<div class="fish-field" role="group" aria-labelledby="fish-rule"></div>'+
      '<img class="fish-net" src="./fishing-landing-net.svg" alt="" hidden>'+
      '<div class="fish-prize" hidden></div><canvas class="fish-die" width="320" height="320" hidden aria-hidden="true"></canvas>'+
      '<div class="fish-footer" hidden><p class="fish-detail" role="status"></p><button class="fish-action" type="button"></button></div>';
    const get=selector=>scene.querySelector(selector);
    const water=root.WillowmereFishingWater.surface(get('.fish-surface'));
    const heading=get('.fish-heading'),field=get('.fish-field'),net=get('.fish-net'),prize=get('.fish-prize'),slip=get('.fish-slip');
    const die=get('.fish-die'),dieContext=die.getContext('2d');
    const footer=get('.fish-footer'),detail=get('.fish-detail'),action=get('.fish-action');
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    const dialog=scene.closest('[role="dialog"]'),oldTitle=dialog.getAttribute('aria-label'),oldClose=closeButton.getAttribute('aria-label');
    dialog.setAttribute('aria-label','Fishing');closeButton.setAttribute('aria-label','Put down the rod');
    let run,frameId,previous=null,time=0,smoothed=0,tug=0,landing=0,rollTime=0,slipTimer;
    let bob={x:.56,y:.49},landingFrom=bob,load=null,rolling=false,saveFailed=false,alreadyFound=false;
    function layout(){
      const slots=scene.clientHeight<540?wideSlots:tallSlots;
      [...field.children].forEach((b,i)=>{
        const [x,y]=slots[i];
        b.style.setProperty('--x',(run.wave===1?100-x:x)+'%');
        b.style.setProperty('--y',y+'%');
      });
    }
    function clearSlip(){
      clearTimeout(slipTimer);slip.textContent='';
    }
    function showProgress(){
      const targets=run.bubbles.filter(n=>n%run.table===0);
      const found=targets.filter(n=>run.popped.has(n)).length;
      slip.textContent='Round '+(run.wave+1)+' of '+fishing.roundCount+' · '+found+'/'+targets.length+' found';
    }
    function wave(){
      clearSlip();showProgress();
      heading.textContent='Pop multiples of '+run.table+'.';
      const buttons=run.bubbles.map((n,i)=>{
        const b=document.createElement('button');
        b.type='button';b.className='fish-bubble';b.dataset.wave=run.wave;b.value=n;
        b.style.setProperty('--period',(3.1+.29*i)+'s');
        b.style.setProperty('--offset',(-1.21*i)+'s');
        b.style.setProperty('--angle',(i%3*13-16)+'deg');
        const number=document.createElement('span');number.textContent=n;b.append(number);
        return b;
      });
      field.replaceChildren(...buttons);layout();
    }
    function note(title,line,button){
      clearSlip();
      heading.textContent=title;detail.textContent=line;action.textContent=button;
      footer.hidden=false;
    }
    function cast(){
      run=fishing.cast();time=0;smoothed=run.progress;tug=0;landing=0;rollTime=0;
      rolling=false;saveFailed=false;alreadyFound=false;load=null;water.clear();
      net.hidden=die.hidden=prize.hidden=footer.hidden=true;
      prize.replaceChildren();field.hidden=false;scene.dataset.stage='water';
      wave();request();
    }
    function escaped(){
      field.replaceChildren();scene.dataset.stage='escaped';
      note('The line slipped free.','','Cast again');
    }
    function pop(event){
      const b=event.target.closest('.fish-bubble');
      if(!b||b.disabled||document.hidden||!valid())return;
      const box=b.getBoundingClientRect(),r=scene.getBoundingClientRect();
      const result=fishing.pop(run,Number(b.dataset.wave),Number(b.value));
      if(result==='unavailable')return;
      b.disabled=true;
      const good=result!=='slip';
      water.splash((box.x+box.width/2-r.x)/r.width,(box.y+box.height/2-r.y)/r.height,good);
      water.splash(bob.x,bob.y,good,good?1.2:.6);
      tug=good?1:-.68;
      if(run.stage==='escaped')escaped();
      else if(result==='wave')wave();
      else if(result==='landing'){
        scene.dataset.stage='landing';landingFrom=bob;net.hidden=false;
        field.replaceChildren();clearSlip();heading.textContent='Lifting the net…';
      }else if(result==='slip'){
        clearTimeout(slipTimer);slip.textContent='Not a multiple of '+run.table+'.';
        slipTimer=setTimeout(showProgress,1700);
      }else if(result==='pull'){clearSlip();showProgress();}
      if(event.detail===0&&field.firstElementChild)field.querySelector('button:not(:disabled)')?.focus({preventScroll:true});
    }
    function netPosition(t){
      // Scoop at the float, lift the loaded mesh over the lip, then settle on the timber.
      const scoop=clamp(t/.30),haul=clamp((t-.30)/.70);
      const ease=haul*haul*(3-2*haul);
      const x=(1-scoop)*1.24+scoop*(landingFrom.x+(.46-landingFrom.x)*ease);
      const y=(1-scoop)*.91+scoop*(landingFrom.y+(.90-landingFrom.y)*ease)-.075*Math.sin(Math.PI*haul);
      if(t>=.30)load={x,y:y+.014};
      const scale=.63+.37*ease;
      net.style.left=x*100+'%';net.style.top=y*100+'%';
      net.style.transform='translate(-33%, -48%) rotate('+(-13+17*ease)+'deg) scale('+scale+')';
    }
    function saveCatch(){
      if(!valid())return false;
      const state=read();
      const previouslyFound=run.prize.item&&state.inventory?.[run.prize.item]===true;
      if(!fishing.land(state,run))return false;
      if(write(state)===false){
        // read() supplies a fresh copy for each retry. Keep the original roll.
        run.stage='reveal';saveFailed=true;scene.dataset.stage='saveerror';
        note('Catch on the bank','Couldn’t save this catch.','Retry save');return false;
      }
      alreadyFound=previouslyFound;saveFailed=false;return true;
    }
    function rollCatch(){
      if(!valid()||!fishing.finishLanding(run)||!fishing.roll(run))return;
      if(saveCatch())startReveal();
    }
    function startReveal(){
      previous=null;
      rolling=true;rollTime=0;die.hidden=false;footer.hidden=true;
      scene.dataset.stage='rolling';heading.textContent='Rolling for your catch…';
    }
    function showPrize(){
      rolling=false;scene.dataset.stage='done';
      prize.innerHTML=run.prize.id==='perch'?'<img src="./fishing-river-perch-v1.svg" alt="" width="100%" height="100%">':prizeArt(run.prize.id);
      prize.hidden=false;
      note(run.prize.title,'Rolled '+run.die+' · '+(run.prize.id==='perch'?(run.die>=16&&run.die<=18?'A salmon in the net, too!':'Perch in your bag: '+fishing.count(read())):(alreadyFound?'Already in Pack → Finds':'Saved in Pack → Finds')),'Cast again');
    }
    function frame(now){
      frameId=0;if(document.hidden)return;
      // A suspended renderer can return a single long frame even without a visibility event.
      const dt=previous===null?0:Math.min(.15,Math.max(0,(now-previous)/1000));previous=now;
      time+=dt;tug*=Math.exp(-dt*5.4);
      if(run.stage==='water'&&fishing.advance(run,dt)==='escaped')escaped();
      if(run.stage==='landing'){
        const before=landing;
        landing=clamp(landing+dt/(reduced?.48:1.35));netPosition(landing);
        if(before<.3&&landing>=.3)water.splash(landingFrom.x,landingFrom.y,true,1.8);
        if(landing===1)rollCatch();
      }
      smoothed+=(run.progress-smoothed)*(1-Math.exp(-10*dt));
      bob=water.draw({progress:smoothed,time,dt,tug,landing,banked:landing===1,escaped:run.stage==='escaped',reduced,load,landingFrom});
      if(rolling){
        rollTime+=dt;
        const fraction=clamp(rollTime/(reduced?.25:1.45));
        root.WillowmereRiverDie.frame(dieContext,reduced?1:fraction);
        if(fraction===1)showPrize();
      }
      if(run.stage==='water'||run.stage==='landing'||rolling)request();
    }
    function request(){if(!document.hidden&&!frameId)frameId=requestAnimationFrame(frame);}
    function visibility(){
      previous=null;cancelAnimationFrame(frameId);frameId=0;
      scene.classList.toggle('fish-paused',document.hidden);if(!document.hidden)request();
    }
    function retry(){
      if(document.hidden||!valid())return;
      if(saveFailed){if(saveCatch()){startReveal();previous=null;request();}return;}
      if((run.stage==='done'&&!rolling)||run.stage==='escaped'){previous=null;cast();}
    }
    field.addEventListener('click',pop);action.addEventListener('click',retry);
    document.addEventListener('visibilitychange',visibility);
    const observer=new ResizeObserver(layout);observer.observe(scene);
    cast();
    return {destroy(){
      clearSlip();cancelAnimationFrame(frameId);document.removeEventListener('visibilitychange',visibility);
      observer.disconnect();water.destroy();field.removeEventListener('click',pop);action.removeEventListener('click',retry);
      dialog.setAttribute('aria-label',oldTitle);closeButton.setAttribute('aria-label',oldClose);
    }};
  }
  root.WillowmereFishingScene={mount};
})(window);

;
