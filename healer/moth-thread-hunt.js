/* The yarn, the hand that pulls it, and Moth's paw share stage coordinates. */
(() => {
  'use strict';
  const facts = [[7,8], [8,9], [7,9], [6,8], [7,7]];
  const patterns = [[18,24,30], [27,36,45], [35,42,49], [56,48,40]];
  const clamp = n => Math.min(1,Math.max(0,n));
  const mix = (a,b,t) => a+(b-a)*t;
  const ease = t => t*t*(3-2*t);

  function shuffle(items){
    const result=[...items];
    for(let i=result.length-1;i>0;i--){
      const j=Math.floor(Math.random()*(i+1));
      [result[i],result[j]]=[result[j],result[i]];
    }
    return result;
  }
  function questions(){
    const [first,last]=shuffle(facts);
    function product([a,b]){
      const answer=a*b;
      return {text:a+' × '+b,answer,choices:shuffle([answer,answer-a,answer+b])};
    }
    const [a,b,c]=shuffle(patterns)[0],answer=c+b-a;
    return [product(first),{text:[a,b,c,'?'].join(', '),answer,choices:shuffle([answer,answer-2,answer+2])},product(last)];
  }

  function drawThread(ctx,from,to,sag,curl,w){
    const dx=to.x-from.x,dy=to.y-from.y;
    ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
    ctx.beginPath();ctx.moveTo(from.x,from.y);
    ctx.bezierCurveTo(from.x+dx*.30-curl,from.y+dy*.30+sag,
      from.x+dx*.73+curl,to.y-dy*.18+sag,to.x,to.y);
    ctx.shadowColor='#271308ae';ctx.shadowBlur=2;ctx.shadowOffsetY=2;
    ctx.lineWidth=w*.013;ctx.strokeStyle='#502c1e';ctx.stroke();
    ctx.shadowColor='transparent';ctx.lineWidth=w*.0093;ctx.strokeStyle='#c68358';ctx.stroke();
    ctx.setLineDash([1.7,3.3]);ctx.lineWidth=w*.005;ctx.strokeStyle='#f0b786';ctx.stroke();ctx.restore();
  }

  function start({stage,cat,reduced,sound,onWin,onFinish}){
    const deck=questions();
    const game=document.createElement('div');
    game.className='mh-yarn-game';
    game.innerHTML=`<p class="mh-play-note">Pull the yarn to the answer.</p>
      <div class="mh-wools" role="group" aria-label="Balls of wool"></div>
      <button class="mh-knot" type="button" aria-pressed="false"><i aria-hidden="true"></i><span></span></button>
      <div class="mh-count"></div><div class="mh-announcement" role="status" aria-live="polite"></div>`;
    stage.insertBefore(game,cat);
    const knot=game.querySelector('.mh-knot'),label=knot.querySelector('span');
    const shelf=game.querySelector('.mh-wools'),count=game.querySelector('.mh-count');
    const announcement=game.querySelector('.mh-announcement');
    const balls=Array.from({length:3},()=>{
      const b=document.createElement('button');b.type='button';b.className='mh-wool';
      const number=document.createElement('span');b.append(number);shelf.append(b);return b;
    });

    let round=0,phase='idle',pointer=null,down,tip,stageBox,eye;
    let started=0,struck=null,reward,contact=false,returnFrom=null;
    function measure(){
      stageBox=stage.getBoundingClientRect();
      const r=knot.querySelector('i').getBoundingClientRect();
      eye={x:r.x+r.width/2-stageBox.x,y:r.y+r.height/2-stageBox.y};
    }
    function position(e){
      return {x:e.clientX-stageBox.x,y:e.clientY-stageBox.y};
    }
    function setPhase(value){
      phase=value;game.dataset.phase=value;
      knot.setAttribute('aria-pressed',String(value==='held'));
    }
    function show(){
      const q=deck[round];label.textContent=q.text;
      knot.setAttribute('aria-label',q.text+'. Pick up yarn');
      count.textContent=(round+1)+' / '+deck.length;
      for(const [i,b] of balls.entries()){
        b.firstChild.textContent=q.choices[i];
        b.setAttribute('aria-label',q.choices[i]+', ball of wool');
        b.style.removeProperty('--roll-x');b.style.removeProperty('--hop-y');b.style.removeProperty('--turn');
      }
      setPhase('idle');measure();
      announcement.textContent='Question '+(round+1)+'. '+q.text;
      if(document.activeElement?.matches('.mh-wool'))knot.focus({preventScroll:true});
    }
    function arm(){
      if(phase==='catch')return;
      measure();
      if(phase!=='held')sound('thread');
      setPhase('held');
      tip={x:eye.x-20,y:eye.y-28};
    }
    function release(){
      const id=pointer;pointer=null;
      if(id!==null&&knot.hasPointerCapture(id))knot.releasePointerCapture(id);
    }
    function fall(point){
      tip=point;started=performance.now();setPhase('fall');
    }
    function answer(ball){
      if(phase!=='held')return;
      const r=ball.getBoundingClientRect(),w=stageBox.width,h=stageBox.height;
      const x=r.x+r.width/2-stageBox.x, y=r.y+r.height/2-stageBox.y;
      const face=x<w*.5?-1:1;
      tip={x:x-face*r.width*.20,y:y-r.height*.23};
      if(deck[round].choices[balls.indexOf(ball)]!==deck[round].answer){
        announcement.textContent='The yarn slipped. Try again.';sound('thread');fall(tip);return;
      }
      // Store the hit in stage units so a viewport resize cannot separate the paw and ball.
      struck={ball,face,x:tip.x/w,y:tip.y/h};
      started=performance.now();contact=false;setPhase('catch');
      announcement.textContent='Caught '+deck[round].answer+'.';
      if(round===deck.length-1)reward=onWin();
    }
    // The gesture is handled by pointer events. Keep the browser from treating
    // its release as the first tap of a later double-tap.
    knot.addEventListener('touchstart',e=>e.preventDefault(),{passive:false});
    knot.addEventListener('pointerdown',e=>{
      if(pointer!==null||phase==='catch'||e.button!==0||!e.isPrimary)return;
      arm();pointer=e.pointerId;down=position(e);
      knot.setPointerCapture(pointer);
    });
    knot.addEventListener('pointermove',e=>{if(e.pointerId===pointer)tip=position(e);});
    knot.addEventListener('pointerup',e=>{
      if(e.pointerId!==pointer)return;
      const end=position(e);
      const hit=document.elementFromPoint(e.clientX,e.clientY)?.closest('.mh-wool');
      release();
      if(balls.includes(hit))answer(hit);
      else if(Math.hypot(end.x-down.x,end.y-down.y)>9)fall(end);
    });
    function cancel(){
      release();
      if(phase==='held')fall(tip);
    }
    knot.addEventListener('lostpointercapture',e=>{if(pointer===e.pointerId)cancel();});
    knot.addEventListener('pointercancel',cancel);
    knot.addEventListener('click',e=>{if(e.detail===0)arm();}); // Keyboard and assistive activation.
    shelf.addEventListener('click',e=>{
      const ball=e.target.closest('.mh-wool');
      if(pointer===null&&ball)answer(ball);
    });
    function visibility(){if(document.hidden)cancel();}
    document.addEventListener('visibilitychange',visibility);
    const observer=new ResizeObserver(measure);observer.observe(stage);
    show();
    knot.focus({preventScroll:true});

    function frame(ctx,w,h,now){
      const rest={x:w*.48,feet:h*.605,scale:.92,face:1,pose:'sit',lift:0};
      const loose={x:eye.x-w*.095,y:eye.y-w*.068};
      const age=Math.max(0,now-started);
      let end=loose,sag=w*.053,curl=w*.13,catPose=rest;
      if(phase==='held'){
        catPose={...rest,pose:'track',face:tip.x<rest.x?-1:1};
        end=tip;sag=Math.min(w*.20,w*.06+Math.hypot(end.x-eye.x,end.y-eye.y)*.27);curl=w*.095;
      }else if(phase==='fall'){
        const t=reduced?1:ease(clamp(age/470));
        end={x:mix(tip.x,loose.x,t),y:mix(tip.y,loose.y,t)+w*.095*Math.sin(Math.PI*t)};
        sag=w*(.075+.23*(1-t));curl=w*.22;
        if(age>(reduced?160:470))setPhase('idle');
      }else if(phase==='catch'){
        const {ball,face}=struck,hitX=struck.x*w,hitY=struck.y*h;
        const impact=reduced?0:355;
        const travel=reduced?1:ease(clamp(age/impact));
        // At contact, line up the extended toes in the leap painting with the wool.
        // The raised-paw pose follows through as the ball lifts off the rug.
        const scale=.69,leapWidth=w*.82*scale;
        const x=hitX-face*.45*leapWidth,feet=hitY+.358*leapWidth;
        const lift=reduced?0:w*.13*Math.sin(Math.PI*travel);
        const roll=clamp((age-impact)/(reduced?220:365));
        let pose='leap';
        if(age<90&&!reduced)pose='coil';
        else if(roll>.72)pose='land';
        else if(roll>.18)pose='bat';
        catPose={x:mix(rest.x,x,travel),feet:mix(rest.feet,feet,travel)-lift,
          face,scale:mix(rest.scale,scale,travel),lift,pose};
        const away=reduced?0:face*w*.17*(1-(1-roll)**2),hop=reduced?0:-w*.16*Math.sin(roll*Math.PI);
        ball.style.setProperty('--roll-x',away+'px');ball.style.setProperty('--hop-y',hop+'px');
        ball.style.setProperty('--turn',(reduced?0:face*roll*88)+'deg');
        const taut=reduced?1:ease(clamp((age-impact+65)/65));
        end={x:hitX+away,y:hitY+hop};sag=mix(w*.12,2,taut);curl=mix(w*.10,0,taut);
        if(age>=impact&&!contact){contact=true;sound('paw');}
        if(roll===1){
          returnFrom={x:x/w,y:feet/h,face,at:now};
          if(++round===deck.length){onFinish(reward);return catPose;}
          show();
        }
      }
      if(returnFrom&&phase!=='catch'){
        const t=reduced?1:ease(clamp((now-returnFrom.at)/310));
        catPose={...rest,x:mix(returnFrom.x*w,rest.x,t),feet:mix(returnFrom.y*h,rest.feet,t),
          face:t===1?1:-returnFrom.face,scale:mix(.69,rest.scale,t),pose:t===1?'sit':'track'};
        if(t===1)returnFrom=null;
      }
      if(phase==='catch' && contact && catPose.pose==='leap'){
        // At the instant of contact the toe pins a short loop. All other
        // thread is painted behind the cat, even if a finger crosses its face.
        catPose.grip={x:struck.x*w,y:struck.y*h,end,w};
        end=catPose.grip;
      }
      drawThread(ctx,eye,end,sag,curl,w);
      return catPose;
    }
    function overPaw(ctx,{grip,face}){
      if(!grip)return;
      const {x,y,w}=grip;
      drawThread(ctx,{x:x-face*w*.018,y:y+w*.009},grip.end,w*.012,0,w*.83);
    }
    return {frame,overPaw,close(){release();observer.disconnect();document.removeEventListener('visibilitychange',visibility);game.remove();}};
  }
  window.WillowmereThreadHunt={start};
})();
