import {mountedFootprint,navigable,points} from './trail-layout.mjs';

const faces=new Set(['up','down','left','right']);
const finite=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y);
// Candidate trailhead, inside the existing East Bank meadow polygon. The
// village must still check its *own* current collision and lineFree first.
export const trailhead=Object.freeze({x:1472,y:870});
export const villagePath='/village-2d/';
export const trailPath='/east-woods/';
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const nearVillageReturn=p=>finite(p)&&distance(p,trailhead)<=38&&faces.has(p.face);
const returnWithinSafeSample=p=>nearVillageReturn(p);

// These adapters are explicit to make tests and save ownership checks honest.
// Moving to another character/tab never writes to the original profile.
export function eastWoodsSeam({profiles,ss,ls,trainedRule}){
 const startOwner=profiles.saveKey();
 const cache=startOwner+'-east-woods-v1';
 function active(){return typeof startOwner==='string'&&startOwner.length>0&&profiles.selectedExplicitly()&&profiles.saveKey()===startOwner;}
 function read(storage,key){try{return JSON.parse(storage.getItem(key)||'null');}catch{return null;}}
 const write=(storage,key,data)=>{try{storage.setItem(key,JSON.stringify(data));return true;}catch{return false;}};
 function state(){
  if(!active())return null;
  try{
   const saved=read(ls,startOwner);
   return saved&&typeof saved==='object'&&!Array.isArray(saved)&&!saved.testKit?saved:null;
  }catch{return null;}
 }
 function knownMounted(s,value){
  try{return value===true&&trainedRule(s)===true;}catch{return false;}
 }
 function validated(raw,s){
  if(raw?.version!==1||!returnWithinSafeSample(raw.returnPoint)||!nearVillageReturn(s.villagePosition)||
     distance(raw.returnPoint,s.villagePosition)>2)return;
  const mounted=knownMounted(s,raw.pos?.mounted);
  const pos=finite(raw.pos)&&navigable(raw.pos,mounted?mountedFootprint:0)?raw.pos:points.gate;
  return {version:1,returnPoint:{x:raw.returnPoint.x,y:raw.returnPoint.y,face:raw.returnPoint.face},
   pos:{x:pos.x,y:pos.y,face:faces.has(pos.face)?pos.face:'right',mounted}};
 }
 const snapshots=new WeakMap();
 function readForUpdate(){
  if(!active())return null;
  try{
   const raw=ls.getItem(startOwner),s=JSON.parse(raw);
   if(!s||s.testKit||!validated(read(ss,cache),s))return null;
   snapshots.set(s,raw);return s;
  }catch{return null;}
 }
 function commit(s){
  try{
   if(!active()||!snapshots.has(s)||ls.getItem(startOwner)!==snapshots.get(s))return false;
   snapshots.delete(s);return write(ls,startOwner,s);
  }catch{return false;}
 }
 return {
  active,readForUpdate,commit,
  stage(point){
   const s=state();
   if(!s||!nearVillageReturn(point)||!nearVillageReturn(s.villagePosition)||
    distance(point,s.villagePosition)>2)return false;
   return write(ss,cache,{version:1,returnPoint:{x:s.villagePosition.x,y:s.villagePosition.y,face:s.villagePosition.face},
    pos:{...points.gate,face:'right',mounted:knownMounted(s,s.villagePosition.mounted)}});
  },
  load(){
   const s=state(),r=s&&validated(read(ss,cache),s);
   return r?{...r.pos,fromVillage:true}:{...points.gate,face:'right',mounted:false,fromVillage:false};
  },
  trainReady(){const s=state();return !!s&&knownMounted(s,true);},
  remember(p){
   const s=state(),r=s&&validated(read(ss,cache),s);
   if(!r||!finite(p)||!faces.has(p.face))return false;
   const mounted=knownMounted(s,p.mounted);
   if(!navigable(p,mounted?mountedFootprint:0))return false;
   return write(ss,cache,{...r,pos:{x:p.x,y:p.y,face:p.face,mounted}});
  },
  returnToVillage(p){
   const s=state(),r=s&&validated(read(ss,cache),s);
   if(!r||!active()||!finite(p)||distance(p,points.gate)>60)return false;
   const mounted=knownMounted(s,p.mounted);
   if(!navigable(p,mounted?mountedFootprint:0))return false;
   const pos={...s.villagePosition,...r.returnPoint};
   if(mounted)pos.mounted=true;else delete pos.mounted;
   // Re-read and merge immediately before write; do not overwrite newly
   // earned quest state, attributes or scores from the last screen.
   const latest=readForUpdate();
   if(!latest||!active())return false;
   pos.mounted=knownMounted(latest,mounted)?true:undefined;
   if(!pos.mounted)delete pos.mounted;
   latest.villagePosition=pos;
   if(!commit(latest))return false;
   try{ss.removeItem(cache);}catch{}
   return true;
  }
 };
}
