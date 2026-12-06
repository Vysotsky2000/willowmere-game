/* Night Witness arithmetic: one drawn cut, three marks through two fading waves. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root)root.WillowmereWitnessSlash=api;
})(typeof globalThis==='undefined'?window:globalThis,function(){
 'use strict';
 const WAVE_MS=12000, FADE_MS=1700;
 function phaseAt(ms){
   const wave=Math.min(1,Math.floor(ms/WAVE_MS));
   return {wave,fading:ms>=((wave+1)*WAVE_MS-FADE_MS),expired:ms>=2*WAVE_MS};
 }
 function shuffled(values,random){
   const a=[...values];for(let i=a.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;
 }
 function makeBoard(random=Math.random,previous=[]){
   const pool=[30,36,42,48,54,60,66,72];
   const cut=shuffled(pool.filter(n=>!previous.includes(n)),random).slice(0,3);
   const nearby=[...new Set(cut.flatMap(n=>[n-2,n-1,n+1,n+2]))];
   const marks=shuffled([...cut,...shuffled(nearby,random).slice(0,9)],random);
   return {cut,marks};
 }
 function touches(from,to,points){
   const dx=to.x-from.x,dy=to.y-from.y,len=dx*dx+dy*dy;
   return points.flatMap((p,index)=>{
     const t=len?Math.min(1,Math.max(0,((p.x-from.x)*dx+(p.y-from.y)*dy)/len)):0;
     const near=(p.x-from.x-dx*t)**2+(p.y-from.y-dy*t)**2<=p.r*p.r;
     return near?[{index,t}]:[];
   }).sort((a,b)=>a.t-b.t).map(p=>p.index);
 }
 function mount({host,panel,board,nextBoard,finish}){
   let active=null,hit=new Set(),locked=false,mode='drag',last=null,points=[],trail=[],raf=0,elapsed=0,lastFrame=null,wave=0;
   const field=document.createElement('div');field.id='witness-slash-field';field.className='witness-slash-field';field.dataset.wave='1';
   field.setAttribute('role','group');field.setAttribute('aria-label','Night Witness: slice the multiples of six');
   const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),wire=document.createElementNS(ns,'polyline');
   svg.setAttribute('aria-hidden','true');svg.append(wire);
   const marks=board.marks.map((n,i)=>{
     const b=document.createElement('button');b.type='button';b.className='witness-mark';
     b.dataset.mark=String(n);b.dataset.index=String(i);b.textContent=n;
     b.style.setProperty('--drift-duration',(5500+(i%5)*700)+'ms');
     b.style.setProperty('--drift-delay',(-(i*973%6600))+'ms');
     b.setAttribute('aria-pressed','false');field.append(b);return b;
   });
   field.append(svg);host.append(field);
   const status=document.createElement('p');status.className='witness-slash-note';status.setAttribute('role','status');
   const toggle=document.createElement('button');toggle.type='button';toggle.className='witness-slash-mode';
   toggle.textContent='Tap instead';toggle.setAttribute('aria-pressed','false');panel.append(status,toggle);
   const base=()=>mode==='drag'?'One swipe. Avoid the other numbers.':'Tap only the three multiples of 6.';
   status.textContent=base();
   function wirePaint(){wire.setAttribute('points',trail.map(p=>p.x+','+p.y).join(' '));}
   function reset(message){
     hit.clear();trail=[];last=null;wirePaint();
     for(const m of marks){m.classList.remove('cut','bad');m.setAttribute('aria-pressed','false');}
     status.textContent=message||base();
   }
   function commit(success,reason){
     if(locked)return;locked=true;cancelAnimationFrame(raf);
     field.classList.add(success?'slice-good':'slice-bad');
     status.textContent=success?'Cold iron cuts through!':reason==='timeout'?'Too slow. The Witness strikes.':'That wasn’t a multiple of 6.';
     marks.forEach(b=>b.disabled=true);toggle.disabled=true;
     finish(success,reason);
   }
   function mark(i,immediate=false){
     if(locked||hit.has(i))return;
     const n=board.marks[i],button=marks[i];
     if(n%6!==0){button.classList.add('bad');commit(false);return;}
     hit.add(i);button.classList.add('cut');button.setAttribute('aria-pressed','true');
     status.textContent=hit.size+' / 3 cut';
     if(immediate&&hit.size===3)commit(true);
   }
   function measure(){
     const p=field.getBoundingClientRect();const w=p.width,h=p.height;
     svg.setAttribute('viewBox','0 0 '+w+' '+h);
     points=marks.map(b=>{const r=b.getBoundingClientRect();return {x:r.x+r.width/2-p.x,y:r.y+r.height/2-p.y,r:Math.min(r.width,r.height)*.49};});
     return p;
   }
   function sample(e){
     const f=field.getBoundingClientRect(),now={x:e.clientX-f.x,y:e.clientY-f.y};
     trail.push(now);if(trail.length>80)trail.shift();wirePaint();
     for(const i of touches(last||now,now,points))mark(i);
     last=now;
   }
   function abandon(){
     if(active===null)return;
     active=null;field.classList.remove('steady');
     if(!locked)reset();
   }
   field.addEventListener('pointerdown',e=>{
     if(mode!=='drag'||locked||active!==null||e.button!==0)return;
     active=e.pointerId;field.classList.add('steady');reset();measure();
     field.setPointerCapture?.(active);sample(e);e.preventDefault();
   });
   field.addEventListener('pointermove',e=>{
     if(active!==e.pointerId||locked)return;
     for(const p of e.getCoalescedEvents?.()||[])sample(p);
     sample(e);
   });
   field.addEventListener('pointerup',e=>{
     if(active!==e.pointerId||locked)return;
     sample(e);active=null;field.classList.remove('steady');
     if(!locked){
       if(hit.size===3)commit(true);
       else reset(hit.size?'Finish all three in one swipe. Try again.':base());
     }
   });
   field.addEventListener('pointercancel',abandon);
   field.addEventListener('lostpointercapture',abandon);
   for(const [i,b] of marks.entries()){
     b.addEventListener('click',()=>{if(mode==='tap')mark(i,true);});
     b.addEventListener('keydown',e=>{
       if(e.key==='Enter'||e.key===' '){e.preventDefault();if(active===null)mark(i,true);}
     });
   }
   toggle.addEventListener('click',()=>{
     mode=mode==='drag'?'tap':'drag';
     field.dataset.mode=mode;toggle.textContent=mode==='drag'?'Tap instead':'Swipe instead';
     toggle.setAttribute('aria-pressed',String(mode==='tap'));abandon();reset();
   });
   function refresh(){
     abandon();board=nextBoard(board.cut);
     for(const [i,b] of marks.entries()){b.dataset.mark=String(board.marks[i]);b.textContent=board.marks[i];}
     field.dataset.wave=String(wave+1);
     field.classList.remove('fading');reset('New numbers. You can still strike.');
   }
   function tick(now){
     if(locked||!field.isConnected)return;
     if(!document.hidden&&lastFrame!==null)elapsed+=Math.min(150,now-lastFrame);
     lastFrame=document.hidden?null:now;
     const clock=phaseAt(elapsed);
     if(clock.expired){commit(false,'timeout');return;}
     if(clock.wave!==wave){wave=clock.wave;refresh();}
     if(clock.fading&&!field.classList.contains('fading')){
       field.classList.add('fading');
       if(!hit.size)status.textContent=wave?'It’s about to strike!':'These numbers are fading.';
     }
     raf=requestAnimationFrame(tick);
   }
   function pause(){lastFrame=null;}
   document.addEventListener('visibilitychange',pause);
   measure();raf=requestAnimationFrame(tick);
   return ()=>{cancelAnimationFrame(raf);document.removeEventListener('visibilitychange',pause);field.remove();};
 }
 return Object.freeze({makeBoard,touches,phaseAt,mount});
});
