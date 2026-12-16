// The eels know the position of a splash, never the position of a player.
// Throwing a stone buys distance, not seconds. Reading, stopping and
// switching tabs cannot use up the distraction.
// The bank follows the sloping steps from the high wall to the lamp.
const stair=p=>Math.max(430,Math.min(659,448+(p.x-698)*1.32));
export const depth=p=>Math.max(0,Math.min(1,(1025-p.y)/75,(p.y-stair(p))/55));
export const wet=p=>depth(p)>0;
export const landing=p=>p.y<=stair(p);
export const canThrow=p=>p.x>55&&p.x<969&&p.y>678&&p.y<995;
export function pool(){
  return {eels:[{x:678,y:847,sign:-1},{x:528,y:949,sign:-1}],
    time:0,rings:[],noise:null,budget:0,trail:0,pebble:null,thrown:false};
}
function splash(p,x,y,size){
  p.rings.push({x,y,size,at:p.time});
  p.noise={x,y,at:p.time};
}
export function throwAt(p,hero,target){
  if(!canThrow(target))return false;
  p.pebble={start:{x:hero.x,y:hero.y-143},target,at:p.time};
  p.thrown=true;
  return true;
}
export function drip(p){
  splash(p,283,694,95);
}
export function swim(p,dt,hero,moved,soft){
  p.time+=dt;
  p.rings=p.rings.filter(r=>p.time-r.at<1.1);
  let sound='';
  if(p.pebble&&p.time-p.pebble.at>.48){
    const {x,y}=p.pebble.target;
    p.pebble=null;p.budget=920;
    splash(p,x,y,146);sound='splash';
  }
  if(wet(hero)&&moved>0){
    p.budget=Math.max(0,p.budget-moved);
    p.trail-=moved;
    if(p.trail<=0){
      if(!soft&&!p.budget){
        splash(p,hero.x,hero.y,70);sound='splash';
      }else p.rings.push({x:hero.x,y:hero.y,size:soft?31:58,at:p.time});
      p.trail=soft?80:52;
    }
  }
  if(!p.budget&&p.noise&&p.time-p.noise.at>1.8)p.noise=null;
  for(let i=0;i<p.eels.length;i++){
    const eel=p.eels[i],sign=i===0?-1:1;
    const target=p.noise||{x:510+sign*280*Math.sin(p.time*.89),y:857+sign*48*Math.cos(p.time*1.1)};
    const dx=target.x+sign*38-eel.x,dy=target.y+sign*19-eel.y;
    const d=Math.hypot(dx,dy),step=Math.min(1,dt*(p.noise?790:128)/Math.max(.1,d));
    if(Math.abs(dx)>4)eel.sign=Math.sign(dx);
    eel.x+=dx*step;eel.y+=dy*step;
    if(p.noise&&wet(hero)&&Math.hypot(hero.x-eel.x,hero.y-eel.y)<69)return 'bite';
  }
  return sound;
}
