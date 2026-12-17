
/* village-2d/surface-crossing.js */
/* Surface swim math. Clock advances only by explicitly supplied foreground time. */
(function(root){
  'use strict';
  const distances=Object.freeze({goal:8,strong:2,steady:1.6});
  const practice=[6,7];
  const singleSteps=[[6,8],[9,6],[7,7],[7,8],[9,7],[8,8],[9,8],[9,9]];
  const twoSteps=[[8,7,9],[9,8,7]];
  function create({random=Math.random,untimed=false}={}){
    let phase='practice',position=0,misses=0,attempts=0,run=0,remaining=Infinity,last=null;
    let deck=[],current=null;
    function shuffle(values){
      const next=[...values];
      for(let j=next.length-1;j>0;j--){const i=Math.floor(random()*(j+1));[next[i],next[j]]=[next[j],next[i]];}
      return next;
    }
    function question(){
      if(phase==='practice'){
        const [a,b]=practice;
        return {text:a+' × '+b,answer:a*b,choices:shuffle([36,42,48]),limit:Infinity};
      }
      if(!deck.length)deck=shuffle(singleSteps);
      const [a,b,c=0]=attempts===3||attempts===5?twoSteps[attempts===3?0:1]:deck.shift();
      const answer=a*b-c;
      // Nearby table facts catch a misremembered factor, not just an off-by-one.
      const decoys=shuffle([...new Set([answer-a,answer+a,answer-b,answer+b])]).slice(0,2);
      return {text:a+' × '+b+(c?' − '+c:''),answer,choices:shuffle([answer,...decoys]),limit:c?15500:11500,strongFor:c?6500:4600};
    }
    function next(){current=question();remaining=untimed?Infinity:current.limit;}
    function resolve(correct){
      if(phase==='practice'){
        last=correct?'practice':'practice-miss';
        if(correct){phase='cross';next();}
        return last;
      }
      if(phase!=='cross')return null;
      attempts++;
      if(correct){
        last=untimed||current.limit-remaining<=current.strongFor?'strong':'steady';
        position=Math.min(distances.goal,position+distances[last]);misses=0;
        if(position>=distances.goal-1e-8){position=distances.goal;phase='landed';}
      }else{
        last='dip';misses++;
        position=Math.max(0,position-.32);
        if(misses>=3)phase='returned';
      }
      if(phase==='cross'&&attempts>=8)phase='returned';
      if(phase==='cross')next();else current=null;
      return last;
    }
    function view(){
      return {phase,progress:position/distances.goal,remaining,untimed,attempts,last,run,
        prompt:current?.text,choices:current?[...current.choices]:[]};
    }
    function submit(value){return current&&current.choices.includes(value)?resolve(value===current.answer):null;}
    function tick(ms,active=true){
      if(!active||phase!=='cross'||untimed||!Number.isFinite(ms)||ms<=0)return null;
      remaining=Math.max(0,remaining-ms);
      return remaining===0?resolve(false):null;
    }
    function changeTiming(value){
      if(phase!=='practice')return false;untimed=!!value;return true;
    }
    function retry(){
      if(phase!=='returned')return false;
      position=0;misses=0;attempts=0;last=null;deck=[];run++;
      phase='cross';next();return true;
    }
    function cancel(){if(phase==='landed'||phase==='returned'||phase==='cancelled')return false;
      phase='cancelled';current=null;last=null;return true;}
    next();
    return {view,submit,tick,changeTiming,retry,cancel};
  }
  const api=Object.freeze({create});
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.WillowmereSurfaceCrossing=api;
})(typeof window==='undefined'?globalThis:window);

;

/* village-2d/surface-strokes.js */
/* Re-pose the original painted swimmer. The transparent sprite contains no
   water, so each sleeve can move without dragging the scenery with it. */
(function(root){
  'use strict';
  const w=620,h=310;
  const left=[[0,0],[162,0],[190,127],[184,166],[167,195],[151,218],[151,310],[0,310]];
  const right=[[620,0],[461,0],[432,144],[418,161],[428,196],[456,219],[468,310],[620,310]];
  const body=[[152,0],[470,0],[472,129],[449,145],[433,166],[449,192],[463,218],[478,310],[134,310],[146,224],[164,193],[177,165],[171,147],[155,124]];
  const sprite=new Image();
  let art=null,requested=false;
  function layer(outline){
    const tile=document.createElement('canvas');
    tile.width=w;tile.height=h;
    const g=tile.getContext('2d');
    g.beginPath();
    outline.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));
    g.closePath();g.clip();g.drawImage(sprite,0,0);
    return tile;
  }
  sprite.onload=()=>{art={left:layer(left),right:layer(right),body:layer(body)};};
  const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
  function limb(g,tile,x,y,angle,length){
    g.save();g.translate(x,y);g.rotate(angle);g.scale(length,1);
    g.drawImage(tile,-x,-y);
    g.restore();
  }
  function draw(g,x,y,width,now,{still=false,power=0}={}){
    if(!requested){
      requested=true;
      sprite.src='/village-2d/surface-swimmer-v1.svg';
    }
    if(!art)return false;
    g.save();g.translate(x,y);g.scale(width/w,width/w);
    if(still){g.drawImage(sprite,0,0);g.restore();return true;}
    const phase=now*Math.PI*2/1450,stroke=Math.sin(phase),lift=Math.cos(phase);
    const reach=1+clamp(power,0,1)*.22;
    // Alternate recovery and pull around real shoulder anchors. A slight
    // shortener during recovery keeps the hands from tracing a rigid circle.
    limb(g,art.left,174,157,(-.13+.38*stroke)*reach,.91+.11*lift);
    limb(g,art.right,441,176,(.23+.40*stroke)*reach,.91-.11*lift);
    g.drawImage(art.body,0,0);
    g.restore();
    return true;
  }
  root.WillowmereSurfaceStrokes=Object.freeze({draw});
})(window);

;

