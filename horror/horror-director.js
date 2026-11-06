/* No timers, storage writes or independent animation loops. Gameplay supplies time. */
(()=>{'use strict';
function create({events,random=Math.random}){
 let clock=0,next=45+random()*55,active=null,last='',intensity=0,still=0,lastArea='',blocked=true;
 const cooldowns=new Map(),areas=new Map(),visits=new Map();
 function cancel(){if(active){active.cancel();active=null;}next=Math.max(next,clock+35+random()*40);}
 function start(event,state,rng=random){
  if(!event.start(state,rng))return false;
  active=event;last=event.id;intensity=Math.min(3,intensity+(event.intensity||1));
  cooldowns.set(event.id,clock+(event.cooldown||180));areas.set(state.area,clock+150);
  next=clock+70+random()*100;return true;
 }
 function tick(dt,state){
  if(state.blocked||!Number.isFinite(dt)||dt>1){blocked=true;cancel();return;}
  if(state.suspended)return;
  blocked=false;dt=Math.max(0,Math.min(.1,dt));clock+=dt;intensity=Math.max(0,intensity-dt/100);
  still=state.moved>.01?0:still+dt;
  state.area=Math.floor(state.hero.x/180)+','+Math.floor(state.hero.y/180);
  state.still=still;state.revisited=visits.has(state.area)&&state.area!==lastArea;
  if(state.area!==lastArea){visits.set(state.area,clock);lastArea=state.area;if(visits.size>64)visits.delete(visits.keys().next().value);}
  if(active){if(!active.tick(dt,state)){active.cancel();active=null;next=Math.max(next,clock+65+random()*85);}return;}
  if(clock<next||intensity>1.5||(areas.get(state.area)||0)>clock)return;
  const eligible=events.filter(e=>e.id!==last&&(cooldowns.get(e.id)||0)<=clock&&e.eligible(state));
  if(!eligible.length){next=clock+12+random()*14;return;}
  if(!start(eligible[Math.floor(random()*eligible.length)],state))next=clock+15+random()*15;
 }
 return{tick,cancel,isActive:()=>!!active,status:()=>({clock,next,event:active?.id||null,intensity,still,visited:visits.size,blocked}),
  // Exposed only by the loopback development adapter, never by the public page.
  force(id,state,seed=1){let n=seed>>>0;const seeded=()=>{n=(1664525*n+1013904223)>>>0;return n/4294967296;};if(state.blocked)return false;cancel();state.area=Math.floor(state.hero.x/180)+','+Math.floor(state.hero.y/180);const e=events.find(e=>e.id===id);state.forced=true;try{return !!e&&e.eligible(state)&&start(e,state,seeded);}finally{state.forced=false;}}};
}
window.WillowmereHorrorDirector={create};
})();
