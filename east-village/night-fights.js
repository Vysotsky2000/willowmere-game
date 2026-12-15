/* Two new traps inside the normal East battle. Neither calls the road
 * encounter's theft handler, even on defeat, cancel or retry. */
(function(root){
  'use strict';
  function animateThief(stage,quiet){
    const body=stage.querySelector('.east-foe-paint');
    const canvas=document.createElement('canvas');
    canvas.width=530;canvas.height=736;
    canvas.setAttribute('role','img');
    canvas.setAttribute('aria-label','A Memory Thief holds a broken image of Oren hugging Pip.');
    body.querySelector('img').hidden=true;
    body.append(canvas);
    const memory=new Image();memory.src='/east-village/art/pip-homecoming.svg';
    const c=canvas.getContext('2d');
    const paint=root.WillowmereMemoryThiefArt;
    paint.load();
    let reach=0,last=0;
    function show(now){
      if(!stage.open||!canvas.isConnected)return;
      const goal=stage.dataset.windup==='reach'?1:0;
      reach=quiet?goal:reach+(goal-reach)*Math.min(1,(now-last)/430);
      last=now;
      const open=stage.dataset.trapBeat==='exposed';
      c.clearRect(0,0,530,736);
      const {heart,hand}=paint.draw(c,{x:292,y:729,height:707,time:now,reach,quiet,empowered:!open,alpha:.96});
      // The opened shutter makes the binding visible. Tie it to two existing
      // art anchors, so the target on screen matches the words and the strike.
      if(open&&hand){
        c.save();
        c.beginPath();
        c.moveTo(hand.x,hand.y);
        c.bezierCurveTo(hand.x+37,hand.y+91,heart.x-112,heart.y+147,heart.x-5,heart.y+81);
        c.lineCap='round';c.shadowColor='#ffca60';c.shadowBlur=15;
        c.lineWidth=9;c.strokeStyle='#aa510e';c.stroke();
        c.lineWidth=4;c.strokeStyle='#fff0a5';c.stroke();
        c.restore();
      }
      if(memory.naturalWidth){
        c.save();c.translate(heart.x-5,heart.y+81);
        // Stagger three pieces of the actual bakery embrace inside its chest.
        const t=quiet?0:now/1000;
        const light=c.createRadialGradient(0,0,12,0,0,124);
        light.addColorStop(0,'#ffe6a3ca');light.addColorStop(1,'#e6b26100');
        c.fillStyle=light;c.fillRect(-124,-124,248,248);
        c.beginPath();c.ellipse(0,0,68,85,0,0,2*Math.PI);c.clip();
        for(let i=0;i<3;i++){
          const shift=open?0:Math.sin(t*.9+i*2.1)*7+(i===1?8:-5);
          c.drawImage(memory,55+i*119,120,119,393,-74+50*i,-83+shift,open?51:47,166);
        }
        c.restore();
      }
      requestAnimationFrame(show);
    }
    requestAnimationFrame(show);
  }

  function start({stage,props,actions,tell,bow,force,quiet,button,product,defenseQuestion,choices,defense,scene,wound,miss,win}){
    const foe=stage.dataset.kind,thief=foe==='thief';
    const label=thief?'The thief reaches for you':'The toad leaps';
    const paint=stage.querySelector('.east-foe-paint');
    paint.querySelector('canvas')?.remove();
    stage.dataset.trapBeat='ready';
    if(thief)animateThief(stage,quiet);
    const surface=document.createElement('div');
    surface.className=thief?'pip-lamplight':'pip-footbridge';
    props.append(surface);
    let rounds=0,exposed=false;
    function attack(){
      const q=product();
      const value=exposed&&thief?{...q,text:q.text+' − 9',answer:q.answer-9}:q;
      const message=thief?(exposed?'The light makes it let go. Cut the cord.':'It’s holding Oren’s memory of Pip. Break its hold.'):
        exposed?'It’s caught in the current. Strike now.':'Hold the high boards. Strike the toad.';
      scene({foe,message,windup:'watch',labels:{[foe]:exposed?'Exposed':thief?'Oren’s memory':'At the edge'}});
      choices(value,exposed&&thief?'Cut the cord.':bow?'Loose an arrow.':'Strike.',n=>{
        if(n!==value.answer){miss('Your strike goes wide. Stay on your feet.',attack);return;}
        rounds++;
        const power=exposed?force+2:Math.min(2,force);
        scene({foe,message:'',windup:'hit',move:bow?'shoot':'strike'});
        if(!wound(foe,power)){win();return;}
        const then=exposed?attack:rounds===(thief?2:1)?trap:attack;
        setTimeout(()=>{
          if(!stage.open||!surface.isConnected)return;
          scene({foe,windup:thief?'reach':'lunge',message:label+'. Get ready!'});
          defense(defenseQuestion(),label,then,()=>miss('You lose your balance.',then));
        },quiet?0:380);
      });
    }
    function trap(){
      stage.dataset.trapBeat='aim';
      if(!thief){
        scene({foe,windup:'waiting',message:'Water surges over the low stones. Where will you stand?'});
        actions.append(button('Low stones',()=>miss('The flood sweeps your feet away.',trap)),
          button('High boards',()=>{
            exposed=true;stage.dataset.trapBeat='exposed';
            scene({foe,move:'advance',message:'The boards hold. The flood turns its leap aside.'});
            actions.append(button('Turn and strike',attack));
          }));
        return;
      }
      scene({foe,windup:'reach',message:'Seven lamps. Six rays each. Nine hit the wall. Open the shutter for the rest.'});
      const equation=document.createElement('p');
      equation.className='east-equation';equation.textContent='7 × 6 − 9';
      const row=document.createElement('div');row.className='pip-shutters';
      for(const [i,value] of [39,33,43].entries()){
        const choice=button(String(value),()=>{
          if(value!==33){
            tell.textContent='The beam misses. Take 9 away from 42.';
            choice.setAttribute('aria-pressed','false');return;
          }
          exposed=true;stage.dataset.trapBeat='exposed';
          scene({foe,windup:'lit',message:'The light makes it let go. Cut the cord.'});
          actions.append(button('Cut the cord',attack));
        });
        choice.style.backgroundPositionX=i*50+'%';
        choice.setAttribute('aria-label','Shutter '+value);row.append(choice);
      }
      actions.append(equation,row);
    }
    attack();
  }
  root.WillowmereNightFights={start};
})(window);