/* village-2d/surface-crossing-view.js */
/* The bank view owns its taps and clock; the world route still owns bridge depth and landing. */
(function(root){
  'use strict';
  const timingKey='willowmere-swim-untimed-v1';
  let untimedPreference=false;
  try{untimedPreference=root.localStorage.getItem(timingKey)==='1';}catch(_){}
  function open({onFinish,onCancel,throughArch=false,rank=0}){
    const model=root.WillowmereSurfaceCrossing.create({untimed:untimedPreference});
    const panel=document.createElement('dialog');
    panel.className='wm-surface-crossing';
    panel.setAttribute('aria-label','Swim downstream');
    panel.innerHTML='<div class="wm-swim-viewport"><div class="wm-swim-bank" aria-hidden="true"></div><div class="wm-swim-hero" aria-hidden="true"><canvas class="wm-swim-strokes"></canvas></div><canvas class="wm-swim-wake" aria-hidden="true"></canvas></div>'+
      '<div class="wm-swim-top"><strong>Swim downstream</strong><button type="button" data-swim-exit>Back to bank</button></div>'+
      '<div class="wm-swim-bottom"><p data-swim-label></p><div class="wm-swim-question"><strong data-swim-prompt></strong><span data-swim-clock></span></div>'+
      '<div data-swim-choices></div><button type="button" data-swim-untimed aria-pressed="false">Untimed: Off</button><span class="wm-swim-feedback" aria-live="polite"></span></div>';
    const $=s=>panel.querySelector(s), labels={practice:'Try one stroke.',cross:'Find the far bank.',landed:'Good strokes. Float with the current.',returned:'You’re back at the start.'};
    const choices=$('[data-swim-choices]'),clock=$('[data-swim-clock]'), label=$('[data-swim-label]'),prompt=$('[data-swim-prompt]'),timing=$('[data-swim-untimed]');
    let ended=false,frame=0,last=0,animation=null,finish=0,clockText='',pulseAt=0,pulse='';
    const wake=$('.wm-swim-wake'),g=wake.getContext('2d');
    const strokes=$('.wm-swim-strokes'),arms=strokes.getContext('2d');
    let armTime=0;
    let stoppedPose=false;
    const still=root.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    panel.dataset.arch=String(throughArch);
    panel.dataset.swimForm=rank>=4&&throughArch?'tuck':rank>=2?'streamline':'wade';
    function close(success){
      if(ended)return;ended=true;
      cancelAnimationFrame(frame);clearTimeout(finish);animation?.cancel();
      document.removeEventListener('visibilitychange',visibility);
      panel.close();panel.remove();
      if(success)onFinish();else {model.cancel();onCancel();}
    }
    function paint(){
      const s=model.view();
      panel.style.setProperty('--swim-progress',s.progress.toFixed(4));panel.dataset.phase=s.phase;
      label.textContent=labels[s.phase]??'';
      prompt.textContent=s.prompt??'';
      timing.hidden=s.phase!=='practice';
      timing.textContent='Untimed: '+(s.untimed?'On':'Off');timing.setAttribute('aria-pressed',String(s.untimed));
      updateClock(s);
      choices.replaceChildren();
      $('[data-swim-exit]').hidden=s.phase==='landed';
      if(s.phase==='returned'){
        const retry=document.createElement('button');retry.type='button';retry.dataset.swimRetry='';retry.textContent='Try again';choices.append(retry);
      }else if(s.choices.length){
        for(const n of s.choices){const b=document.createElement('button');b.type='button';b.dataset.swimAnswer=n;b.textContent=n;choices.append(b);}
      }
    }
    function clearFeedback(){
      $('.wm-swim-feedback').textContent='';
      animation?.cancel();
      pulseAt=Number.NEGATIVE_INFINITY;
    }
    function updateClock(s){
      const value=s.phase==='cross'?(s.untimed?'Untimed':Math.ceil(s.remaining/1000)+' s'):'';
      if(value!==clockText){clockText=value;clock.textContent=value;}
    }
    function react(result){
      paint();
      if(!result)return;
      $('.wm-swim-feedback').textContent=['landed','returned'].includes(model.view().phase)?'':({practice:'Good stroke!',strong:'Strong stroke',steady:'Keep going',dip:'You dip under.', 'practice-miss':'Try that stroke again.'})[result]??'';
      pulseAt=performance.now();pulse=result;
      const avatar=$('.wm-swim-hero');
      if(!still&&avatar.animate&&model.view().phase!=='landed'){
        animation?.cancel();
        const y=result==='dip'?24:result==='strong'?-(25+(rank>=4?8:rank>=2?4:0)):-12;
        animation=avatar.animate([{translate:'0 0',opacity:1},{translate:'0 '+y+'px',opacity:result==='dip'?.25:1},{translate:'0 0',opacity:1}],{duration:450,easing:'ease-out'});
      }
      if(model.view().phase==='landed'){animation?.cancel();finish=root.setTimeout(()=>close(true),still?850:1200);}
    }
    function paintWater(now){
      if(!g)return;
      const landed=model.view().phase==='landed';
      const w=wake.clientWidth,h=wake.clientHeight;if(!w||!h)return;
      const r=Math.min(root.devicePixelRatio||1,1.5);
      if(wake.width!==Math.round(w*r)||wake.height!==Math.round(h*r)){
        wake.width=Math.round(w*r);wake.height=Math.round(h*r);
      }
      g.setTransform(r,0,0,r,0,0);g.clearRect(0,0,w,h);
      const elapsed=now-pulseAt;
      const burst=landed||still||elapsed>690||elapsed<0?0:1-elapsed/690;
      const t=still?.36:now/1650;
      g.lineCap='round';
      // Broken dry-brush highlights lie over the cutout's lower hem. Unequal
      // strokes drift out rather than forming a perfect concentric ring.
      for(let i=0;i<19;i++){
        const life=(t+i*.281)%1, side=i%2?1:-1, spread=(.09+life*.35)*w;
        const x=w*.5+side*spread,y=h*(.26+life*.49)+(i%3-1)*4;
        const len=(.025+(i%4)*.012)*w*side,d=Math.sin(Math.PI*life);
        const color=i%6===0?'220,187,128':'155,204,188';
        const stroke=g.createLinearGradient(x,y,x+len,y);
        stroke.addColorStop(0,'rgba('+color+',0)');
        stroke.addColorStop(.39,'rgba('+color+','+((landed?.09:.20)*d+burst*.19)+')');
        stroke.addColorStop(1,'rgba('+color+',0)');
        g.strokeStyle=stroke;g.lineWidth=.55+(i%3)*.42;
        g.beginPath();g.moveTo(x,y);
        g.bezierCurveTo(x+len*.29,y-2.6,x+len*.73,y+2.1,x+len,y-1);g.stroke();
      }
      if(burst&&['practice','strong','steady','dip'].includes(pulse)){
        const gain=pulse==='strong'?1.35:pulse==='dip'?.72:1;
        for(let j=0;j<19;j++){
          const side=j%2?1:-1,life=1-burst,p=(j*.618)%1;
          const x=w*.5+side*w*(.08+life*.29*gain+p*.13);
          const y=h*.50+(p-.45)*13-life*(1-life)*(15+j*1.75)*gain;
          g.fillStyle='rgba(213,226,199,'+(burst*(.21+p*.36))+')';
          g.beginPath();g.ellipse(x,y,.55+p, .45+p*.4,0,0,Math.PI*2);g.fill();
        }
      }
    }
    function paintArms(now){
      if(!arms)return;
      const w=strokes.clientWidth,h=strokes.clientHeight;
      if(!w||!h)return;
      const r=Math.min(root.devicePixelRatio||1,2);
      const width=Math.round(w*r),height=Math.round(h*r);
      const resized=strokes.width!==width||strokes.height!==height;
      const phase=model.view().phase;
      const stopped=still||phase==='landed'||phase==='returned';
      if(stopped&&stoppedPose&&!resized)return;
      if(resized){strokes.width=width;strokes.height=height;}
      arms.setTransform(r,0,0,r,0,0);arms.clearRect(0,0,w,h);
      const size=Math.min(w*.92,h*1.72);
      const elapsed=now-pulseAt;
      const power=pulse==='strong'&&elapsed>=0&&elapsed<560?1-elapsed/560:0;
      const ready=root.WillowmereSurfaceStrokes?.draw(arms,(w-size)/2,(h-size/2)/2,size,armTime,{still:stopped,power});
      if(ready)strokes.parentElement.dataset.paintedArms='';
      stoppedPose=!!ready&&stopped;
    }
    function visibility(){last=0;}
    function step(now){
      if(ended)return;
      if(last&&!document.hidden){
        const event=model.tick(now-last);
        if(event){
          // A timeout replaces the answers without a click. Keep keyboard
          // focus in the same answer slot, or give it to Try again at the bank.
          const index=Array.prototype.indexOf.call(choices.children,document.activeElement);
          react(event);
          if(index>=0)(choices.children[index]||choices.firstElementChild)?.focus({preventScroll:true});
        }else updateClock(model.view());
      }
      if(!document.hidden){
        if(last)armTime+=Math.min(80,now-last);
        paintArms(now);paintWater(now);
      }
      last=now;frame=requestAnimationFrame(step);
    }
    panel.addEventListener('click',e=>{
      const b=e.target.closest('button');if(!b)return;
      if(b.hasAttribute('data-swim-exit')){
        if(model.view().phase!=='landed')close(false);return;
      }
      if(b.hasAttribute('data-swim-untimed')){
        const next=!model.view().untimed;
        if(model.changeTiming(next)){
          untimedPreference=next;
          try{root.localStorage.setItem(timingKey,next?'1':'0');}catch(_){}
          paint();
          // Repainting choice buttons must not lose keyboard focus.
          if(e.detail===0)timing.focus();
        }
      }
      if(b.hasAttribute('data-swim-retry')&&model.retry()){
        clearFeedback();paint();choices.querySelector('button')?.focus();
      }
      if(b.dataset.swimAnswer!==undefined){
        const restoreFocus=e.detail===0;
        react(model.submit(Number(b.dataset.swimAnswer)));
        if(restoreFocus)choices.querySelector('button')?.focus();
      }
    });
    panel.addEventListener('cancel',e=>{e.preventDefault();if(model.view().phase!=='landed')close(false);});
    document.body.append(panel);paint();panel.showModal();
    document.addEventListener('visibilitychange',visibility);
    frame=requestAnimationFrame(step);
    return {cancel:()=>close(false)};
  }
  root.WillowmereSurfaceCrossingView=Object.freeze({open});
})(window);

;

/* horror/hollow-pilgrim.js */
(()=>{'use strict';
function create({sprite,free,lineFree,routeTo,anchors,audio={sound(){}},onEnd=()=>{},onEscape=()=>{}}){
 let actor=null,age=0,duration=0,mode=0,path=[],stepIndex=0,alpha=0,aware=false,hidden=false,search=0,repath=0,rng=Math.random,lastHeard=null,escaped=false,closeBreath=false,preview=false;
 const ready=()=>sprite.complete&&sprite.naturalWidth>0;
 const candidates=s=>anchors.filter(p=>{const d=Math.hypot(p.x-s.hero.x,p.y-s.hero.y);return d>130&&d<370&&(!s.view||(Math.abs(p.x-s.view.x)<s.view.halfX-20&&p.y>s.view.y-s.view.halfY+120&&p.y<s.view.y+s.view.halfY))&&free(p.x,p.y);});
 function plan(q){const route=routeTo(actor,q);if(route&&route.every((v,i)=>free(v.x,v.y)&&lineFree(i?route[i-1]:actor,v))){path=route;stepIndex=0;return true;}return false;}
 function start(s,r){
  // Safe previews need a known clear staging point; normal play remains random.
  const pool=s.preview&&free(787,544)?[{x:787,y:544}]:candidates(s);
  if(!pool.length||!ready())return false;
  const p=pool[Math.floor(r()*pool.length)];actor={x:p.x,y:p.y,height:118};rng=r;age=0;preview=!!s.preview;
  mode=preview?0:Math.floor(r()*6);duration=preview?12:(mode>=4?30+r()*15:7+r()*9);path=[];stepIndex=0;alpha=0;aware=false;hidden=false;search=0;repath=0;lastHeard=null;escaped=false;closeBreath=false;
  if(mode===1||mode===2){const ends=anchors.filter(q=>Math.hypot(q.x-p.x,q.y-p.y)>45&&Math.hypot(q.x-p.x,q.y-p.y)<200&&free(q.x,q.y));if(ends.length)plan(ends[Math.floor(r()*ends.length)]);}
  return true;
 }
 function hear(hero){if(!actor)return;hidden=false;aware=true;search=0;
  // Sound indicates an area, never exact player coordinates. Replan only on a new sound.
  const q={x:hero.x+(rng()-.5)*85,y:hero.y+(rng()-.5)*85};lastHeard=q;
  if(!free(q.x,q.y)||!plan(q)){const near=anchors.filter(p=>free(p.x,p.y)).sort((a,b)=>Math.hypot(a.x-q.x,a.y-q.y)-Math.hypot(b.x-q.x,b.y-q.y));if(near.length)plan(near[0]);}
  repath=3+2*rng();audio.sound('breath',actor.x,actor.y);
 }
 function hide(){if(!actor)return;hidden=true;search=0;repath=99;}
 function tick(dt,s){age+=dt;repath-=dt;const distance=Math.hypot(actor.x-s.hero.x,actor.y-s.hero.y);
  if(mode>=4&&age>2){if(!aware&&distance<270&&s.moved>.1)hear(s.hero);
   if(aware){if(hidden){search+=dt;if(search>7&&!escaped){escaped=true;onEscape();duration=Math.min(duration,age+3);const ends=anchors.filter(p=>Math.hypot(p.x-s.hero.x,p.y-s.hero.y)>160&&free(p.x,p.y));if(ends.length)plan(ends[Math.floor(rng()*ends.length)]);}}
    else if(repath<=0&&s.moved>.1&&distance<320)hear(s.hero);
    else if(distance>380){if(!escaped){escaped=true;onEscape();}duration=Math.min(duration,age+2);}
   }
  }
  if(distance<40&&!hidden&&!preview){if(!closeBreath){audio.sound('breath',actor.x,actor.y,.6);closeBreath=true;}duration=Math.min(duration,age+1.2);aware=false;}
  const facing=(s.hero.face==='up'&&actor.y<s.hero.y)||(s.hero.face==='down'&&actor.y>s.hero.y)||(s.hero.face==='left'&&actor.x<s.hero.x)||(s.hero.face==='right'&&actor.x>s.hero.x);
  if(path.length&&stepIndex<path.length&&(mode!==2||!facing)){const p=path[stepIndex],dx=p.x-actor.x,dy=p.y-actor.y,d=Math.hypot(dx,dy),step=Math.min(d,dt*(aware?35:mode===2?55:25));const target={x:actor.x+(d?dx/d*step:0),y:actor.y+(d?dy/d*step:0)};if(free(target.x,target.y)&&lineFree(actor,target)){actor.x=target.x;actor.y=target.y;if(d<=step+.01)stepIndex++;}else path=[];}
  alpha=Math.max(0,Math.min(1,age/1.6,(duration-age)/1.7))*(preview ? .96 : (mode===3?Math.max(.07,.6*(1-distance/340)):.65));return age<duration;
 }
 function draw(g){if(!actor||!ready())return;g.save();g.globalAlpha=alpha;g.drawImage(sprite,actor.x-39,actor.y-118,78,118);g.restore();}
 return{id:'pilgrim',cooldown:330,intensity:1.4,eligible:s=>ready()&&candidates(s).length>0,start,tick,hide,hear,aware:()=>aware,hidden:()=>hidden,distance:hero=>actor?Math.hypot(actor.x-hero.x,actor.y-hero.y):Infinity,
  cancel(){actor=null;path=[];aware=false;hidden=false;preview=false;onEnd();},draw,actor:()=>actor,status:()=>actor?{...actor,mode,age,alpha,aware,hidden,lastHeard,remaining:path.length-stepIndex}:null};
}
window.WillowmereHollowPilgrim={create};
})();

