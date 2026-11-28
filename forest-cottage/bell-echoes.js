/* Optional three-ward encounter, not part of Ilya's quest or the hero save. */
(() => {
  'use strict';
  const pick=(rng,min,max)=>min+Math.floor(rng()*(max-min+1));
  function next(round=0,rng=Math.random){
    const kind=round%3, sign=['+','−','×'][kind];
    let a,b,near;
    if(kind===0){
      a=10*pick(rng,4,7)+pick(rng,5,8);
      b=10*pick(rng,1,3)+pick(rng,10-a%10,9);
      near=[a-10,a+10,b-10,b+10,a-1,b+2,a+2,b-1];
    }else if(kind===1){
      a=10*pick(rng,5,9)+pick(rng,0,4);
      b=10*pick(rng,1,3)+pick(rng,a%10+1,9);
      near=[a-10,a+8,b-8,b+10,a+3,b+2,a-3,b-3];
    }else{
      a=pick(rng,6,9);b=pick(rng,4,8);
      if(a===b)b--;
      near=[a-2,a-1,a+1,b-1,b+1,b+2,4,5,8,9];
    }
    const calc=(x,y)=>kind===0?x+y:kind===1?x-y:x*y;
    const goal=calc(a,b);
    const pool=[...new Set(near)].filter(n=>n>0&&n!==a&&n!==b);
    const plans=[];
    for(let i=0;i<pool.length;i++)for(let j=i+1;j<pool.length;j++){
      const values=[a,b,pool[i],pool[j]];
      let count=0;
      for(let u=0;u<4;u++)for(let v=0;v<4;v++){
        if(u!==v&&(kind===1||u<v)&&calc(values[u],values[v])===goal)count++;
      }
      if(count===1)plans.push(values);
    }
    const bells=plans[pick(rng,0,plans.length-1)];
    for(let i=bells.length-1;i>0;i--){
      const j=pick(rng,0,i);[bells[i],bells[j]]=[bells[j],bells[i]];
    }
    return {sign,goal,bells,result:calc,accept:(x,y)=>x!==y&&calc(x,y)===goal};
  }

  function mount(host,{onClose}){
    let hit=0, guard=3, picked=null, room='duel', lock=false, current, timer=0, audio=null, lastKey=0;
    const arena=document.createElement('section');arena.className='be-arena';
    arena.innerHTML=`
      <div class="be-figure" aria-hidden="true">
        <img src="/healer/floorboard-wisp-painterly-v2.svg" alt="">
        <div class="be-wave"></div>
      </div>
      <div class="be-marks">
        <span class="be-wards"></span><span class="be-guard"></span>
      </div>
      <div class="be-orders"><strong class="be-order"></strong><div class="be-equation"></div></div>
      <div class="be-bells" role="group" aria-label="Bells"></div>
      <p class="be-status" role="status" aria-live="polite"></p>
      <div class="be-controls"></div>`;
    host.append(arena);
    const q=s=>arena.querySelector(s);
    const bells=q('.be-bells'),readout=q('.be-equation'),status=q('.be-status'),controls=q('.be-controls');
    const instruction={'+':'Add two bells','−':'Subtract the second bell','×':'Multiply two bells'};
    function ring(i,good=false){
      try{
        if(localStorage.getItem('willowmere-overworld-music-enabled-v1')==='0')return;
        const Audio=window.AudioContext||window.webkitAudioContext;
        if(!Audio)return;
        audio ||= new Audio();
        if(audio.state==='suspended')void audio.resume().catch(()=>{});
        const start=audio.currentTime, frequency=(good?385:180)*[1,1.19,1.34,1.5][i%4];
        [1,2.04,2.77].forEach((part,j)=>{
          const wave=audio.createOscillator(),gain=audio.createGain();
          wave.frequency.value=frequency*part;wave.type='sine';
          gain.gain.setValueAtTime(.0001,start);
          gain.gain.exponentialRampToValueAtTime((j===0?.058:.022/(j+.45)),start+.015);
          gain.gain.exponentialRampToValueAtTime(.0001,start+.72-j*.14);
          wave.connect(gain);gain.connect(audio.destination);wave.start(start);wave.stop(start+.78);
        });
      }catch(e){}
    }
    function addButton(text,handler){
      const b=document.createElement('button');b.type='button';b.textContent=text;b.onclick=handler;controls.append(b);return b;
    }
    function hud(){
      for(const [cls,number,label] of [['wards',3-hit,'Echo wards'],['guard',guard,'Your guard']]){
        const item=q('.be-'+cls);item.setAttribute('aria-label',label+': '+number+' of 3');
        item.innerHTML='<small>'+label+'</small><span aria-hidden="true">'+Array.from({length:3},(_,i)=>'<i class="'+(i<number?'is-lit':'')+'"></i>').join('')+'</span>';
      }
    }
    function paintPick(second=null){
      const first=picked===null?'□':current.bells[picked];
      const right=second===null?'□':current.bells[second];
      const total=second===null?current.goal:current.result(first,right);
      readout.textContent=first+' '+current.sign+' '+right+' = '+total;
      for(const [i,b] of Array.from(bells.children).entries()){
        b.setAttribute('aria-pressed',String(i===picked||i===second));
      }
    }
    function round(){
      room='duel';lock=false;picked=null;arena.dataset.pulse='';
      current=next(hit);arena.dataset.phase=String(hit);arena.dataset.outcome='';
      q('.be-order').textContent=instruction[current.sign];controls.replaceChildren();bells.replaceChildren();
      current.bells.forEach((value,i)=>{
        const b=document.createElement('button');b.className='be-key';b.type='button';
        b.setAttribute('aria-label','Ring '+value);b.innerHTML='<span class="be-bell-art" aria-hidden="true"></span><strong>'+value+'</strong>';
        b.onclick=()=>select(i);bells.append(b);
      });
      const exit=addButton('Back to the cottage',onClose);exit.className='be-exit';
      paintPick();hud();
    }
    function finish(win){
      room='done';arena.dataset.outcome=win?'won':'lost';arena.dataset.pulse='';
      q('.be-order').textContent=win?'The echo breaks':'The echo wins';
      readout.textContent='';bells.replaceChildren();controls.replaceChildren();
      status.textContent=win?'All three wards shattered.':'Your guard cracked. Try a new round.';
      const action=addButton(win?'Face another echo':'Try again',reset);
      action.className='primary';addButton('Back to the cottage',onClose).className='be-exit';
      action.focus({preventScroll:true});hud();
    }
    function reset(){hit=0;guard=3;status.textContent='Ring two bells.';round();}
    function select(i){
      if(room!=='duel'||lock)return;
      lastKey=i;ring(i);
      if(picked===i){picked=null;paintPick();status.textContent='Ring two bells.';return;}
      if(picked===null){
        picked=i;paintPick();status.textContent='Ring a second bell.';return;
      }
      lock=true;paintPick(i);
      const good=current.accept(current.bells[picked],current.bells[i]);
      if(good){hit++;ring(i,true);}else guard--;
      arena.dataset.pulse=good?'strike':'recoil';hud();
      const need='Need '+current.goal+'.';
      const attempted=readout.textContent;
      status.textContent=good?(hit===3?'The last ward shatters.':'A ward shatters!'):(guard?need:'Your guard breaks.');
      timer=setTimeout(()=>{
        if(!arena.isConnected)return;
        if(hit===3||guard===0){finish(hit===3);return;}
        if(good){round();bells.children[lastKey]?.focus({preventScroll:true});}
        else{
          lock=false;picked=null;arena.dataset.pulse='';paintPick();
          // Leave the true calculation visible while the player plans a retry.
          status.textContent=attempted+'. '+need;
        }
      },matchMedia('(prefers-reduced-motion: reduce)').matches?165:570);
    }
    reset();
    return {stop(){clearTimeout(timer);if(audio&&audio.state!=='closed')void audio.close().catch(()=>{});arena.remove();}};
  }
  globalThis.WillowmereBellEchoes={next,mount};
})();
