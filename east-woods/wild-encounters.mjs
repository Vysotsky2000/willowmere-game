import {points,stops,clearings,creekAt,distance,world} from './trail-layout.mjs';

export const wildKinds=Object.freeze(['thornboar','gloamowl','briarhart']);
export const wildPrizes=Object.freeze({
 thornboar:{xp:6,gold:1},gloamowl:{xp:7,gold:1},briarhart:{xp:8,gold:2}
});
export function dangerAt(p){
 if(!p||!Number.isFinite(p.x)||!Number.isFinite(p.y))return false;
 // No ambush at the trailhead, hare, bridges, prepared duels or watch garden.
 if(stops.some(s=>distance(p,points[s.at])<142)||creekAt(p,70))return false;
 for(const [start,end] of [['northBank','stoneBridge'],['lowerPier','lowerBridge']]){
  const a=points[start],b=points[end],dx=b.x-a.x,dy=b.y-a.y;
  const t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy)));
  if(Math.hypot(p.x-a.x-t*dx,p.y-a.y-t*dy)<85)return false;
 }
 const meadow=clearings.find(c=>c.id==='meadow');
 if(((p.x-meadow.center.x)/(meadow.rx+90))**2+((p.y-meadow.center.y)/(meadow.ry+85))**2<=1)return false;
 if(p.x<points.cross.x+100)return false;
 return true;
}
export function createWildPacing({random=Math.random,read=()=>null,write=()=>{}}={}){
 const between=(a,b)=>a+Math.max(0,Math.min(.999999,Number(random())||0))*(b-a);
 let saved;try{saved=read()}catch{}
 let remaining=Number.isFinite(saved?.remaining)&&saved.remaining>=0&&saved.remaining<=900?saved.remaining:between(275,490);
 let previous=wildKinds.includes(saved?.previous)?saved.previous:null;
 let checkpoint=remaining;
 const persist=()=>{try{write({remaining,previous});checkpoint=remaining;}catch{}};
 function advance(from,to){
  const moved=distance(from,to);
  if(!Number.isFinite(moved)||moved<=0||moved>45||!dangerAt(from)||!dangerAt(to))return null;
  remaining=Math.max(0,remaining-moved);
  if(remaining>0){if(checkpoint-remaining>70)persist();return null;}
  // Rotate away from the previous encounter; habitats influence the draw.
  const habitats=to.y<world.height*.32?['gloamowl','briarhart','gloamowl','thornboar']:
   to.x<world.width*.48?['thornboar','briarhart','thornboar','gloamowl']:
   ['briarhart','gloamowl','briarhart','thornboar'];
  const picks=habitats.filter(k=>k!==previous);
  previous=picks[Math.floor(between(0,picks.length))];
  remaining=between(560,860);persist();return previous;
 }
 return {advance,persist};
}