;

/* horror/horror-audio.js */
/* One gesture-unlocked context. Cached noise, bounded voices, no audio timers. */
(()=>{'use strict';
function create(){
 let ctx=null,master=null,water=null,waterGain=null,buffer=null,enabled=true,waterLevel=0;
 const voices=new Set(),listener={x:0,y:0};
 try{enabled=localStorage.getItem('willowmere-ambient-audio-v1')!=='0';}catch{}
 function unlock(){
  if(!enabled)return;
  try{if(!ctx){const C=window.AudioContext||window.webkitAudioContext;if(!C)return;ctx=new C();master=ctx.createGain();master.gain.value=.22;master.connect(ctx.destination);
    buffer=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);const samples=buffer.getChannelData(0);let seed=781;for(let i=0;i<samples.length;i++){seed=(1664525*seed+1013904223)>>>0;samples[i]=(seed/4294967296*2-1)*.65;}
    water=ctx.createBufferSource();water.buffer=buffer;water.loop=true;const filter=ctx.createBiquadFilter();filter.type='lowpass';filter.frequency.value=780;waterGain=ctx.createGain();waterGain.gain.value=0;water.connect(filter);filter.connect(waterGain);waterGain.connect(master);water.start();
   }if(ctx.state==='suspended')ctx.resume().catch(()=>{});
  }catch{}
 }
 function sound(kind,x,y,strength=1){
  if(!ctx||ctx.state!=='running'||!enabled||voices.size>=5)return;
  const d=Math.hypot(x-listener.x,y-listener.y),attenuation=Math.max(0,1-d/600);if(!attenuation)return;
  const specs={step:[100,.16,.16],run:[140,.12,.19],knock:[380,.11,.16],scrape:[950,.9,.075],breath:[460,1.4,.07],cloth:[1600,.65,.055],impact:[75,.65,.23]};
  const [hz,duration,level]=specs[kind]||specs.cloth,t=ctx.currentTime;
  const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain(),pan=ctx.createStereoPanner?.();
  source.buffer=buffer;filter.type='bandpass';filter.frequency.value=hz;filter.Q.value=kind==='knock'?5:.8;
  gain.gain.setValueAtTime(0,t);gain.gain.linearRampToValueAtTime(level*attenuation*Math.min(1,strength),t+.025);gain.gain.exponentialRampToValueAtTime(.0001,t+duration);
  source.connect(filter);filter.connect(gain);if(pan){pan.pan.value=Math.max(-.85,Math.min(.85,(x-listener.x)/280));gain.connect(pan);pan.connect(master);}else gain.connect(master);
  const voice={source,gain};voices.add(voice);source.onended=()=>{source.disconnect();filter.disconnect();gain.disconnect();pan?.disconnect();voices.delete(voice);};source.start(t);source.stop(t+duration+.04);
 }
 function tick(hero,blocked,riverSilence=0){listener.x=hero.x;listener.y=hero.y;if(!ctx)return;
  const t=ctx.currentTime;master.gain.cancelScheduledValues(t);waterGain.gain.cancelScheduledValues(t);master.gain.setTargetAtTime(enabled&&!blocked?.22:0,t,.18);
  waterLevel=Math.max(0,1-Math.hypot(hero.x-1280,hero.y-735)/420)*.07*(1-riverSilence);
  waterGain.gain.setTargetAtTime(blocked?0:waterLevel,t,.6);
 }
 function hush(){for(const v of voices){try{v.gain.gain.setTargetAtTime(0,ctx.currentTime,.04);v.source.stop(ctx.currentTime+.15);}catch{}}}
 function hide(){hush();if(ctx)ctx.suspend().catch(()=>{});}
 function dispose(){hush();document.removeEventListener('pointerdown',unlock);document.removeEventListener('keydown',unlock);document.removeEventListener('visibilitychange',visibility);try{water?.stop();ctx?.close();}catch{}}
 function visibility(){if(document.hidden)hide();else if(enabled)unlock();}
 document.addEventListener('pointerdown',unlock,{passive:true});document.addEventListener('keydown',unlock);document.addEventListener('visibilitychange',visibility);
 window.addEventListener('pagehide',hide);
 return{sound,tick,hush,dispose,unlock,enabled:()=>enabled,toggle(){enabled=!enabled;try{localStorage.setItem('willowmere-ambient-audio-v1',enabled?'1':'0');}catch{}if(enabled)unlock();else hush();return enabled;},status:()=>({unlocked:!!ctx,voices:voices.size,enabled,waterLevel})};
}
window.WillowmereHorrorAudio={create};
})();

;

/* horror/ambient-horror.js */
(()=>{'use strict';
function create({audio,lamps,buildings,shadow}){
 let active=false,age=0,kind=0,source=null,nextSound=0,walked=0,alpha=0;
 function start(s,r){active=true;age=0;kind=s.intro||s.preview?5:Math.floor(r()*7);walked=0;nextSound=.4;
  const places=kind===2?lamps:buildings.map(b=>({x:b.entry[0],y:b.entry[1]-28}));
  const near=places.filter(p=>Math.hypot(p.x-s.hero.x,p.y-s.hero.y)<330);source=near[Math.floor(r()*near.length)]||{x:s.hero.x-100,y:s.hero.y-50};return true;}
 function tick(dt,s){age+=dt;alpha=Math.min(1,age/1.2,(10-age)/1.8);walked+=s.moved;
  if(age>nextSound){
   if(kind===0&&s.moved>.01&&walked>28){audio.sound('step',s.hero.x-75,s.hero.y+35);walked=0;nextSound=age+.4;}
   else if(kind===1){audio.sound('knock',source.x,source.y);nextSound=age+(age<2?.55:20);}
   else if(kind===3){audio.sound('scrape',source.x,source.y);nextSound=age+20;}
   else if(kind===4){audio.sound('run',source.x+(age-3)*35,source.y);nextSound=age+.24;}
   else if(kind===6){audio.sound('cloth',source.x,source.y);nextSound=age+20;}
  }return age<10;
 }
 function draw(g,hero){if(!active)return;g.save();
  if(kind===2){g.globalCompositeOperation='multiply';const r=56,a=Math.max(0,alpha)*(.7+.15*Math.sin(age*7));const shade=g.createRadialGradient(source.x,source.y,3,source.x,source.y,r);shade.addColorStop(0,`rgba(10,19,35,${a})`);shade.addColorStop(1,'rgba(10,19,35,0)');g.fillStyle=shade;g.fillRect(source.x-r,source.y-r,r*2,r*2);}
  if(kind===5&&shadow){g.globalAlpha=Math.max(0,alpha)*.88;g.translate(hero.x+Math.sin(age*.9)*12,hero.y);g.rotate(-.7+Math.sin(age*.4)*.6);g.drawImage(shadow,-20,-8,40,124);}
  g.restore();}
 return{id:'ambient',cooldown:130,intensity:.4,eligible:()=>true,start,tick,draw,cancel(){active=false;audio.hush();},silence:()=>active&&kind===6?Math.max(0,alpha):0,status:()=>active?{kind,age}:null};
}
window.WillowmereAmbientHorror={create};
})();

;

