(()=>{'use strict';
function create({sprite,free,lineFree,routeTo,anchors,audio={sound(){}},onEnd=()=>{},onEscape=()=>{}}){
 let actor=null,age=0,duration=0,mode=0,path=[],stepIndex=0,alpha=0,aware=false,hidden=false,search=0,repath=0,rng=Math.random,lastHeard=null,escaped=false,closeBreath=false,preview=false;
 const ready=()=>sprite.complete&&sprite.naturalWidth>0;
 const candidates=s=>anchors.filter(p=>{const d=Math.hypot(p.x-s.hero.x,p.y-s.hero.y);return d>130&&d<370&&(!s.view||(Math.abs(p.x-s.view.x)<s.view.halfX-20&&p.y>s.view.y-s.view.halfY+120&&p.y<s.view.y+s.view.halfY))&&free(p.x,p.y);});
 function plan(q){const route=routeTo(actor,q);if(route&&route.every((v,i)=>free(v.x,v.y)&&lineFree(i?route[i-1]:actor,v))){path=route;stepIndex=0;return true;}return false;}
 function start(s,r){
  // Safe previews need a known clear staging point; normal play remains random.
  const pool=s.preview&&free(787,544)?[{x:787,y:544}]:candidates(s);
  if(!pool.length||!ready())return false;
  const p=pool[Math.floor(r()*pool.length)];actor={x:p.x,y:p.y,height:118};rng=r;age=0;preview=!!s.preview;
  mode=preview?0:Math.floor(r()*6);duration=preview?12:(mode>=4?30+r()*15:7+r()*9);path=[];stepIndex=0;alpha=0;aware=false;hidden=false;search=0;repath=0;lastHeard=null;escaped=false;closeBreath=false;
  if(mode===1||mode===2){const ends=anchors.filter(q=>Math.hypot(q.x-p.x,q.y-p.y)>45&&Math.hypot(q.x-p.x,q.y-p.y)<200&&free(q.x,q.y));if(ends.length)plan(ends[Math.floor(r()*ends.length)]);}
  return true;
 }
 function hear(hero){if(!actor)return;hidden=false;aware=true;search=0;
  // Sound indicates an area, never exact player coordinates. Replan only on a new sound.
  const q={x:hero.x+(rng()-.5)*85,y:hero.y+(rng()-.5)*85};lastHeard=q;
  if(!free(q.x,q.y)||!plan(q)){const near=anchors.filter(p=>free(p.x,p.y)).sort((a,b)=>Math.hypot(a.x-q.x,a.y-q.y)-Math.hypot(b.x-q.x,b.y-q.y));if(near.length)plan(near[0]);}
  repath=3+2*rng();audio.sound('breath',actor.x,actor.y);
 }
 function hide(){if(!actor)return;hidden=true;search=0;repath=99;}
 function tick(dt,s){age+=dt;repath-=dt;const distance=Math.hypot(actor.x-s.hero.x,actor.y-s.hero.y);
  if(mode>=4&&age>2){if(!aware&&distance<270&&s.moved>.1)hear(s.hero);
   if(aware){if(hidden){search+=dt;if(search>7&&!escaped){escaped=true;onEscape();duration=Math.min(duration,age+3);const ends=anchors.filter(p=>Math.hypot(p.x-s.hero.x,p.y-s.hero.y)>160&&free(p.x,p.y));if(ends.length)plan(ends[Math.floor(rng()*ends.length)]);}}
    else if(repath<=0&&s.moved>.1&&distance<320)hear(s.hero);
    else if(distance>380){if(!escaped){escaped=true;onEscape();}duration=Math.min(duration,age+2);}
   }
  }
  if(distance<40&&!hidden&&!preview){if(!closeBreath){audio.sound('breath',actor.x,actor.y,.6);closeBreath=true;}duration=Math.min(duration,age+1.2);aware=false;}
  const facing=(s.hero.face==='up'&&actor.y<s.hero.y)||(s.hero.face==='down'&&actor.y>s.hero.y)||(s.hero.face==='left'&&actor.x<s.hero.x)||(s.hero.face==='right'&&actor.x>s.hero.x);
  if(path.length&&stepIndex<path.length&&(mode!==2||!facing)){const p=path[stepIndex],dx=p.x-actor.x,dy=p.y-actor.y,d=Math.hypot(dx,dy),step=Math.min(d,dt*(aware?35:mode===2?55:25));const target={x:actor.x+(d?dx/d*step:0),y:actor.y+(d?dy/d*step:0)};if(free(target.x,target.y)&&lineFree(actor,target)){actor.x=target.x;actor.y=target.y;if(d<=step+.01)stepIndex++;}else path=[];}
  alpha=Math.max(0,Math.min(1,age/1.6,(duration-age)/1.7))*(preview ? .96 : (mode===3?Math.max(.07,.6*(1-distance/340)):.65));return age<duration;
 }
 function draw(g){if(!actor||!ready())return;g.save();g.globalAlpha=alpha;g.drawImage(sprite,actor.x-39,actor.y-118,78,118);g.restore();}
 return{id:'pilgrim',cooldown:330,intensity:1.4,eligible:s=>ready()&&candidates(s).length>0,start,tick,hide,hear,aware:()=>aware,hidden:()=>hidden,distance:hero=>actor?Math.hypot(actor.x-hero.x,actor.y-hero.y):Infinity,
  cancel(){actor=null;path=[];aware=false;hidden=false;preview=false;onEnd();},draw,actor:()=>actor,status:()=>actor?{...actor,mode,age,alpha,aware,hidden,lastHeard,remaining:path.length-stepIndex}:null};
}
window.WillowmereHollowPilgrim={create};
})();
