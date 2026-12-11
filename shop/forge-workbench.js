/* Small optional workbench jobs. Their tools are the arithmetic inputs. */
(function(root){
  'use strict';
  const wages=Object.freeze({silver:2,xp:6});
  const jobs = [
    {id:'hinge',name:'Gate hinge',tool:'Hammer',brief:'Hammer four matching rivets.',gesture:'Swing the gate',glyph:'↪',axis:'x',way:1,physical:'Drag the gate handle right. Test the hinge you just made.',done:'The gate swings open smoothly.',types:[4,6,7,8]},
    {id:'shoe',name:'Horseshoe',tool:'Bellows',brief:'Heat the iron with the bellows.',gesture:'Quench the shoe',glyph:'∩',axis:'y',way:1,physical:'Pull the hot horseshoe down into the water.',done:'Hiss! The horseshoe cools in the trough.',types:[23,25,29,30]},
    {id:'hook',name:'Lantern hook',tool:'Balance',brief:'Weigh the iron for a lantern hook.',gesture:'Hang the lantern',glyph:'↑',axis:'y',way:-1,physical:'Lift the lantern onto the hook. See what it lights.',done:'The hook holds. Warm light spills onto the wall.',types:[[15,4,6,9,11],[19,3,7,10,12],[23,5,8,11,15],[19,5,8,11,14]]}
  ];
  const byId=id=>jobs.find(j=>j.id===id);
  function ticket(id,variant){
    const job=byId(id), rule=job?.types[variant];
    if(rule===undefined)return null;
    if(id==='hinge'){
      const d=rule;
      return {base:d,values:[d*5,d*7-1,d*4+1,d*8,d*8-1,d*6,d*5+1,d*9-1,d*7,d*6+1,d*7+1,d*9+1]};
    }
    if(id==='shoe')return {target:rule,values:[4,7]};
    return {target:rule[0],values:rule.slice(1)};
  }
  function solved(id,variant,proof){
    const order=ticket(id,variant);
    if(!order||!Array.isArray(proof)||!proof.length||proof.some(n=>!order.values.includes(n)))return false;
    if(id==='hinge')return proof.length===4&&new Set(proof).size===4&&proof.every(n=>n%order.base===0);
    if(id==='shoe')return proof.length<=8&&proof.reduce((a,b)=>a+b,0)===order.target;
    return new Set(proof).size===proof.length&&proof.reduce((a,b)=>a+b,0)===order.target;
  }
  const bellowsStops = Object.freeze({small:34,big:72,max:86});
  const bellowsPulse = dy => dy>=bellowsStops.big?7:dy>=bellowsStops.small?4:0;
  const done=(s,id)=>s?.torrenForgeOrders?.[id]===true;
  function settle(s,id,variant,proof,ledger){
    if(!s?.story?.outfitterQuestComplete||s.testKit||!solved(id,variant,proof))return null;
    if(s.torrenForgeFinishes?.[id]===true)return {paid:0,xp:0,save:s};
    // A returning smith already received one silver, but can earn the new
    // finish bonus once by actually doing the new finish, not by opening the menu.
    const paid=wages.silver-Number(done(s,id));
    const oldXp=Number(s.xp),xp=Number.isSafeInteger(oldXp)&&oldXp>=0?oldXp:0;
    const save={...s,...ledger.coins(ledger.wealth(s)+paid*10),xp:xp+wages.xp,
      torrenForgeOrders:{...s.torrenForgeOrders,[id]:true},
      torrenForgeFinishes:{...s.torrenForgeFinishes,[id]:true},
      maraCounter:{...s.maraCounter,decimalPurse:true,revision:ledger.revision(s)+1}};
    return {paid,xp:wages.xp,save};
  }

  let active=null;
  function open({read,commit,back,random=Math.random}){
    if(active)return false;
    const d=document.createElement('dialog');
    d.id='torren-forge-orders';d.setAttribute('aria-labelledby','forge-order-title');
    d.innerHTML='<header><div><span class="fw-overline">The Worn Shield · Torren’s bench</span><h2 id="forge-order-title" tabindex="-1"></h2></div><button type="button" class="fw-close">Close</button></header><main class="fw-content"></main>';
    const title=d.querySelector('h2'), body=d.querySelector('.fw-content');
    let run=null,pointer=null;
    const previous={};
    const btn=(label,action,cls='')=>{
      const b=document.createElement('button');b.type='button';b.textContent=label;b.className=cls;b.onclick=action;return b;
    };
    const node=(tag,cls,content)=>{
      const el=document.createElement(tag);el.className=cls;if(content!==undefined)el.textContent=content;return el;
    };
    const clear=()=>{pointer=null;body.replaceChildren();};
    function heading(t){title.textContent=t;d.scrollTop=0;title.focus({preventScroll:true});}
    function menu(){
      run=null;clear();heading('Help at the forge');
      body.append(node('p','fw-hint','Make something useful. Each new job pays 2 silver and 6 XP.'));
      for(const [i,job] of jobs.entries()){
        const b=btn('',()=>start(job),'fw-job fw-art fw-art-'+i);
        const label=node('span','fw-job-label');
        label.append(node('small','',job.tool),node('strong','',job.name),node('span','',read().torrenForgeFinishes?.[job.id]?'Made · practise again':done(read(),job.id)?'New finish · 1 silver + 6 XP':job.brief));
        b.append(label);body.append(b);
      }
    }
    function feedback(n,msg,kind=''){
      n.textContent=msg;n.dataset.tone=kind;
    }
    function spark(el,good=true){
      if(!el?.isConnected)return;
      el.dataset.flash=good?'good':'wrong';
      const previousMark=el.querySelector('.fw-trace');if(previousMark)previousMark.remove();
      const p=node('span','fw-trace');p.setAttribute('aria-hidden','true');
      for(let i=0;i<8;i++){
        const s=node('i','');s.style.setProperty('--dx',(Math.cos(i*Math.PI/4)*(19+(i%3)*7)).toFixed(1)+'px');
        s.style.setProperty('--dy',(Math.sin(i*Math.PI/4)*(16+(i%2)*13)-8).toFixed(1)+'px');p.append(s);
      }
      el.append(p);root.setTimeout(()=>{if(p.isConnected){p.remove();delete el.dataset.flash;}},420);
    }
    function start(job){
      clear();
      const v0=Math.floor(random()*job.types.length);
      const variant=v0===previous[job.id]?(v0+1)%job.types.length:v0;
      previous[job.id]=variant;
      const order=ticket(job.id,variant);
      const token=run={job,variant,order,proof:[],finishing:false};
      heading(job.name);
      const tip=node('p','fw-hint'), feel=node('p','fw-feedback');
      feel.setAttribute('role','status');
      const action=node('div','fw-actions');
      const bench=node('div','fw-bench fw-art fw-art-'+jobs.indexOf(job));
      bench.dataset.job=job.id;
      const other=btn('Other jobs',menu,'fw-other');
      body.append(tip,bench,feel,action,other);
      const activeNow=()=>d.open&&run===token;
      function rewards({paid,xp}){
        if(!paid)return node('p','fw-feedback','Practice complete · already paid');
        const rack=node('div','fw-payout');
        rack.setAttribute('role','status');
        rack.setAttribute('aria-label','+'+paid+' silver · +'+xp+' XP');
        const coins=node('strong','fw-coins','+'+paid+' silver');
        const points=node('strong','fw-xp','+'+xp+' XP');
        coins.setAttribute('aria-hidden','true');points.setAttribute('aria-hidden','true');
        rack.append(coins,points);
        if(!root.matchMedia('(prefers-reduced-motion: reduce)').matches){
          for(let i=0;i<paid;i++){const coin=node('i','fw-pay-coin','◈');coin.setAttribute('aria-hidden','true');coin.style.setProperty('--coin',i);coins.append(coin);}
          let n=0;
          const tick=()=>{if(!points.isConnected)return;points.textContent='+'+(++n)+' XP';if(n<xp)root.setTimeout(tick,58);};
          points.textContent='+0 XP';root.setTimeout(tick,120);
        }
        return rack;
      }
      async function finish(){
        if(!activeNow()||token.finishing||!token.finishedMove||!solved(job.id,variant,token.proof))return;
        token.finishing=true;
        const proof=[...token.proof];
        let result;
        try{result=await commit(job.id,variant,proof,activeNow);}catch{}
        if(!activeNow())return;
        if(!result){
          token.finishing=false;feedback(feel,'The item is ready, but the job did not save.','wrong');
          action.replaceChildren(btn('Save finished job',finish));
          action.firstChild.focus();return;
        }
        run=null;clear();heading(job.name+' ready');
        const resultArt=node('div','fw-bench fw-finished fw-outcome fw-outcome-'+job.id);
        resultArt.setAttribute('aria-hidden','true');
        body.append(resultArt,node('p','fw-result',job.done),rewards(result),
          btn('Make another '+job.name.toLowerCase(),()=>start(job)),btn('Other jobs',menu,'fw-other'));
        if(result.heirloomOffer)body.append(btn('Hear Torren’s offer',()=>d.close(),'fw-primary'));
      }
      function tryDone(){
        if(!solved(job.id,variant,token.proof)||token.finishStage)return;
        token.finishStage=true;
        pointer=null;
        tip.textContent=job.physical;
        bench.replaceChildren();bench.className='fw-bench fw-finishing fw-outcome fw-outcome-'+job.id;
        bench.dataset.job=job.id;
        const track=node('div','fw-finish-track'),
          prop=btn(job.glyph,e=>{if(e.detail===0)gesture();},'fw-finish-prop'),
          tipMotion=node('span','fw-motion-tip',job.id==='hinge'?'Slide right →':job.id==='shoe'?'Pull down ↓':'Lift up ↑');
        prop.setAttribute('aria-label','Drag to '+job.gesture.toLowerCase());
        track.append(prop,tipMotion);bench.append(track);
        const confirm=btn(job.gesture,gesture,'fw-primary');
        action.replaceChildren(confirm);
        feedback(feel,'','good');
        let hold=null;
        function gesture(){
          if(!activeNow()||token.finishedMove)return;
          token.finishedMove=true;
          prop.disabled=confirm.disabled=true;
          bench.dataset.finished='true';
          root.WornShieldRaid?.clang(job.id==='shoe'?'water':'rack');
          feedback(feel,job.done,'good');
          const quiet=root.matchMedia('(prefers-reduced-motion: reduce)').matches;
          root.setTimeout(finish,quiet?30:470);
        }
        const amount=e=>Math.max(0,Math.min(89,job.way*((job.axis==='x'?e.clientX:e.clientY)-hold.origin)));
        prop.addEventListener('pointerdown',e=>{
          if(hold||e.button!==0||token.finishedMove)return;
          hold={id:e.pointerId,origin:job.axis==='x'?e.clientX:e.clientY};
          prop.setPointerCapture(e.pointerId);
          bench.dataset.dragging='true';
        });
        prop.addEventListener('pointermove',e=>{
          if(hold?.id!==e.pointerId)return;
          track.style.setProperty('--travel',amount(e)+'px');
        });
        function release(e,apply){
          if(hold?.id!==e.pointerId)return;
          const completed=apply&&amount(e)>=54;
          hold=null;delete bench.dataset.dragging;
          track.style.removeProperty('--travel');
          if(completed)gesture();
        }
        prop.addEventListener('pointerup',e=>release(e,true));
        prop.addEventListener('pointercancel',e=>release(e,false));
        prop.addEventListener('lostpointercapture',e=>release(e,false));
        // Real Android gestures can suppress the click immediately after a swipe.
        let tap=null;
        confirm.addEventListener('pointerdown',e=>{tap={id:e.pointerId,x:e.clientX,y:e.clientY};});
        confirm.addEventListener('pointercancel',()=>{tap=null;});
        confirm.addEventListener('pointerup',e=>{
          if(tap?.id===e.pointerId&&Math.hypot(e.clientX-tap.x,e.clientY-tap.y)<10)gesture();
          tap=null;
        });
      }
      const post=(type,current,target)=>node('span','fw-readout',type+' '+current+' / '+target);
      if(job.id==='hinge'){
        tip.textContent='Sweep or tap the multiples of '+order.base+'.';
        const grid=node('div','fw-rivets');grid.setAttribute('aria-label','Numbered rivets');
        const counter=post('Rivets',0,4);bench.append(counter,grid);
        const strike=b=>{
          if(!activeNow()||token.finishing||token.proof.length===4)return;
          const n=Number(b.dataset.rivet);
          if(n%order.base===0){
            if(token.proof.includes(n))return;
            token.proof.push(n);b.dataset.set='true';b.setAttribute('aria-pressed','true');
            counter.textContent='Rivets '+token.proof.length+' / 4';
            feedback(feel,'Clang! '+n+' fits.','good');spark(b);
            root.WornShieldRaid?.clang('rack');
            if(!pointer)tryDone();
          }else{
            feedback(feel,n+' isn’t in the '+order.base+' times table. Keep the good rivets.','wrong');spark(b,false);
          }
        };
        for(const n of order.values){
          const b=btn(String(n),e=>{if(e.detail===0)strike(b);});
          b.dataset.rivet=n;b.setAttribute('aria-pressed','false');grid.append(b);
        }
        const sample=(x,y)=>{
          const b=document.elementFromPoint(x,y)?.closest('[data-rivet]');
          if(!b||!grid.contains(b)||pointer?.seen.has(b))return;
          pointer?.seen.add(b);strike(b);
        };
        grid.addEventListener('pointerdown',e=>{
          if(pointer||e.button!==0)return;
          pointer={id:e.pointerId,x:e.clientX,y:e.clientY,seen:new Set()};
          grid.setPointerCapture(e.pointerId);sample(pointer.x,pointer.y);
        });
        grid.addEventListener('pointermove',e=>{
          if(pointer?.id!==e.pointerId)return;
          const {x,y}=pointer,dx=e.clientX-x,dy=e.clientY-y,steps=Math.max(1,Math.ceil(Math.hypot(dx,dy)/9));
          for(let i=1;i<=steps;i++)sample(x+dx*i/steps,y+dy*i/steps);
          pointer.x=e.clientX;pointer.y=e.clientY;
        });
        for(const name of ['pointerup','pointercancel','lostpointercapture'])grid.addEventListener(name,e=>{if(pointer?.id===e.pointerId){pointer=null;tryDone();}});
      }
      if(job.id==='shoe'){
        const {target}=order;
        tip.textContent='Pull the bellows handle down to a notch and let go. Reach exactly '+target+' heat.';
        const meter=node('meter','fw-heat');meter.min=0;meter.max=target+7;meter.optimum=target;meter.low=target-1;meter.high=target+1;
        meter.setAttribute('aria-label','Forge heat');
        const counter=post('Heat',0,target), ember=node('i','fw-ember'), fan=node('span','fw-fan');
        const bellows=node('div','fw-bellows'), grip=node('span','fw-bellows-grip','↓ Pull');
        bellows.setAttribute('role','group');bellows.setAttribute('aria-label','Bellows handle');
        const preview=node('span','fw-bellows-preview');preview.setAttribute('aria-hidden','true');
        bellows.append(node('span','fw-bellows-notch fw-notch-small','+4'),node('span','fw-bellows-notch fw-notch-big','+7'),grip,preview);
        bench.append(ember,fan,bellows,counter,meter);
        const total=()=>token.proof.reduce((a,b)=>a+b,0);
        const big=btn('Big squeeze +7',()=>pump(7)), small=btn('Small squeeze +4',()=>pump(4));
        const undo=btn('Let the last heat out',()=>{token.proof.pop();renderHeat();});
        action.append(small,big,undo);
        function renderHeat(){
          const n=total();
          meter.value=n;counter.textContent='Heat '+n+' / '+target;undo.disabled=n===0;
          bench.style.setProperty('--heat',Math.min(n/target,1.15));
          small.disabled=big.disabled=n>=target;
          bellows.dataset.locked=String(n>=target);
          feedback(feel,n>target?'Too hot by '+(n-target)+'. Let the last heat out.':n===target?'The iron is ready.':(target-n)+' heat to go.',n>target?'wrong':'');
          tryDone();
        }
        function pump(n){
          if(token.finishing||total()>=target)return;
          token.proof.push(n);
          if(!root.matchMedia('(prefers-reduced-motion: reduce)').matches)
            fan.animate([{transform:'rotate(0)'},{transform:'rotate(15deg)'},{transform:'rotate(0)'}],{duration:280});
          spark(fan);renderHeat();
        }
        function showStroke(dy) {
          const stroke=Math.max(0,Math.min(bellowsStops.max,dy)), pulse=bellowsPulse(stroke);
          bellows.style.setProperty('--stroke',stroke+'px');
          fan.style.setProperty('--squeeze',stroke/4+'deg');
          bench.style.setProperty('--air',stroke/bellowsStops.max);
          bellows.dataset.pulse=String(pulse);
          preview.textContent=pulse?'Release for +'+pulse:'';
        }
        let pull=null;
        grip.addEventListener('pointerdown',e=>{
          if(pull||e.button!==0||token.finishing||total()>=target)return;
          pull={id:e.pointerId,start:e.clientY};
          bellows.dataset.pulling='true';grip.setPointerCapture(e.pointerId);
          showStroke(0);
        });
        grip.addEventListener('pointermove',e=>{if(pull?.id===e.pointerId)showStroke(e.clientY-pull.start);});
        function release(e,apply){
          if(pull?.id!==e.pointerId)return;
          const heat=apply?bellowsPulse(e.clientY-pull.start):0;
          pull=null;
          delete bellows.dataset.pulling;showStroke(0);
          if(heat)pump(heat);
        }
        grip.addEventListener('pointerup',e=>release(e,true));
        grip.addEventListener('pointercancel',e=>release(e,false));
        grip.addEventListener('lostpointercapture',e=>release(e,false));
        renderHeat();
      }
      if(job.id==='hook'){
        const {target}=order;
        tip.textContent='Slide or tap ingots onto the pan. Match '+target+' marks.';
        const beam=node('span','fw-beam'), pan=node('div','fw-pan'), rack=node('div','fw-ingots'), counter=post('Iron',0,target);
        pan.setAttribute('aria-label','Scale pan');rack.setAttribute('aria-label','Available ingots');
        bench.append(beam,pan,counter);action.append(rack);
        const blocks=new Map();
        const update=()=>{
          const sum=token.proof.reduce((a,b)=>a+b,0);
          counter.textContent='Iron '+sum+' / '+target;
          bench.style.setProperty('--tilt',Math.sign(sum-target)*9+'deg');
          for(const [n,b] of blocks){
            const set=token.proof.includes(n);
            const parent=set?pan:rack;if(b.parentElement!==parent)parent.append(b);
            b.setAttribute('aria-label',(set?'Remove ':'Add ')+n+'-mark ingot');
          }
          feedback(feel,sum>target?'Too heavy by '+(sum-target)+'. Take an ingot off.':sum<target?(target-sum)+' marks lighter than Torren’s weight.':'The pans are level.',sum>target?'wrong':'');
          if(sum===target)tryDone();
        };
        const toggle=(n,b)=>{
          if(!activeNow()||token.finishing)return;
          const refocus=b?.matches(':focus-visible');
          token.proof=token.proof.includes(n)?token.proof.filter(k=>k!==n):[...token.proof,n];
          spark(beam);update();if(refocus)b.focus();
        };
        for(const n of order.values){
          let lastDrag=-1000;
          const b=btn(String(n),e=>{if(e.detail===0||performance.now()-lastDrag>240)toggle(n,b);},'fw-ingot');
          blocks.set(n,b);
          b.addEventListener('pointerdown',e=>{
            if(pointer||e.button!==0)return;
            pointer={id:e.pointerId,x:e.clientX,y:e.clientY};
            b.setPointerCapture(e.pointerId);
          });
          b.addEventListener('pointerup',e=>{
            if(pointer?.id!==e.pointerId)return;
            const moved=Math.hypot(e.clientX-pointer.x,e.clientY-pointer.y)>14;
            pointer=null;
            if(!moved)return;
            lastDrag=performance.now();
            const drop=document.elementFromPoint(e.clientX,e.clientY);
            if(b.hasPointerCapture(e.pointerId))b.releasePointerCapture(e.pointerId);
            // Reparent only after the browser finishes dispatching this gesture.
            if((!token.proof.includes(n)&&pan.contains(drop))||(token.proof.includes(n)&&rack.contains(drop)))
              root.setTimeout(()=>toggle(n,b),24);
          });
          b.addEventListener('pointercancel',()=>{pointer=null;});rack.append(b);
        }
        update();
      }
    }
    d.addEventListener('cancel',e=>{e.preventDefault();d.close();});
    d.addEventListener('close',()=>{run=null;active=null;d.remove();back?.();},{once:true});
    d.querySelector('.fw-close').onclick=()=>d.close();
    active=d;document.body.append(d);d.showModal();menu();return true;
  }
  const api=Object.freeze({jobs,ticket,solved,settle,bellowsPulse,open,isOpen:()=>!!active?.open});
  if(typeof module==='object')module.exports=api;
  else root.TorrenForge=api;
})(typeof globalThis==='undefined'?this:globalThis);
