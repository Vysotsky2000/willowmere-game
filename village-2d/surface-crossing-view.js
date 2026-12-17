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
