/* No timers, storage writes or independent animation loops. Gameplay supplies time. */
(()=>{'use strict';
function create({events,random=Math.random,onFirstEvent=()=>{}}){
 let clock=0,next=30+random()*15,active=null,last='',intensity=0,still=0,lastArea='',blocked=true,firstPending=true;
 const cooldowns=new Map(),areas=new Map(),visits=new Map();
 function cancel(){if(active){active.cancel();active=null;}next=Math.max(next,clock+35+random()*40);}
 function start(event,state,rng=random){
  if(!event.start(state,rng))return false;
  active=event;last=event.id;intensity=Math.min(3,intensity+(event.intensity||1));
  cooldowns.set(event.id,clock+(event.cooldown||180));areas.set(state.area,clock+75);
  next=clock+45+random()*65;
  if(firstPending){firstPending=false;if(!state.preview)onFirstEvent(event.id);}
  return true;
 }
 function tick(dt,state){
  if(state.blocked||!Number.isFinite(dt)||dt>1){blocked=true;cancel();return;}
  if(state.suspended)return;
  blocked=false;dt=Math.max(0,Math.min(.1,dt));clock+=dt;intensity=Math.max(0,intensity-dt/45);
  still=state.moved>.01?0:still+dt;
  state.area=Math.floor(state.hero.x/180)+','+Math.floor(state.hero.y/180);
  state.still=still;state.revisited=visits.has(state.area)&&state.area!==lastArea;
  if(state.area!==lastArea){visits.set(state.area,clock);lastArea=state.area;if(visits.size>64)visits.delete(visits.keys().next().value);}
  if(active){if(!active.tick(dt,state)){active.cancel();active=null;next=Math.max(next,clock+40+random()*55);}return;}
  if(clock<next||intensity>1.5||(areas.get(state.area)||0)>clock)return;
  if(firstPending){
   // The first omen is always visible: prefer the Pilgrim or a window,
   // then fall back to the moving shadow if the player is far from buildings.
   const visible=events.filter(e=>(e.id==='pilgrim'||e.id==='windows')&&e.eligible(state));
   const fallback=events.find(e=>e.id==='ambient'&&e.eligible(state));
   const event=visible.find(e=>e.id==='pilgrim')||visible[0]||fallback;
   if(!event||!start(event,{...state,intro:true}))next=clock+5;
   return;
  }
  const eligible=events.filter(e=>e.id!==last&&(cooldowns.get(e.id)||0)<=clock&&e.eligible(state));
  if(!eligible.length){next=clock+10+random()*12;return;}
  const visual=eligible.filter(e=>e.id==='pilgrim'||e.id==='windows');
  const pool=visual.length&&random()<.7?visual:eligible;
  if(!start(pool[Math.floor(random()*pool.length)],state))next=clock+12+random()*12;
 }
 return{tick,cancel,isActive:()=>!!active,status:()=>({clock,next,event:active?.id||null,intensity,still,visited:visits.size,blocked,firstPending}),
  // Exposed only by the loopback development adapter, never by the public page.
  force(id,state,seed=1){let n=seed>>>0;const seeded=()=>{n=(1664525*n+1013904223)>>>0;return n/4294967296;};if(state.blocked)return false;cancel();state.area=Math.floor(state.hero.x/180)+','+Math.floor(state.hero.y/180);const e=events.find(e=>e.id===id);state.forced=true;try{return !!e&&e.eligible(state)&&start(e,state,seeded);}finally{state.forced=false;}}};
}
window.WillowmereHorrorDirector={create};
})();
