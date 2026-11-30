/* Frequent, distance-driven arithmetic skirmishes. Integration owns safe spots and rewards. */
const plans=Object.freeze({
 forest:Object.freeze({minimum:150,jitter:90,between:4500,
  options:Object.freeze(['rootlurker','lantern-thief'])})
});
function roll(random){
 const u=Number(random());
 return Number.isFinite(u)?Math.max(0,Math.min(.999999,u)):.5;
}
export function makeRoamSchedule({random=Math.random,history={}}={}){
 const area=new Map();
 let active=null, serial=0;
 function forArea(zone){
  if(area.has(zone))return area.get(zone);
  const p=plans[zone];
  if(!p)return null;
  const old=history[zone],last=p.options.includes(old?.last)?old.last:null;
  const frame={last,next:p.minimum+roll(random)*p.jitter,travel:0,till:Number.isFinite(old?.till)?old.till:0};
  area.set(zone,frame);return frame;
 }
 function step({zone,distance,now,eligible,mounted=false}={}){
  const p=plans[zone],f=forArea(zone);
  if(!p||!f||!eligible||active||!Number.isFinite(now)||!Number.isFinite(distance)||distance<=0||distance>20)return null;
  // Count actual feet displacement only. Riding does not rush the next fight.
  f.travel=Math.min(f.next,f.travel+distance*(mounted?.68:1));
  if(f.travel<f.next||now<f.till)return null;
  const choices=p.options.filter(id=>id!==f.last);
  const kind=choices[Math.floor(roll(random)*choices.length)];
  active=Object.freeze({zone,kind,serial:++serial});return active;
 }
 function settle(ticket,now){
  if(ticket!==active||!active)return false;
  const f=forArea(ticket.zone),p=plans[ticket.zone];
  f.last=ticket.kind;f.travel=0;f.next=p.minimum+roll(random)*p.jitter;
  f.till=(Number.isFinite(now)?now:0)+p.between;active=null;return true;
 }
 function snapshot(){
  return Object.fromEntries([...area].map(([zone,f])=>[zone,{last:f.last,till:f.till}]));
 }
 return {step,settle,snapshot};
}