/* horror/horror-hide.js */
(()=>{'use strict';
function create({hero,buildings,trees,bonus,stopPlayer,challenge,notify}){
 let pilgrim=null,checking=false,concealed=false,at=null,check=null,cooldown=0,disposed=false;
 const button=document.createElement('button');button.className='pilgrim-hide';button.textContent='Hide from the Pilgrim';button.hidden=true;document.body.append(button);
 const cover=()=>trees.some(t=>Math.hypot(hero.x-t.x,hero.y-t.front)<55)||buildings.some(b=>b.footprint.some((p,i)=>{const q=b.footprint[(i+1)%b.footprint.length],dx=q[0]-p[0],dy=q[1]-p[1],t=Math.max(0,Math.min(1,((hero.x-p[0])*dx+(hero.y-p[1])*dy)/(dx*dx+dy*dy||1)));return Math.hypot(hero.x-p[0]-t*dx,hero.y-p[1]-t*dy)<48;}));
 function begin(){if(checking||cooldown||!cover()||!pilgrim?.aware())return;checking=true;button.hidden=true;stopPlayer();
  const distance=pilgrim.distance(hero),dc=distance<100?14:11;
  check=challenge.open({quickRules:true,resultTarget:'[data-wm-hide-roll]',title:'Hide from the Hollow Pilgrim',skillName:'Hide',skillBonus:bonus(),dc,
   description:'Stay behind cover. Match the three answers.',
   storyResult:result=>result.success
    ?{title:'You stay hidden',text:'Hold still. Let the Pilgrim pass.',action:'Stay hidden'}
    :{title:'The Pilgrim spotted you',text:'A twig snaps. Run to new cover.',action:'Move away'},
   onCancel(){checking=false;check=null;cooldown=3;},onComplete(result){checking=false;check=null;cooldown=8;
    if(result.success){concealed=true;at={x:hero.x,y:hero.y};pilgrim.hide(at);notify('Hold still. It searches where it last heard you.');}
    else{concealed=false;pilgrim.hear(hero);notify('A twig snaps. Move to another hiding place.');}}});
 }
 button.addEventListener('click',begin);
 return{connect(p){pilgrim=p;},tick(dt,blocked){if(disposed)return;cooldown=Math.max(0,cooldown-dt);if(concealed&&Math.hypot(hero.x-at.x,hero.y-at.y)>5){concealed=false;pilgrim?.hear(hero);}button.hidden=blocked||checking||concealed||cooldown>0||!pilgrim?.aware()||!cover();},checking:()=>checking,concealed:()=>concealed,
  cancel(){check?.close();check=null;checking=false;concealed=false;button.hidden=true;},dispose(){this.cancel();button.remove();disposed=true;},cover,status:()=>({checking,concealed,cooldown}),begin};
}
window.WillowmereHorrorHide={create};
})();

;

/* horror/bridge-horror.js */
(()=>{'use strict';
const COOLDOWN=45*60*1000;
// Changes only earned XP and position. Call with a fresh save at resolution.
function outcome(state){const next={...state};const xp=Math.max(0,Math.floor(Number(state.xp)||0));next.xp=Math.max(0,xp-Math.min(2,xp));const healer=!!state.story?.healerRescued;next.villagePosition=healer?{x:438,y:563,face:'down'}:{x:260,y:216,face:'down'};return{state:next,healer,lost:xp-next.xp};}
function create({sprite,audio,storage,key,clock=Date.now,stopPlayer,wake}){
 let active=false,age=0,locked=false,impact=false,finished=false,nextStep=0,nextAllowed=0,prepared=null,preview=false;
 try{const saved=Number(storage.getItem(key));if(Number.isFinite(saved))nextAllowed=Math.min(saved,clock()+COOLDOWN);}catch{}
 const fade=document.createElement('div');fade.className='bridge-blackout';fade.hidden=true;fade.setAttribute('aria-hidden','true');document.body.append(fade);
 const onBridge=s=>s.hero.x>1185&&s.hero.x<1335&&s.hero.y>642&&s.hero.y<684;
 function start(s,r){if(!s.forced&&r()>.12)return false;active=true;age=0;locked=false;impact=false;finished=false;nextStep=4;fade.hidden=true;preview=!!s.preview;
  if(!preview){nextAllowed=clock()+COOLDOWN;try{storage.setItem(key,String(nextAllowed));}catch{}}
  return true;}
 function tick(dt,s){age+=dt;if(age<3&&!onBridge(s))return false;
  if(age>=3&&!locked){locked=true;stopPlayer();}
  if(age>=nextStep&&age<6.9){audio.sound('run',s.hero.x-65+(age-4)*20,s.hero.y+60,.65);nextStep=age+.26;}
  if(age>=7&&!impact){impact=true;audio.sound('impact',1265,765,.75);}
  if(age>=7.2){fade.hidden=false;fade.style.opacity=String(Math.min(1,(age-7.2)/1.5));}
  if(age>=10&&!finished){finished=true;if(!preview)wake(outcome);return false;}return true;
 }
 function draw(g){if(!active||age<2||!sprite.complete||!sprite.naturalWidth)return;
  if(!prepared){prepared=document.createElement('canvas');prepared.width=256;prepared.height=172;const c=prepared.getContext('2d');c.drawImage(sprite,0,0,256,172);c.globalCompositeOperation='destination-in';c.save();c.translate(128,86);c.scale(1,.67);const mask=c.createRadialGradient(0,0,48,0,0,126);mask.addColorStop(0,'#fff');mask.addColorStop(.65,'#ffffffd0');mask.addColorStop(1,'#ffffff00');c.fillStyle=mask;c.fillRect(-128,-128,256,256);c.restore();}
  g.save();g.beginPath();g.moveTo(1228,746);g.lineTo(1284,739);g.lineTo(1335,758);g.lineTo(1306,801);g.lineTo(1228,816);g.lineTo(1199,792);g.closePath();g.clip();
  const emerge=Math.max(0,Math.min(1,(age-5.8)/.65));g.globalAlpha=age<5.8?.09+Math.sin(age*2)*.025:.12+emerge*.48;const w=100+emerge*16,h=67+emerge*10;
  g.drawImage(prepared,1265-w/2,779-h/2-emerge*7,w,h);g.restore();
 }
 return{id:'bridge',cooldown:1800,intensity:2,eligible:s=>sprite.complete&&sprite.naturalWidth>0&&onBridge(s)&&(s.forced||s.moved>.01&&clock()>=nextAllowed),start,tick,draw,
  cancel(){active=false;locked=false;preview=false;fade.hidden=true;fade.style.opacity='0';audio.hush();},locked:()=>locked,isActive:()=>active,
  silence:()=>active?Math.min(1,age/2.5):0,torch:()=>active&&age>2?.35+.5*Math.abs(Math.sin(age*12)*Math.sin(age*7)):1,
  status:()=>({active,age,locked,nextAllowed,impact}),dispose(){this.cancel();fade.remove();}};
}
window.WillowmereBridgeHorror={create,outcome,COOLDOWN};
})();

;

/* horror/scarecrow-haunting.js */
/* The actual painted scarecrow steps off its post for a few heartbeats.
   Uses a clipped sample of the village artwork, not a vector replacement. */
(()=>{'use strict';
 const origin={x:1192,y:476,w:58,h:84},pivot={x:1220,y:527};
 const outline=[
   [1217,479],[1228,479],[1230,485],[1239,489],[1241,495],
   [1236,498],[1244,502],[1246,508],[1237,511],[1232,507],
   [1230,516],[1228,530],[1230,549],[1222,555],[1219,540],
   [1216,554],[1208,551],[1210,528],[1207,512],
   [1196,512],[1194,506],[1206,501],[1210,499],
   [1205,494],[1207,488],[1215,486]
 ];
 const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
 function create({audio=null,makeCanvas=()=>document.createElement('canvas')}){
  let sprite=null,patch=null,active=false,age=0,preview=false,position={x:0,y:0},creaked=false;
  function polygon(g){g.beginPath();outline.forEach(([x,y],i)=>i?g.lineTo(x-origin.x,y-origin.y):g.moveTo(x-origin.x,y-origin.y));g.closePath();}
  function prepare(map){
   if(sprite||!map)return;
   const {x,y,w,h}=origin;
   sprite=makeCanvas();sprite.width=w;sprite.height=h;
   const sg=sprite.getContext('2d');sg.save();polygon(sg);sg.clip();
   sg.drawImage(map,x,y,w,h,0,0,w,h);sg.restore();
   // The hat and straw body were already painted into the master map. Fill
   // only their shaped silhouette with neighbouring garden pigments while
   // moving the cutout; never paste a rectangular patch of foliage.
   patch=makeCanvas();patch.width=w;patch.height=h;
   const pg=patch.getContext('2d',{willReadFrequently:true});
   const src=map.getContext('2d',{willReadFrequently:true});
   const old=src.getImageData(x-5,y,w+10,h).data;
   const left=src.getImageData(x-17,y,w,h).data;
   const right=src.getImageData(x+18,y,w,h).data;
   const image=pg.createImageData(w,h);
   for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const at=(j*w+i)*4,li=at,ri=at;
    const mix=Math.max(.1,Math.min(.9,(i-9)/(w-18)));
    for(let c=0;c<3;c++){
     const a=left[li+c],b=right[ri+c];
     const texture=old[(j*(w+10)+i+5)*4+c];
     image.data[at+c]=Math.round((a*(1-mix)+b*mix)*.91+texture*.09);
    }
    image.data[at+3]=255;
   }
   pg.putImageData(image,0,0);
   pg.globalCompositeOperation='destination-in';
   const mask=makeCanvas();mask.width=w;mask.height=h;
   const mg=mask.getContext('2d');polygon(mg);mg.fillStyle='#fff';mg.fill();
   pg.save();pg.filter='blur(2px)';pg.drawImage(mask,0,0);pg.restore();
  }
  function eligible(state){return !!sprite&&(state.preview||state.forced||distance(state.hero,pivot)<390);}
  function start(state){if(!sprite)return false;active=true;age=0;preview=!!state.preview;creaked=false;position={x:0,y:0};return true;}
  function tick(dt){
   if(!active)return false;
   age+=dt;
   const progress=Math.max(0,Math.min(1,(age-(preview?.55:2.5))/2.6));
   const ease=progress*progress*(3-2*progress);
   const recoil=Math.max(0,Math.min(1,(age-(preview?8:10))/1.7));
   const slide=ease*(1-recoil);
   position={x:slide*18,y:slide*-7,angle:slide*.14+Math.sin(age*1.8)*slide*.035};
   if(!creaked&&progress>.11){creaked=true;audio?.sound?.('cloth',pivot.x,pivot.y);}
   return age<(preview?12:13.5);
  }
  function draw(g){
   if(!active||!sprite)return;
   g.save();
   if(patch)g.drawImage(patch,origin.x,origin.y);
   // Shadows remain very close to the boots. Deliberately no bright halo.
   g.fillStyle='rgba(3,7,12,.28)';g.beginPath();g.ellipse(pivot.x+position.x,pivot.y+25+position.y,16,5,0,0,Math.PI*2);g.fill();
   g.translate(pivot.x+position.x,pivot.y+position.y);
   g.rotate(position.angle||0);
   g.drawImage(sprite,origin.x-pivot.x,origin.y-pivot.y);
   g.restore();
  }
  function cancel(){active=false;audio?.hush?.();}
  return{id:'scarecrow',cooldown:175,intensity:.7,prepare,eligible,start,tick,draw,cancel,
    status:()=>active?{age,preview,position:{...position}}:null};
 }
 window.WillowmereScarecrowHaunting={create};
})();

