/* Fetch uses the cottage floor as a number line. The last good throw is the
 * starting distance for the next one. Play never changes a hero or a quest. */
(function(root){
  'use strict';
  const clamp=n=>Math.max(0,Math.min(1,n));
  const mix=(a,b,t)=>a+(b-a)*t;
  const ease=t=>t*t*(3-2*t);
  const start={x:193,y:592,w:133,angle:-.13};
  const rest={x:91,y:539,w:143,face:1,pose:0,lift:0};

  function round(from=4,change=2){
    const to=from+change,near=2+(to-2)%3;
    return {from,change,to,spots:[near,near+3,near+6]};
  }
  function next(last,random=Math.random){
    const from=last.to;
    const sign=from<=4?1:from>=8?-1:-Math.sign(last.change);
    const reach=Math.min(4,sign>0?10-from:from-2);
    // Avoid bouncing between the same two distances for a whole game.
    const steps=[1,2,3,4].filter(n=>n<=reach&&n!==Math.abs(last.change));
    return round(from,sign*steps[Math.floor(random()*steps.length)]);
  }

  // All positions, including the tap centres, use the same 400 × 640 floor.
  const spot=n=>({x:291-7*n,y:580-28*n});
  function mouth(p){
    // Contact point on each 224 × 172 crop of the original house-pip atlas.
    return {x:p.x+p.face*p.w*(p.pose?84:85)/224,
      y:p.y-p.lift-p.w*(p.pose?108:118)/224,w:p.w*.62,angle:.15*p.face};
  }
  function motion(distance,hit,elapsed,reduced=false){
    const mark=spot(distance),size=138-distance*4;
    const target={...mark,x:mark.x+size*85/224,w:size,face:-1,pose:0,lift:0};
    const reach=570+distance*36,collect=reach+(hit?520:890),drop=collect+620;
    const end=drop+530;
    // Reduced motion keeps the landing and pickup readable as still poses.
    const ms=reduced?(elapsed<230?reach*.44:elapsed<700?reach+80:
      elapsed<1060?collect+290:end):elapsed;
    const beat=Math.floor(ms/95)%2;
    let dog={...target},stick,phase;
    if(ms<reach){
      const t=ms/reach,run=ease(clamp((t-.06)/(hit ? .79 : .98)));
      phase='flight';
      dog.x=mix(rest.x,target.x,run);dog.y=mix(rest.y,mark.y,run);
      dog.w=mix(rest.w,size,run);dog.face=run>.958?-1:1;
      dog.pose=run<1?beat:0;
      const leap=hit?clamp((t-.76)/.24):0;
      dog.lift=29*Math.sin(leap*Math.PI/2)+(run<1?3*beat:0);
      const height=hit?size*118/224+29:0;
      const ground=mix(start.y,mark.y,t);
      stick={x:mix(start.x,mark.x,t),y:ground-4*t*(1-t)*119-height*t,
        ground,w:mix(start.w,size*.62,t),angle:start.angle+t*Math.PI*2};
    }else if(ms<collect){
      const age=ms-reach;
      phase=hit?'catch':'bounce';
      if(hit){
        dog.lift=29*Math.cos(clamp(age/240)*Math.PI/2);
        stick=mouth(dog);
      }else{
        // A missed throw bounces on the boards. Pip waits for it, then
        // flicks it up with his paw before carrying it back for another go.
        const b=clamp(age/440),pick=clamp((age-480)/270);
        dog.pose=age>310&&age<585?1:0;
        const jaw=mouth(dog);
        stick={...jaw,x:mark.x,y:mix(mark.y,jaw.y,pick)-Math.abs(Math.sin(b*Math.PI*2))*33*(1-b)
          -Math.sin(pick*Math.PI)*16,ground:mark.y,angle:mix(.22,jaw.angle,pick)};
      }
    }else if(ms<end){
      const t=clamp((ms-collect)/620),back=ease(t);
      const trot=clamp((ms-drop)/430);
      phase=ms<drop?'bring':'drop';
      dog.x=mix(mix(target.x,247,back),rest.x,ease(trot));
      dog.y=mix(mark.y,rest.y,back);dog.w=mix(size,rest.w,back);
      dog.pose=trot===1?0:beat;dog.face=trot>.94?1:-1;
      dog.lift=dog.pose*4;
      stick=mouth(dog);
      if(ms>=drop){
        const u=clamp((ms-drop)/300);
        stick={...start,y:mix(rest.y-rest.w*118/224,start.y,u*u),
          w:mix(rest.w*.62,start.w,u),ground:start.y};
      }
    }else return {phase:'ready',dog:rest,stick:start};
    return {phase,dog,stick};
  }

  function paint(ctx,art,dog=rest,stick=start,aim){
    ctx.clearRect(0,0,400,640);
    function shade(x,y,w){
      ctx.fillStyle='#1d0d0796';ctx.beginPath();
      ctx.ellipse(x,y,w*.41,w*.054,0,0,Math.PI*2);ctx.fill();
    }
    if(aim){
      ctx.save();ctx.setLineDash([2,12]);ctx.lineCap='round';ctx.lineWidth=3;
      ctx.strokeStyle='#ffe9ad';ctx.beginPath();ctx.moveTo(start.x,start.y);
      ctx.quadraticCurveTo((start.x+aim.x)/2+20,aim.y-112,aim.x,aim.y);
      ctx.stroke();ctx.restore();
    }
    shade(dog.x,dog.y,dog.w-dog.lift);
    if(stick.ground||stick===start)shade(stick.x,stick.ground||stick.y+9,stick.w*.77);
    ctx.save();
    ctx.translate(dog.x,dog.y-dog.lift);ctx.scale(dog.face,1);
    const u=dog.w/224;
    ctx.drawImage(art.pip,dog.pose*224,0,224,172,-112*u,-165*u,dog.w,172*u);
    ctx.restore();
    ctx.save();ctx.translate(stick.x,stick.y);ctx.rotate(stick.angle);
    const h=stick.w*art.twig.naturalHeight/art.twig.naturalWidth;
    ctx.drawImage(art.twig,-stick.w/2,-h/2,stick.w,h);
    ctx.restore();
  }

  function open({active,pause}){
    if(!active()||document.getElementById('pip-fetch'))return;
    const scene=document.createElement('section'),world=document.getElementById('east-world');
    scene.id='pip-fetch';
    scene.setAttribute('aria-label','Fetch with Pip');
    scene.innerHTML=`
      <div class="pf-room">
        <header><div><h2>Fetch with Pip</h2><span class="pf-count"></span></div>
          <button type="button" class="pf-leave">Leave</button></header>
        <div class="pf-field">
          <img class="pf-home" alt="">
          <img class="pf-oren" alt="Oren by the fire">
          <p class="pf-words" role="status"></p>
          <div class="pf-spots" role="group" aria-label="Throw to a spot"></div>
          <canvas width="800" height="1280" aria-hidden="true"></canvas>
          <button type="button" class="pf-stick" aria-label="Pick up the stick" aria-pressed="false" hidden></button>
        </div>
        <footer><strong class="pf-length"></strong><span class="pf-note" role="status">Getting the stick…</span>
          <button type="button" class="pf-again" hidden>Play again</button></footer>
      </div>`;
    const get=s=>scene.querySelector(s);
    const words=get('.pf-words'),note=get('.pf-note'),length=get('.pf-length'),again=get('.pf-again');
    const field=get('.pf-field'),spots=get('.pf-spots'),pick=get('.pf-stick');
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    const art={home:get('.pf-home'),oren:get('.pf-oren'),pip:new Image(),twig:new Image()};
    const ctx=get('canvas').getContext('2d');ctx.scale(2,2);
    const life=new AbortController(),options={signal:life.signal};
    let q=round(),count=0,frame=0,hold=null,held=false,first=true;
    pause(true);
    world.inert=true;
    document.body.append(scene);
    const token=Date.now();
    try{
      history[history.state?.pipFetch?'replaceState':'pushState']({...history.state,pipFetch:token},'');
    }catch{}
    function leave(event){
      if(life.signal.aborted)return;
      life.abort();cancelAnimationFrame(frame);
      scene.remove();world.inert=false;pause(false);
      const use=document.getElementById('east-interact');
      (use.hidden?document.getElementById('east-scene'):use).focus({preventScroll:true});
      if(event?.type!=='pagehide'&&history.state?.pipFetch===token)history.back();
    }
    get('.pf-leave').onclick=leave;
    get('.pf-leave').focus({preventScroll:true});
    addEventListener('keydown',e=>{
      if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();leave();}
    },{...options,capture:true});
    addEventListener('popstate',leave,options);
    addEventListener('pagehide',leave,options);
    addEventListener('storage',()=>{if(!active())leave();},options);

    function score(catches){
      get('.pf-count').textContent='Catches '+catches+' / 3';
    }
    function ready(){
      scene.dataset.phase='ready';
      score(count);
      pick.hidden=count===3;
      spots.replaceChildren();
      paint(ctx,art);
      if(count===3){
        words.textContent='He used to bring it only to me.';
        length.textContent='';note.textContent='Pip puts the stick at your feet.';
        again.hidden=false;again.focus({preventScroll:true});
        return;
      }
      words.textContent=(first?'I threw it ':'That went ')+q.from+' steps. Go '+Math.abs(q.change)+
        (q.change>0?' farther!':' closer!');
      length.textContent=q.from+(q.change>0?' + ':' − ')+Math.abs(q.change);
      note.textContent='Tap a spot to throw.';
      // Count forward or back from the last throw, one step per tick.
      for(let n=2;n<=10;n++){
        const at=spot(n),tick=document.createElement('span');
        tick.className='pf-step';
        tick.setAttribute('aria-hidden','true');
        tick.style.left=(at.x-66)/4+'%';tick.style.top=at.y/6.4+'%';
        if(n===q.from)tick.textContent=n;
        spots.append(tick);
      }
      for(const n of q.spots){
        const at=spot(n),b=document.createElement('button');
        b.type='button';b.className='pf-spot';b.textContent=n;
        b.setAttribute('aria-label','Throw '+n+' steps');
        b.style.left=at.x/4+'%';b.style.top=at.y/6.4+'%';
        b.onclick=()=>toss(b,n);
        spots.append(b);
      }
    }
    function toss(button,n){
      if(hold!==null||scene.dataset.phase!=='ready'||!button.isConnected)return;
      if(!active())return leave();
      held=false;pick.hidden=true;pick.setAttribute('aria-pressed','false');
      for(const b of spots.children)b.hidden=b!==button;
      button.disabled=true;
      const startTime=performance.now(),hit=n===q.to;
      note.textContent=n+' steps';words.textContent='Fetch, Pip!';
      function tick(now){
        const {phase,dog,stick}=motion(n,hit,now-startTime,reduced.matches);
        paint(ctx,art,dog,stick);
        if(phase==='ready'){
          if(hit){first=false;count++;if(count<3)q=next(q);}
          ready();
          if(!hit)note.textContent=n<q.to?'Too short. Try farther.':'Too far. Try closer.';
          return;
        }
        if(phase!==scene.dataset.phase){
          scene.dataset.phase=phase;
          if(phase==='catch'||phase==='bounce'){
            if(hit)score(count+1);
            words.textContent=hit?'Good catch, Pip!':n<q.to?'A little short!':'A little too far!';
            note.textContent=hit?'Pip caught it!':n+' steps. Try again.';
          }
          if(phase==='bring')note.textContent='Pip brings it back.';
        }
        frame=requestAnimationFrame(tick);
      }
      tick(startTime);
    }
    function aim(tip){
      if(scene.dataset.phase!=='ready')return;
      held=!!tip;
      pick.setAttribute('aria-pressed',String(held));
      note.textContent=held?'Aim at a spot.':'Tap a spot to throw.';
      paint(ctx,art,rest,held?{...start,y:start.y-10,angle:-.23}:start,tip===start?null:tip);
    }
    function cancel(){
      const id=hold;hold=null;
      if(id!==null&&pick.hasPointerCapture(id))pick.releasePointerCapture(id);
      if(held)aim();
    }
    function tip(e){
      const box=field.getBoundingClientRect();
      return {x:400*(e.clientX-box.left)/box.width,y:640*(e.clientY-box.top)/box.height};
    }
    pick.onpointerdown=e=>{
      if(hold!==null||e.button!==0||!e.isPrimary)return;
      hold=e.pointerId;pick.setPointerCapture(hold);
      aim(start);
    };
    pick.onpointermove=e=>{
      if(hold!==e.pointerId)return;
      const at=tip(e);
      aim(at.y<start.y-42?at:start);
    };
    pick.onpointerup=e=>{
      if(hold!==e.pointerId)return;
      const at=tip(e),hit=document.elementFromPoint(e.clientX,e.clientY)?.closest('.pf-spot');
      hold=null;
      if(hit&&spots.contains(hit))toss(hit,Number(hit.textContent));
      else if(Math.hypot(at.x-start.x,at.y-start.y)>80)aim();
    };
    pick.onpointercancel=cancel;
    pick.onlostpointercapture=e=>{if(hold===e.pointerId)cancel();};
    pick.onclick=e=>{if(e.detail===0)aim(held?null:start);};
    addEventListener('blur',cancel,options);
    document.addEventListener('visibilitychange',()=>{if(document.hidden)cancel();},options);
    function load(){
      scene.dataset.phase='loading';again.hidden=true;again.textContent='Play again';
      note.textContent='Getting the stick…';
      const files={home:'oren-home',oren:'oren-standing',pip:'house-pip',twig:'pip-stick'};
      Promise.all(Object.keys(files).map(key=>{
        art[key].src='/east-village/art/'+files[key]+'.svg';
        return art[key].decode();
      })).then(()=>{
        if(!life.signal.aborted)ready();
      },()=>{
        if(life.signal.aborted)return;
        note.textContent='The picture could not load.';
        again.textContent='Try again';again.hidden=false;
      });
    }
    again.onclick=()=>{
      if(count!==3)return load();
      again.hidden=true;count=0;q=next(q);ready();pick.focus({preventScroll:true});
    };
    load();
  }
  root.WillowmerePipFetch=Object.freeze({open,round,next,spot,mouth,motion});
})(globalThis);
