import {path,clear,distance,points,spawn} from './paths.js?v=keeps1';
import {lead} from './journal.js?v=toma1';

// A tap, the thumbstick and the keyboard all move the same pair of feet.
// Keep the child's trail on steps the hero really made, including turns at
// Salt Cut. Replaying a straight line between two distant points cuts corners.
export function walkers(q){
  const hero={...spawn(q),steps:0,moving:false};
  if(q.fight){
    const foe=points(q).find(p=>p.id===q.fight.kind);
    Object.assign(hero,{x:foe.tx,y:foe.ty,face:'up'});
  }
  let route=[],arrive,child=null,trail=[],length=0;
  function stop(){
    route=[];arrive=null;hero.moving=false;
    if(child)child.moving=false;
  }
  function walk(target,done){
    stop();
    route=path(q,hero,target);
    if(!route.length)return false;
    arrive=done;
    return true;
  }
  function step(actor,target,pace){
    const d=distance(actor,target),n=Math.min(d,pace);
    if(!n)return 0;
    const dx=target.x-actor.x,dy=target.y-actor.y;
    if(Math.abs(dx)>(actor===child ? .27 : .79)*Math.abs(dy))actor.face=dx<0?'left':'right';
    else if(actor!==child)actor.face=dy<0?'up':'down';
    actor.x+=dx*n/d;actor.y+=dy*n/d;
    actor.steps+=n;actor.moving=true;
    return n;
  }
  function follow(start){
    if(!start){
      const sign=hero.face==='down'?-1:1;
      const opts=[[125,0],[-125,0],[73,91*sign],[-66,85*sign],[0,84*sign],[-75,0],[75,0],[0,-85*sign]];
      start=opts.map(([dx,dy])=>({x:hero.x+dx,y:hero.y+dy})).find(p=>clear(q,hero,p))||hero;
    }
    child={x:start.x,y:start.y,moving:false,steps:0,face:start.x>hero.x?'left':'right'};
    trail=path(q,child,{x:hero.x,y:hero.y});
    length=trail.reduce((d,p,i)=>d+distance(i?trail[i-1]:child,p),0);
  }
  if(lead(q))follow();
  function tick(seconds,dx,dy){
    const pace=seconds*495,manual=Math.hypot(dx,dy);
    hero.moving=false;
    if(child)child.moving=false;
    let moved=0;
    if(manual){
      stop();
      const sx=dx*pace/Math.max(1,manual),sy=dy*pace/Math.max(1,manual);
      for(const [x,y] of [[sx,sy],[sx,0],[0,sy]]){
        const to={x:hero.x+x,y:hero.y+y};
        if((x||y)&&clear(q,hero,to)){moved=step(hero,to,pace);break;}
      }
    }else if(route.length){
      moved=step(hero,route[0],pace);
      if(distance(hero,route[0])<.01)route.shift();
    }
    if(child){
      if(moved){trail.push({x:hero.x,y:hero.y});length+=moved;}
      let budget=Math.min(Math.max(0,length-168),pace*1.24);
      while(budget>.01&&trail.length){
        const d=step(child,trail[0],budget);
        length-=d;budget-=d;
        if(distance(child,trail[0])<.01)trail.shift();
      }
    }
    if(!route.length&&arrive){
      const done=arrive;stop();done();
    }
  }
  return {hero,get child(){return child;},walk,tick,stop,follow,update(next){q=next;}};
}