;

/* recorded-music.js */
/* Uploaded soundtrack, stored as text for the repository publishing route.
   Compact loop renditions are preferred; the original MP3s remain available.
   Callers load only after a player gesture. */
(() => {
  'use strict';
  // The publishing connector accepts small text files. Parts are joined in
  // their original order before decoding, without changing the MP3 bytes.
  const paths = (id, count) => Object.freeze(Array.from({ length: count }, (_, i) =>
    '/assets/music/' + id + '/part-' + String(i + 1).padStart(2, '0') + '.b64'));
  const tracks = Object.freeze(Object.fromEntries(Object.entries({
    village1: 8, birds: 4, puzzle1: 3, alchemist1: 6, strange1: 3, 'three-cries-above-strings': 4
  }).map(([id, count]) => [id, paths(id, count)])));
  const loopTracks = Object.freeze(Object.fromEntries(Object.entries({ village1: 6, birds: 2, puzzle1: 2, alchemist1: 4, strange1: 2, 'three-cries-above-strings': 2 })
    .map(([id, count]) => [id, paths(id + '-loop', count)])));
  function supportsLoop() {
    return Boolean(window.document?.createElement('audio')?.canPlayType?.('audio/ogg; codecs="opus"'));
  }
  async function getBytes(parts, parent, requireOgg) {
    const controller = new AbortController();
    const abort = () => controller.abort();
    parent.addEventListener('abort', abort, { once: true });
    try {
      if (parent.aborted) throw cancelled();
      const received = await Promise.all(parts.map(path =>
        fetch(path, { signal: controller.signal, cache: 'force-cache' }).then(response => {
          if (!response.ok) throw new Error('Music could not be loaded');
          return response.text();
        })));
      if (parent.aborted) throw cancelled();
      const binary = atob(received.join('').trim()), bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      if (!bytes.length || (requireOgg && !binary.startsWith('OggS'))) {
        throw new Error('Invalid music file');
      }
      return bytes;
    } catch (error) {
      controller.abort();
      throw error;
    } finally { parent.removeEventListener('abort', abort); }
  }
  async function getUrl(id, signal) {
    if (supportsLoop()) {
      try {
        const bytes = await getBytes(loopTracks[id], signal, true);
        if (signal.aborted) throw cancelled();
        return URL.createObjectURL(new Blob([bytes], { type: 'audio/ogg' }));
      } catch {
        if (signal.aborted) throw cancelled();
        // Keep the exact uploads as a fallback for unsupported or missing renditions.
      }
    }
    const original = await getBytes(tracks[id], signal, false);
    if (signal.aborted) throw cancelled();
    return URL.createObjectURL(new Blob([original], { type: 'audio/mpeg' }));
  }
  const cached = new Map(), pending = new Map();
  function cancelled() {
    const error = new Error('Music request cancelled');
    error.name = 'AbortError';
    return error;
  }
  function load(id, { signal } = {}) {
    if (!Object.hasOwn(tracks, id)) return Promise.reject(new Error('Unknown music track'));
    if (signal?.aborted) return Promise.reject(cancelled());
    if (cached.has(id)) return Promise.resolve(cached.get(id));
    let request = pending.get(id);
    if (!request) {
      request = { controller: new AbortController(), listeners: new Set() };
      pending.set(id, request);
      const current = request;
      current.promise = getUrl(id, current.controller.signal).then(url => {
        if (current.controller.signal.aborted) {
          URL.revokeObjectURL(url);
          throw cancelled();
        }
        cached.set(id, url);
        return url;
      })
        .finally(() => { if (pending.get(id) === current) pending.delete(id); });
    }
    const current = request;
    return new Promise((resolve, reject) => {
      const listener = {};
      const clean = () => {
        current.listeners.delete(listener);
        signal?.removeEventListener('abort', abort);
      };
      const abort = () => {
        clean();
        if (!current.listeners.size && pending.get(id) === current) {
          pending.delete(id);
          current.controller.abort();
        }
        reject(cancelled());
      };
      current.listeners.add(listener);
      signal?.addEventListener('abort', abort, { once: true });
      current.promise.then(url => {
        clean();
        if (signal?.aborted) reject(cancelled());
        else resolve(url);
      }, error => { clean(); reject(error); });
    });
  }
  window.WillowmereRecordedMusic = { load, tracks };
})();

;

/* battle-music.js */
/* Willowmere's procedural and uploaded scores. Music starts on a player
   gesture; recorded cues share the existing mute, effects and fade bus. */
