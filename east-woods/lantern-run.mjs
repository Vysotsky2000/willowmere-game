import {circuit, points, distance} from './trail-layout.mjs';

// Sample the very same roads the player can explore, including both bridges.
// The hare's lane is offset a little across the road, never through the water.
let length = 0;
const legs = circuit.slice(1).map((id,i)=>{
  const a=points[circuit[i]], b=points[id], start=length, span=distance(a,b);
  length+=span;
  return {id,a,b,start,span,end:length,dx:(b.x-a.x)/span,dy:(b.y-a.y)/span};
});
export const finishLine = length;
export const sections = Object.freeze([
  ['northBank','canter','Hazel Rise'],
  ['northFork','trot','Heron Bridge'],
  ['southFork','canter','Fern Run'],
  ['westBend','trot','Willow Bridge'],
  ['cross','canter','Home stretch']
].map(([id,gait,name],i)=>({id,gait,name,index:i,end:legs.find(l=>l.id===id).end})));
export function zone(s){
  return sections.find(l=>s<l.end) || sections.at(-1);
}
export function sample(s,offset=0){
  const at=Math.min(length,Math.max(0,s));
  const l=legs.find(leg=>leg.end>at) || legs.at(-1);
  // Blend normals over a short distance so the hare doesn't pop at bends.
  const blend=Math.max(0,1-(l.end-at)/48);
  const next=legs[(legs.indexOf(l)+1)%legs.length];
  const nx=l.dx+(next.dx-l.dx)*blend, ny=l.dy+(next.dy-l.dy)*blend;
  return {x:l.a.x+(at-l.start)*l.dx-ny*offset,
    y:l.a.y+(at-l.start)*l.dy+nx*offset,face:l.dx>0?'right':'left'};
}
export function startRun(pace){
  // A faster rider races a faster hare. Don't make the high-rank bends too
  // short for thumbs, or a low-rank race impossible to win.
  const speed=Number.isFinite(pace)?Math.max(195,Math.min(236,pace*.85)):200;
  return {speed,horse:0,hare:0,countdown:3,gait:'trot',breath:1,outcome:null};
}
export function changeGait(run,gait){
  if(run.outcome||!['canter','trot'].includes(gait))return;
  if(gait==='trot'||run.breath>=.20)run.gait=gait;
}
export function tickRun(run,dt){
  if(run.outcome||!Number.isFinite(dt)||dt<=0)return;
  dt=Math.min(.09,dt);
  if(run.countdown>0){
    run.countdown=Math.max(0,run.countdown-dt);
    return;
  }
  const inCanter=run.gait==='canter';
  const gold=zone(run.horse).gait==='canter';
  const stride=run.speed*(inCanter?(gold?1.42:.45):1);
  const hop=run.speed*(1.085+.022*Math.sin(4*Math.PI*run.hare/length));
  run.breath=Math.max(0,Math.min(1,run.breath+dt*(inCanter?-1/5:1/2.5)));
  if(!run.breath)run.gait='trot';
  const us=(length-run.horse)/stride, them=(length-run.hare)/hop;
  const step=Math.min(us,them,dt);
  run.horse+=step*stride;run.hare+=step*hop;
  // Resolve by actual crossing time, not which sprite gets updated first.
  if(Math.min(us,them)<=dt){
    run.outcome=us<=them?'won':'lost';
    if(us<=them)run.horse=length;else run.hare=length;
  }
}
