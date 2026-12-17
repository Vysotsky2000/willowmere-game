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