(()=>{'use strict';
  const root=window;
  const battleKey='willowmere-battle-music-enabled-v2';
  const ambientKey='willowmere-overworld-music-enabled-v1';
  let context=null,compressor=null,master=null,echoInput=null;
  let memoryFilter=null,memoryPhase='fight';
  let battle='',step=0,nextTime=0,clock=null,button=null,unlocked=false;
  let kind='battle',embedded=false,mix=1;
  let gestureSeen=false,pageActive=true,playbackVersion=0,resumeRequest=null,recordedPlayer=null;
  const recordedTracks={'alchemist-workshop':'alchemist1',crow:'birds',rat:'three-cries-above-strings',puzzle:'puzzle1',mystery:'strange1'};
  const recordedTitles=Object.freeze({birds:'Birds','three-cries-above-strings':'Three Cries Above'});
  const recordedLevels={'alchemist-workshop':.68,crow:.76,rat:.52,puzzle:.4,mystery:.62};
  const recordedPositions=new Map();
  const MediaAudio=root.Audio||(typeof Audio==='function'?Audio:null);
  const recordedTrack=()=>MediaAudio&&root.WillowmereRecordedMusic?recordedTracks[battle]:null;
  const noteHz=midi=>440*Math.pow(2,(midi-69)/12);
  const key=()=>kind==='battle'&&!embedded?battleKey:ambientKey;
  function preference(){try{return localStorage.getItem(key())!=='0';}catch{return true;}}
  let enabled=preference();
  const quiet=()=>document.hidden||!pageActive||!battle||!enabled;
  function interfaceButton(){
    if(embedded||button||!document.body)return;
    button=document.createElement('button');button.id='battle-music-button';button.type='button';
    button.style.cssText='position:fixed;z-index:28;top:max(8px,env(safe-area-inset-top));left:50%;transform:translateX(-50%);min-height:44px;padding:7px 10px;border-radius:9px;border:1px solid #d2ad72;background:#18272df2;color:#f4ddb7;font:650 13px system-ui,sans-serif;touch-action:manipulation;';
    button.onclick=()=>{
      gestureSeen=true;
      if(enabled&&!unlocked&&!resumeRequest){void resume();return;}
      setEnabled(!enabled);
    };
    document.body.append(button);
    if(room==='alchemist-workshop'){
      // Share the room's header flow with Fullscreen, Village and Pack. A
      // fixed centred control can cover Village on a 320px portrait screen.
      button.style.position='static';button.style.transform='none';
      button.style.flex='0 0 auto';button.style.pointerEvents='auto';button.style.padding='7px 8px';
      const place=()=>document.getElementById?.('leave')?.before(button);
      place();
      if(document.readyState!=='complete')document.addEventListener('DOMContentLoaded',place,{once:true});
    }
    updateButton();
  }
  function updateButton(){
    root.WillowmereMusic?.refreshButton?.();
    if(!button)return;
    button.hidden=!battle||embedded;
    button.textContent=!enabled?'♫ Off':resumeRequest&&recordedTrack()?'♫ Loading':!unlocked?
      (room==='alchemist-workshop'?'♫ Play':'♫ Play music'):(room==='alchemist-workshop'?'♫ On':'♫ Music on');
    const label=recordedTitles[recordedTrack()]??(battle==='duke'?'Duke Gnaw':battle==='shades'?'Moon Shade':cues[battle]?.title||'Battle');
    button.title=label;
    if(room==='sluice-warden')button.style.top='auto',button.style.bottom='max(8px,env(safe-area-inset-bottom))';
    button.setAttribute('aria-label',(!enabled||(!unlocked&&!resumeRequest)?'Play ':'Turn off ')+label+' music');
    button.setAttribute('aria-pressed',String(enabled&&unlocked));
  }
  function fadeBus(){
    if(!master)return;
    const old=master,t=context.currentTime;
    old.gain.setTargetAtTime(0,t,.035);
    // Isolate earlier notes and echo tails from the next cue, including when
    // switching tabs while audio is suspended.
    const filter=memoryFilter;
    setTimeout(()=>{old.disconnect?.();filter?.disconnect?.();},240);
    master=null;echoInput=null;memoryFilter=null;
  }
  function stopRecorded(immediately){
    const player=recordedPlayer;
    if(!player)return;
    recordedPlayer=null;player.closed=true;
    if(Number.isFinite(player.audio.currentTime))recordedPositions.set(player.track,player.audio.currentTime);
    const release=()=>{
      player.audio.pause();player.node?.disconnect?.();player.bus?.disconnect?.();
      player.audio.removeAttribute?.('src');player.audio.load?.();
    };
    if(immediately||!player.node)release();else setTimeout(release,200);
  }
  function silence(immediately=false){
    playbackVersion++;
    resumeRequest?.controller?.abort();resumeRequest=null;
    if(clock){clearInterval(clock);clock=null;}
    stopRecorded(immediately);
    fadeBus();nextTime=0;
  }
  function setup(){
    if(!context){
      const Engine=root.AudioContext||root.webkitAudioContext;if(!Engine)return;
      context=new Engine();compressor=context.createDynamicsCompressor();
      compressor.threshold.value=-17;compressor.knee.value=12;compressor.ratio.value=2.5;
      compressor.attack.value=.006;compressor.release.value=.23;compressor.connect(context.destination);
    }
    if(master)return;
    master=context.createGain();master.gain.value=0;
    if(battle==='memory-thief'){
      memoryFilter=context.createBiquadFilter();memoryFilter.type='lowpass';
      memoryFilter.Q.value=.55;
      memoryFilter.frequency.value=memoryMix[memoryPhase][0];
      master.connect(memoryFilter);memoryFilter.connect(compressor);
    }else master.connect(compressor);
    const echo=context.createDelay(.7);echo.delayTime.value=.28;
    const feedback=context.createGain();feedback.gain.value=.14;
    const tone=context.createBiquadFilter();tone.type='lowpass';tone.frequency.value=1200;
    echo.connect(tone);tone.connect(feedback);feedback.connect(echo);
    echoInput=context.createGain();echoInput.gain.value=.18;
    echoInput.connect(echo);echo.connect(master);
  }
  function voice(midi,when,duration,volume,kind='strings'){
    if(!context)return;
    const env=context.createGain();env.gain.setValueAtTime(.0001,when);
    const attack=kind==='flute'?.10:kind==='harp'?.006:kind==='pluck'?.008:kind==='bell'?.012:kind==='drone'?.22:kind==='reed'?.035:.055;
    env.gain.exponentialRampToValueAtTime(Math.max(.0002,volume),when+attack);
    env.gain.setTargetAtTime(.0001,when+Math.max(attack+.02,duration*.6),
      kind==='drone'?.27:kind==='harp'?.10:kind==='pluck'?.052:.12);
    const low=context.createBiquadFilter();low.type='lowpass';
    low.frequency.value=kind==='harp'?3100:kind==='flute'?1750:kind==='bell'?2500:kind==='drone'?700:kind==='pluck'?1950:kind==='reed'?1550:1050;
    low.Q.value=kind==='bell'?.9:.42;
    low.connect(env);env.connect(master);
    if(kind!=='drone')env.connect(echoInput);
    for(let i=0;i<(['bell','pluck','reed','flute','harp'].includes(kind)?1:2);i++){
      const osc=context.createOscillator();osc.type=kind==='bell'||kind==='flute'?'sine':kind==='pluck'||kind==='harp'?'triangle':kind==='reed'?'square':i?'triangle':'sawtooth';
      osc.frequency.setValueAtTime(noteHz(midi),when);
      osc.detune.value=i?6:0;osc.connect(low);osc.start(when);osc.stop(when+duration+.75);
    }
  }
  function strike(when,hard=false){
    if(!context)return;
    const osc=context.createOscillator(),env=context.createGain();
    osc.type='sine';osc.frequency.setValueAtTime(hard?115:80,when);
    osc.frequency.exponentialRampToValueAtTime(hard?39:46,when+.16);
    env.gain.setValueAtTime(hard?.35:.22,when);
    env.gain.exponentialRampToValueAtTime(.001,when+.30);
    osc.connect(env);env.connect(master);osc.start(when);osc.stop(when+.32);
  }
  function hiss(when){
    if(!context)return;
    const count=Math.floor(context.sampleRate*.16),data=context.createBuffer(1,count,context.sampleRate);
    const samples=data.getChannelData(0);for(let i=0;i<count;i++)samples[i]=(Math.random()*2-1)*Math.exp(-i/count*7);
    const src=context.createBufferSource();src.buffer=data;
    const high=context.createBiquadFilter();high.type='highpass';high.frequency.value=950;
    const gain=context.createGain();gain.gain.value=.085;
    src.connect(high);high.connect(gain);gain.connect(master);src.start(when);
  }
  const ordinary={tempo:104,roots:[38,38,34,36],line:[50,53,57,53,50,55,57,55,48,53,57,60,48,55,57,53]};
  const moon={tempo:93,roots:[38,39,34,36],line:[74,69,66,69,72,67,63,67,70,65,62,65,69,63,60,63]};
  // The Crooked Crown: a lopsided 6/8 cellar march. The opening
  // D–Eb–A figure comes back after a climbing, more frantic middle.
  // A raised C# in the final bar turns the loop back into D.
  const duke={tempo:108,roots:[38,38,39,33,34,38,39,33],line:[
    [62,63,69,0,65,63],[62,0,57,62,0,60],
    [63,65,70,0,67,65],[64,0,61,58,57,0],
    [70,69,65,74,0,72],[69,65,63,62,0,57],
    [63,67,70,75,74,70],[69,0,64,61,58,61],
  ]};
  // Hand-composed four-bar phrases; bars five to eight add an answer voice.
  // A zero is a rest, not a MIDI note. The pulse grid, harmony, lead,
  // accompaniment and percussion all belong to each individual cue.
  const cue=(title,tempo,meter,roots,line,lead,back,accents,register=0)=>({title,tempo,meter,roots,line,lead,back,accents,register});
  const cues={
    'memory-thief':cue('The Unwinding Thread',73,8,[50,46,43,45],
      [[74,0,0,69,0,72,0,0],[74,0,0,70,0,65,0,0],
       [71,0,0,67,0,74,0,0],[73,0,0,69,0,64,0,0]],'bell','strings',[0,5]),
    healer:cue('Alden’s Hearth',63,6,[45,41,48,43],[[69,0,72,76,0,74],[72,0,69,65,0,0],[67,0,72,74,0,76],[74,0,71,67,0,0]],'harp','flute',[]),
    'healer-haunted':cue('Breathing Floorboards',51,8,[45,46,41,40],[[69,0,0,70,0,0,64,0],[70,0,0,0,67,0,65,0],[65,0,69,0,0,68,0,0],[64,0,0,68,0,71,0,0]],'bell','drone',[]),
    'mara-counter':cue('The Copper Kettle',74,6,[50,46,53,45,50,43,46,45],[
      [69,0,65,64,62,0],[65,69,0,70,0,65],[72,0,69,67,65,0],[64,0,61,0,64,67],
      [69,74,0,72,69,65],[67,0,70,69,0,67],[65,0,62,65,67,0],[64,61,0,57,0,0]
    ],'harp','pluck',[]),
    tavern:cue('Lanterns at Closing',82,6,[43,48,50,43],[[67,71,74,0,71,67],[72,0,76,74,0,72],[69,74,78,0,76,74],[71,0,69,67,0,0]],'pluck','harp',[]),
    shop:cue('Coins in the Sawdust',76,8,[48,45,41,43],[[72,0,76,79,0,76,74,0],[72,0,69,0,72,74,0,0],[77,76,72,0,69,0,72,0],[74,0,71,74,79,0,0,0]],'harp','pluck',[]),
    'forest-cottage':cue('The Bellkeeper’s Rest',54,6,[50,46,43,45],[[74,0,0,77,0,76],[70,0,74,0,0,0],[67,0,74,79,0,77],[76,0,73,0,69,0]],'bell','strings',[]),
    'house-books':cue('Dust Between the Pages',61,8,[47,50,43,46],[[71,0,74,0,78,0,76,0],[74,0,0,77,81,0,0,0],[79,0,76,74,0,71,0,0],[70,0,77,0,73,0,0,0]],'flute','harp',[]),
    'west-cottage':cue('The Last Morning',58,6,[48,45,41,43],[[76,0,79,84,0,83],[81,0,76,79,0,76],[77,0,81,84,0,81],[79,0,74,71,0,0]],'flute','harp',[],12),
    'alchemist-workshop':cue('Glass and Copper',78,8,[46,49,44,45],[[70,73,0,77,0,76,0,73],[73,0,80,0,77,76,0,0],[68,0,72,75,0,72,76,0],[69,0,72,76,0,78,0,0]],'bell','pluck',[]),
    'garden-roots':cue('Green Beneath the Stone',49,8,[40,48,43,38],[[64,0,0,67,0,71,0,0],[72,0,0,67,64,0,0,0],[67,0,71,0,74,0,76,0],[69,0,65,0,62,0,0,0]],'flute','drone',[]),
    forest:cue('Under the Boughs',56,8,[45,43,48,46],[[69,0,72,0,76,0,0,0],[67,0,0,74,0,72,0,0],[72,0,76,79,0,76,0,0],[70,0,74,0,77,0,0,0]],'flute','pluck',[]),
    fishing:cue('Still Water',66,6,[48,43,45,41],[[72,0,76,79,0,0],[71,0,74,0,79,0],[81,0,76,72,0,0],[77,0,69,72,0,0]],'harp','bell',[]),
    swimming:cue('Run of the River',96,6,[50,48,46,45],[[74,77,0,81,77,76],[72,76,0,79,76,74],[70,74,0,77,74,72],[69,72,76,81,0,0]],'flute','harp',[0]),
    diving:cue('Down Into Blue',52,8,[38,41,46,45],[[74,0,0,69,0,65,0,0],[72,0,0,67,0,0,65,0],[70,0,0,74,0,0,77,0],[76,0,0,69,0,64,0,0]],'bell','drone',[]),
    'moth-talk':cue('Two Voices, One Cat',59,6,[45,46,45,40],[[69,72,76,0,70,0],[77,0,70,0,73,0],[69,72,0,76,0,70],[68,0,71,0,64,0]],'flute','bell',[]),
    'moth-scratch':cue('Nine Claws',119,6,[45,46,40,45],[[76,0,70,73,0,69],[77,76,0,70,0,72],[68,71,74,0,76,0],[81,0,76,70,0,68]],'pluck','reed',[0,3,5]),
    'sluice-warden':cue('Gears Below the Mill',88,8,[38,39,42,33],[[62,0,69,0,65,62,0,0],[63,0,70,0,66,63,0,0],[66,0,73,72,0,69,66,0],[69,0,64,61,0,58,61,0]],'bell','reed',[0,3,6]),
    'sluice-chamber':cue('Water Behind the Gate',52,6,[38,41,39,33],[[62,0,0,69,0,0],[65,0,72,0,0,0],[63,0,67,70,0,0],[64,0,61,0,57,0]],'bell','drone',[]),
    'river-wraith':cue('Gold Eyes Below',79,6,[40,41,46,35],[[64,0,71,65,0,70],[65,0,68,73,0,0],[70,69,0,65,0,62],[66,0,63,60,0,59]],'flute','drone',[0,4]),
    slime:cue('Something Wobbles',92,6,[48,45,43,48],[[60,0,67,64,0,62],[57,0,64,60,0,0],[59,62,67,0,62,0],[60,64,0,67,0,0]],'pluck','harp',[0]),
    beetle:cue('Mossplate',112,8,[43,46,41,43],[[67,0,0,70,67,0,65,0],[70,0,74,0,77,0,74,0],[65,0,68,72,0,68,65,0],[67,0,74,0,70,67,0,0]],'harp','pluck',[0,3,6]),
    rat:cue('Teeth in the Bracken',126,6,[45,41,43,40],[[69,72,0,67,69,0],[65,69,72,0,69,0],[67,70,0,74,70,0],[64,0,68,71,0,68]],'pluck','strings',[0,4]),
    crow:cue('Three Cries Above',107,8,[47,43,45,42],[[83,0,78,0,74,0,0,0],[79,0,74,0,71,0,0,0],[81,0,76,0,72,0,0,0],[78,77,0,73,0,0,66,0]],'reed','pluck',[0,5]),
    hound:cue('A Hunt Without Footprints',119,8,[38,37,34,33],[[62,0,61,0,57,0,53,0],[61,0,64,0,56,0,58,0],[58,0,65,0,62,0,53,0],[57,0,58,61,0,64,0,0]],'strings','drone',[0,2,4,6]),
    veilmoth:cue('A Thousand Little Eyes',97,6,[42,45,38,41],[[78,81,0,84,81,0],[81,84,86,0,83,0],[74,77,81,0,79,77],[77,76,0,72,0,75]],'bell','flute',[0]),
    'briar-husk':cue('Thorns Underfoot',83,6,[38,41,43,37],[[62,0,65,0,61,0],[65,0,68,67,0,0],[67,66,0,62,0,0],[61,0,64,62,0,0]],'strings','drone',[0,4]),
    'seedglass-spider':cue('Seeds on Silk',105,8,[47,50,45,43],[[83,0,78,0,86,81,0,0],[86,81,0,78,0,74,0,0],[81,0,76,83,0,78,0,0],[79,74,0,71,0,78,0,0]],'bell','flute',[0,6]),
    'briar-revenant':cue('Roots That Walk',77,8,[40,44,41,47],[[64,0,67,68,0,0,63,0],[68,0,71,0,75,0,0,0],[65,0,68,0,72,71,0,0],[71,0,66,0,63,0,62,0]],'strings','drone',[0,5]),
    candlegrin:cue('Grin in the Wick',112,6,[48,49,44,43],[[72,76,75,0,79,0],[73,77,76,0,80,0],[68,72,71,0,75,0],[67,71,72,74,0,0]],'bell','reed',[0,3]),
    'cellar-rats':cue('Under the Pantry',114,6,[38,36,39,33],[[62,0,65,62,0,57],[60,63,0,60,55,0],[63,65,67,0,63,0],[61,0,64,58,57,0]],'pluck','strings',[0,5]),
    'ink-wraith':cue('Ink Across the Names',83,8,[47,46,43,42],[[71,0,78,0,77,0,73,0],[70,0,77,0,76,73,0,0],[67,0,74,0,73,0,71,0],[66,0,69,73,0,76,0,0]],'harp','strings',[0,4]),
    bellwraith:cue('The Stolen Peal',72,6,[38,46,43,45],[[74,0,0,68,0,0],[70,0,0,77,0,0],[67,0,70,0,78,0],[69,0,76,0,73,0]],'bell','drone',[0,3]),
    listener:cue('The Held Breath',75,8,[45,44,47,40],[[0,69,0,0,70,0,64,0],[0,68,0,0,71,0,63,0],[0,71,0,0,72,0,66,0],[0,64,0,0,68,71,0,0]],'flute','strings',[3,7]),
    'night-witness':cue('The Night Knows Your Name',66,8,[38,39,33,34],[[74,0,73,0,68,0,62,0],[75,0,74,0,69,0,63,0],[69,0,76,0,72,0,64,0],[70,0,77,0,73,0,61,0]],'strings','bell',[0,4,7]),
    'cottage-wisp':cue('Wick in the Wall',91,6,[45,48,43,40],[[81,0,76,0,84,0],[79,0,84,0,88,0],[79,0,74,0,83,0],[76,0,71,0,80,0]],'bell','flute',[0]),
    'cursed-hairball':cue('Lint on a Rampage',132,6,[41,46,48,41],[[65,69,0,72,69,65],[70,0,74,77,74,0],[72,73,74,0,67,0],[65,72,69,65,0,0]],'harp','pluck',[0,2,4]),
    shadecat:cue('The Shadow in Moth',94,6,[45,46,45,40],[[69,72,76,0,70,69],[77,0,70,73,0,77],[81,79,76,72,0,70],[68,71,74,76,0,68]],'reed','bell',[0,3]),
    goblin:cue('Toll by the Bridge',115,8,[43,41,46,43],[[67,0,70,74,0,70,65,0],[65,0,69,72,0,69,65,0],[70,74,0,77,74,0,70,0],[67,0,74,73,0,70,67,0]],'reed','pluck',[0,2,5]),
    bandit:cue('Steel on the Road',108,8,[45,48,43,40],[[69,0,72,0,76,74,0,69],[72,76,79,0,77,76,0,0],[67,0,71,74,0,71,67,0],[64,67,68,0,71,0,68,0]],'strings','pluck',[0,4,6]),
    knight:cue('The Iron Oath',92,8,[38,46,43,45],[[62,0,69,0,74,0,0,0],[70,0,77,0,74,0,0,0],[67,0,74,0,79,0,77,0],[69,0,76,0,73,0,61,0]],'reed','strings',[0,2,4,6]),
    guardian:cue('Ancient Stone',64,8,[36,37,39,35],[[60,0,67,0,0,66,0,0],[61,0,68,0,0,67,0,0],[63,0,70,0,0,69,0,0],[59,0,66,0,0,62,0,0]],'strings','bell',[0,4])
  };
  const cueBookmarks=new Map();
  cues.puzzle={...cues['house-books'],title:'Puzzle'};
  cues.mystery={...cues['sluice-chamber'],title:'Something Hidden'};
  // Filter cutoff and level for the road encounter. Its score keeps the
  // same pulse as it recedes; only close, diegetic sounds survive the cut.
  const memoryMix={
    fight:[18000,1],still:[360,.33],reach:[260,.27],draw:[740,.33],
    portrait:[1800,.5],dissolve:[750,.38],loss:[180,0],empowered:[840,.61]
  };
  function level(){
    const sceneLevel=battle==='memory-thief'?memoryMix[memoryPhase][1]:1;
    return (kind==='battle'?.88:.42)*mix*sceneLevel*(getCue()?.level?.()??1);
  }
  function memoryBeat(phase){
    if(battle!=='memory-thief'||!Object.hasOwn(memoryMix,phase)||memoryPhase===phase)return;
    memoryPhase=phase;
    if(!memoryFilter||quiet()||context.state!=='running')return;
    const now=context.currentTime;
    memoryFilter.frequency.setTargetAtTime(memoryMix[phase][0],now,.26);
    master.gain.setTargetAtTime(level(),now,phase==='fight'?.35:.18);
    if(phase==='draw'){
      voice(69,now,1.8,.084,'flute');
      voice(70,now+.42,1.9,.064,'flute');
    }else if(phase==='portrait'){
      // The compass has a little two-note ring. Only the first note
      // returns as the face dissolves, leaving its answer missing.
      voice(74,now+.18,.9,.13,'bell');voice(69,now+1.09,1,.1,'harp');
    }else if(phase==='dissolve')voice(74,now,1.65,.105,'bell');
    else if(phase==='empowered'){
      voice(45,now,2.1,.14,'drone');voice(52,now+.2,1.8,.095,'strings');
    }
  }
  function mediaLevel(){return recordedLevels[battle]*mix*(getCue()?.level?.()??1);}
  function refreshLevel(){
    if(master&&context?.state==='running'&&!quiet())master.gain.setTargetAtTime(level(),context.currentTime,.12);
    if(recordedPlayer&&!recordedPlayer.node)recordedPlayer.audio.volume=Math.max(0,Math.min(1,mediaLevel()));
  }
  const colors={voice,strike};
  const getCue=()=>Object.hasOwn(cues,battle)?cues[battle]:null;
  const score=()=>battle==='duke'?duke:battle==='shades'?moon:ordinary;
  const pulse=()=>{
    const c=getCue();
    return c?60/c.tempo/(c.subdivision||(c.meter===6?3:2)):60/score().tempo/(battle==='duke'?3:2);
  };
  function scheduleCue(c,n,when){
    if(c.render){c.render(n,when,pulse(),colors);return;}
    const bar=Math.floor(n/c.meter),idx=bar%c.roots.length,pos=n%c.meter,dt=pulse();
    const r=c.roots[idx],note=c.line[idx][pos],half=c.meter/2,answer=bar%c.roots.length!==bar%(2*c.roots.length);
    const ambient=kind!=='battle';
    if(!pos){
      voice(r+(ambient?0:-12),when,c.meter*dt,.066,'drone');
      if(!ambient||c.back==='drone')voice(r+7,when,c.meter*dt,.025,'drone');
    }
    if(pos===0||pos===half||(!ambient&&pos===c.meter-2)){
      voice(r+12+(pos===half?7:pos?12:0)+c.register,when,dt*(ambient?2.5:1.4),ambient?.059:.084,c.back);
    }
    if(note){
      voice(note,when,dt*(c.lead==='flute'?1.9:1.1),ambient?.080:.094,c.lead);
      if(answer&&(pos===0||pos===half)&&c.back!=='drone')voice(note-12,when,dt*1.45,.026,c.back);
    }
    if(c.accents.includes(pos)){
      if(pos===0||!ambient)strike(when,!ambient&&pos===0);
      if(!ambient&&answer&&pos===c.accents.at(-1))hiss(when);
    }
  }
  function scheduleDuke(n,when){
    const bar=Math.floor(n/6)%duke.roots.length,p=n%6,root=duke.roots[bar],dt=pulse();
    if(p===0){
      voice(root-12,when,dt*6,.084,'drone');
      voice(root+12,when,dt*2.6,.101,'pluck');
      strike(when,true);
    }
    if(p===3){
      voice(root+7,when,dt*2.3,.079,'pluck');
      if(bar>=4||bar===1)strike(when);
    }
    if(p===2||p===5)voice(root+(p===2?19:12),when,dt*.7,.049,'pluck');
    if(p===4&&bar>=4)hiss(when);
    const note=duke.line[bar][p];
    if(note){
      voice(note,when,dt*(p===3?1.35:1.08),p===0||p===3?.039:.027,'reed');
      if(bar>=4&&(p===0||p===3))voice(note-12,when,dt*1.3,.046,'pluck');
    }
  }
  function schedule(n,when){
    if(battle==='memory-thief'&&!['fight','still','reach'].includes(memoryPhase))return;
    if(battle==='duke'){scheduleDuke(n,when);return;}
    const c=getCue();if(c){scheduleCue(c,n,when);return;}
    const s=score();
    const bar=Math.floor(n/8)%4,beat=n%8,root=s.roots[bar];
    const length=60/s.tempo/2;
    if(beat===0){voice(root-12,when,length*8,.085,'drone');voice(root+7,when,length*8,.031,'drone');}
    if(beat%2===0){voice(root,when,length*1.7,.068);strike(when,beat===0);}
    if(beat===4)hiss(when);
    const note=s.line[n%16];
    if(battle==='shades'){
      if(beat%2===0)voice(note,when,length*2,.077,'bell');
      if(beat%4===2)voice(note-12,when,length*1.7,.036);
    }else{
      voice(note,when,length*.86,.038);
      if(beat===7)voice(note+12,when,length*1.5,.022,'bell');
    }
  }
  function scheduleAhead(){
    if(quiet()||recordedTrack()||!context||context.state!=='running')return;
    if(nextTime<context.currentTime-.2)nextTime=context.currentTime+.05;
    const spacing=pulse();
    for(let limit=0;nextTime<context.currentTime+.30&&limit<3;limit++){
      schedule(step++,nextTime);nextTime+=spacing;
    }
  }
  function resume(){
    if(quiet())return Promise.resolve();
    if(root.navigator?.userActivation?.isActive||root.navigator?.userActivation?.hasBeenActive)gestureSeen=true;
    const track=recordedTrack();
    // A scene selected by boot or an async quest callback must not fetch audio
    // until this page has actually received a player gesture.
    if(track&&!gestureSeen)return Promise.resolve();
    if(resumeRequest)return resumeRequest.promise;
    const request={version:playbackVersion,controller:null,promise:null};
    resumeRequest=request;
    const current=()=>request.version===playbackVersion&&!quiet();
    request.promise=(async()=>{
      try{
        setup();
        // Resume Web Audio while activation is still live, before fetching.
        if(context&&context.state!=='running')await context.resume();
        if(!current())return;
        if(track){
          // Effects remain available while the compressed music is loading.
          refreshLevel();
          let player=recordedPlayer;
          if(!player){
            request.controller=new AbortController();
            const source=await root.WillowmereRecordedMusic.load(track,{signal:request.controller.signal});
            if(!current())return;
            const audio=new MediaAudio();
            audio.preload='none';audio.loop=true;audio.setAttribute?.('playsinline','');
            player={audio,track,node:null,bus:null,closed:false};recordedPlayer=player;
            audio.addEventListener('loadedmetadata',()=>{
              const position=recordedPositions.get(track);
              if(!player.closed&&Number.isFinite(position)&&position>0&&Number.isFinite(audio.duration)&&audio.duration>0)
                audio.currentTime=Math.min(position,Math.max(0,audio.duration-.25));
            },{once:true});
            audio.addEventListener('error',()=>{if(recordedPlayer===player){unlocked=false;updateButton();}});
            audio.src=source;
            if(context?.createMediaElementSource&&master){
              player.node=context.createMediaElementSource(audio);player.bus=context.createGain();
              player.bus.gain.value=0;player.node.connect(player.bus);player.bus.connect(master);audio.volume=1;
            }else audio.volume=Math.max(0,Math.min(1,mediaLevel()));
          }
          await player.audio.play();
          if(!current()||recordedPlayer!==player||player.closed){player.audio.pause();return;}
          unlocked=!player.audio.paused;
          if(player.bus)player.bus.gain.setTargetAtTime(recordedLevels[battle]/(kind==='battle'?.88:.42),context.currentTime,.12);
          refreshLevel();
        }else if(context&&master){
          unlocked=context.state==='running';
          if(unlocked){
            refreshLevel();
            nextTime=Math.max(nextTime,context.currentTime+.045);
            if(!clock)clock=setInterval(scheduleAhead,100);
            scheduleAhead();
          }
        }
      }catch{if(current())unlocked=false;}
      finally{if(resumeRequest===request)resumeRequest=null;updateButton();}
    })();
    updateButton();
    return request.promise;
  }
  function select(id,isEmbedded=false){
    const selected=id==='rat-duke'?'duke':id==='moonshade'||id==='shade-bed'?'shades':
      Object.hasOwn(cues,id)?id:id?'ordinary':'';
    if(battle===selected&&embedded===isEmbedded){
      if(embedded&&preference()!==enabled)sync();
      return;
    }
    const bookmark=getCue()?.resumeKey;
    if(bookmark)cueBookmarks.set(bookmark,step);
    silence();battle=selected;step=cueBookmarks.get(getCue()?.resumeKey)||0;embedded=isEmbedded;mix=1;
    memoryPhase='fight';
    kind=sceneIds.has(selected)?'ambient':'battle';
    enabled=preference();unlocked=!!context&&context.state==='running'&&!recordedTrack();
    if(battle)interfaceButton();
    updateButton();
    if(enabled&&(gestureSeen||unlocked||root.navigator?.userActivation?.isActive))void resume();
  }
  function setEnabled(value){
    enabled=!!value;
    try{localStorage.setItem(key(),enabled?'1':'0');}catch{}
    if(enabled)void resume();else{silence(true);unlocked=false;}
    updateButton();
  }
  function sync(){
    enabled=preference();
    if(!enabled){silence(true);unlocked=false;}else void resume();
    updateButton();
  }
  function stop(){silence();battle='';step=0;updateButton();}
  function onGesture(e){
    if(e.target===button||e.target?.closest?.('#music-toggle,[data-west-mute]'))return;
    gestureSeen=true;
    if(battle&&enabled&&!unlocked)void resume();
  }
  document.addEventListener('pointerdown',onGesture,{capture:true,passive:true});
  document.addEventListener('click',onGesture,{capture:true,passive:true});
  document.addEventListener('keydown',onGesture);
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){silence(true);unlocked=false;updateButton();}
    else if((gestureSeen||context?.state==='running')&&battle&&enabled)void resume();
  });
  // Don't lose cue selection when mobile restores this page from back/forward cache.
  root.addEventListener('pagehide',()=>{pageActive=false;silence(true);unlocked=false;});
  root.addEventListener('pageshow',()=>{pageActive=true;if((gestureSeen||context?.state==='running')&&battle&&enabled)void resume();});
  const sceneIds=new Set(['healer','healer-haunted','tavern','mara-counter','shop','forest-cottage','house-books',
    'west-cottage','alchemist-workshop','garden-roots','sluice-chamber','forest','fishing','swimming','diving','moth-talk','puzzle','mystery']);
  root.WillowmereBattleMusic={start:id=>select(id),scene:id=>select(id,true),stop,resume,sync,setEnabled,memoryBeat,
    registerScores(scores){
      for(const score of scores){
        if(!Object.hasOwn(cues,score.id)){
          cues[score.id]=score;
          if(score.ambient)sceneIds.add(score.id);
        }
      }
    },
    refreshLevel,
    // Short room effects share the score's mute, visibility and fade bus.
    effect(play){if(!quiet()&&master&&context?.state==='running')play(context,master);},
    duck(value){
      if(!embedded)return;
      const next=1-Math.max(0,Math.min(.95,value));
      if(Math.abs(next-mix)<.025&&!(next===1&&mix!==1))return;
      mix=next;
      if(master&&unlocked&&enabled)master.gain.setTargetAtTime(level(),context.currentTime,.16);
      if(recordedPlayer&&!recordedPlayer.node)recordedPlayer.audio.volume=Math.max(0,Math.min(1,mediaLevel()));
    },
    status:()=>({battle,enabled,unlocked,track:recordedTrack()||'',loading:!!resumeRequest&&!!recordedTrack(),contextState:context?.state||'none'})};
  const room=(root.location?.pathname||'').split('/')[1];
  const boot=()=>{
    if(battle) return;
    if(room==='healer')select('healer-haunted');
    else if(room==='sluice-warden')select('sluice-chamber');
    else if(sceneIds.has(room))select(room);
  };
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});
  else boot();
})();

;
