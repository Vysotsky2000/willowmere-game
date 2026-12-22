import {regions, gates, nearestRoad} from './terrain.js?v=woods2';
import {FIRST_WALK,REPEAT_WALK,regionJob,question,award,openRoadMath} from './road-math.mjs?v=road-resume1-woods2';

const canvas=document.querySelector('canvas'), ctx=canvas.getContext('2d');
const area=document.querySelector('#area'), enter=document.querySelector('#enter');
const returnCue=document.querySelector('#country-return-cue');
const woods=document.querySelector('#east-woods');
const map=document.querySelector('dialog'), figure=map.querySelector('figure');
const params=new URLSearchParams(location.search);
const owner=WillowmereProfiles.saveKey();
const storageKey=owner+'-country-position';
const pacingKey=owner+'-country-walk-math';
const paramsHaveGate=params.has('gate');
const explicitEast=params.get('gate')==='east';
let oldEast=false;
if(!paramsHaveGate){
  try{
    const saved=JSON.parse(sessionStorage.getItem(storageKey)||'null');
    const nearest=saved&&Number.isFinite(saved.x)&&Number.isFinite(saved.y)&&regions.reduce((a,b)=>Math.hypot(b.x-saved.x,b.y-saved.y)<Math.hypot(a.x-saved.x,a.y-saved.y)?b:a);
    oldEast=nearest?.name==='East road junction';
  }catch{}
}
// Retire the old destination without discarding any character or roadside rewards.
// A previous country URL or a reload inside its old area uses the same safe
// east-bank handoff as the village exit. No arbitrary cross-save teleport.
if(explicitEast||oldEast){
  if(WillowmereProfiles.selectedExplicitly()){
    try{
      const s=JSON.parse(localStorage.getItem(owner)||'null');
      if(s&&!s.testKit){
        sessionStorage.setItem('willowmere-east-woods-road',JSON.stringify({save:owner,at:Date.now()}));
        location.replace('/village-2d/?followEastWoods=1');
      }else location.replace('/village-2d/');
    }catch{location.replace('/village-2d/');}
  }else location.replace('/village-2d/');
}else{
let walked=0,lastCard='',nextStop=FIRST_WALK,roadDialog=null,pendingCard=null;
try{const pace=JSON.parse(sessionStorage.getItem(pacingKey));if (pace){
  if(Number.isFinite(pace.walked))walked=Math.max(0,Math.min(REPEAT_WALK,pace.walked));
  if(pace.started)nextStop=REPEAT_WALK;
  lastCard=typeof pace.lastCard==='string'?pace.lastCard:'';
  const card=pace.pendingCard;
  if(card?.area==='Millstream Towpath')card.area='East road junction';
  if(!paramsHaveGate&&regions.some(region=>region.name===card?.area)&&
      card.job===regionJob(card.area)&&Array.isArray(card.q?.picks)&&
      card.q.picks.includes(card.q.answer)&&Array.isArray(card.wrong))pendingCard=card;
}}catch{}
const side=Object.hasOwn(gates,params.get('gate'))?params.get('gate'):'south';
let position={...gates[side]},face='down',stride=0,goal=null,previous=0;
if(!params.has('gate')){
  try{
    const saved=JSON.parse(sessionStorage.getItem(storageKey));
    if(saved && nearestRoad(saved).distance<11)position=saved;
  }catch{}
}
const origin=params.get('from');
if(origin==='east' || origin==='forest')sessionStorage.setItem(storageKey+'-origin',origin);
else if(params.has('gate'))sessionStorage.removeItem(storageKey+'-origin');
history.replaceState(null,'','/country/');
const terrain=new Image();terrain.src='country.svg';
const fallback=new Image();fallback.src='/assets/hero-walk-painterly-v1.webp';
const keys=new Set();
const axes={ArrowUp:[0,-1],w:[0,-1],ArrowDown:[0,1],s:[0,1],ArrowRight:[1,0],d:[1,0],ArrowLeft:[-1,0],a:[-1,0]};
const stick=WillowmereIndoorJoystick.attach(document.querySelector('#stick'),(x,y)=>{if(x||y)goal=null;});
function save(){try{
  sessionStorage.setItem(storageKey,JSON.stringify(position));
  sessionStorage.setItem(pacingKey,JSON.stringify({walked,lastCard,started:nextStop===REPEAT_WALK,pendingCard}));
}catch{}}
function roadside(closest){
  if(roadDialog||map.open||walked<nextStop||currentGate||WillowmereProfiles.saveKey()!==owner)return;
  walked=0;nextStop=REPEAT_WALK;goal=null;keys.clear();stick.reset();
  const job=regionJob(closest.name),q=question(job,Math.random,lastCard);
  lastCard=q.tag;
  pendingCard={job,area:closest.name,q,wrong:[]};save();
  showRoadCard();
}
function showRoadCard(){
  const {job,area,q,wrong}=pendingCard;
  function clearCard(){pendingCard=null;save();}
  roadDialog=openRoadMath({job,area,q,wrong,onWrong(value){
      pendingCard.wrong=[...(pendingCard.wrong||[]),value];save();
    },onClose(){roadDialog=null;clearCard();},
    commit(){
      if(WillowmereProfiles.saveKey()!==owner)return null;
      if(!WillowmereProfiles.selectedExplicitly()){clearCard();return 0;}
      try{
        const s=JSON.parse(localStorage.getItem(owner)||'null');
        if(!s){clearCard();return 0;}
        const next=award(s,job);
        if(next?.silver)localStorage.setItem(owner,JSON.stringify(next.save));
        if(next)clearCard();
        return next?.silver??null;
      }catch{return null;}
    }});
}
addEventListener('pagehide',save);
addEventListener('blur',()=>{keys.clear();stick.reset();goal=null;save();});
addEventListener('keydown',e=>{if(axes[e.key]&&!map.open&&!roadDialog){e.preventDefault();keys.add(e.key);goal=null;}});
addEventListener('keyup',e=>keys.delete(e.key));
for(const r of regions){
  const label=document.createElement('b');label.textContent=r.name;
  label.style.left=r.x/10.24+'%';label.style.top=r.y/10.24+'%';figure.append(label);
}
for(const g of Object.values(gates)){
  const pin=document.createElement('i');pin.className='map-gate';pin.textContent='⌂';
  pin.setAttribute('aria-hidden','true');
  pin.style.left=g.x/10.24+'%';pin.style.top=g.y/10.24+'%';figure.append(pin);
}
const marker=document.createElement('i');marker.className='map-player';
marker.setAttribute('aria-hidden','true');figure.append(marker);
document.querySelector('#map').onclick=()=>{
  goal=null;keys.clear();stick.reset();
  marker.style.left=position.x/10.24+'%';marker.style.top=position.y/10.24+'%';
  map.showModal();
  const unit=figure.clientWidth/1024;
  marker.toggleAttribute('data-near-gate',Object.values(gates).some(g=>Math.hypot(position.x-g.x,position.y-g.y)*unit<13));
  marker.toggleAttribute('data-near-name',regions.some(r=>Math.abs(position.x-r.x)*unit<33&&Math.abs(position.y-r.y)*unit<10));
};
document.querySelector('#close').onclick=()=>map.close();
let left=0,top=0,scale=1,currentGate=null;
canvas.addEventListener('pointerdown',e=>{
  if(map.open||roadDialog)return;
  const target={x:left+e.clientX/scale,y:top+e.clientY/scale};
  const hit=nearestRoad(target);
  goal=hit.distance<15?hit.point:null;
});
function gateDestination(gate){
  const source=sessionStorage.getItem(storageKey+'-origin');
  if(source==='east'&&gate==='east')return {name:'East Village',path:'/east-village/'};
  if(source==='forest'&&gate==='west')return {name:'West Forest',path:'/west-forest/'};
  return {name:'Willowmere',path:'/village-2d/'};
}
enter.onclick=()=>{
  if(!currentGate||WillowmereProfiles.saveKey()!==owner)return;
  const destination=gateDestination(currentGate);
  if(destination.name!=='Willowmere'){location.assign(destination.path);return;}
  const gate=WillowmereCountryGates[currentGate];
  const state=JSON.parse(localStorage.getItem(owner)||'null');
  if(state && WillowmereProfiles.selectedExplicitly()){
    state.villagePosition={...state.villagePosition,x:gate.x,y:gate.y,face};
    localStorage.setItem(owner,JSON.stringify(state));
  }
  location.assign('/village-2d/');
};
woods.onclick=()=>{
  if(currentGate!=='east'||roadDialog||map.open||!WillowmereProfiles.selectedExplicitly()||WillowmereProfiles.saveKey()!==owner)return;
  try{sessionStorage.setItem('willowmere-east-woods-road',JSON.stringify({save:owner,at:Date.now()}));}
  catch{return;}
  location.assign('/village-2d/?followEastWoods=1');
};
function advance(dx,dy,dt){
  const len=Math.hypot(dx,dy);
  if(!len)return;
  const step=Math.min(1,len)*dt*43;
  const next={x:position.x+dx/len*step,y:position.y+dy/len*step};
  const hit=nearestRoad(next);
  if(hit.distance>9){
    const fraction=9/hit.distance;
    next.x=hit.point.x+(next.x-hit.point.x)*fraction;
    next.y=hit.point.y+(next.y-hit.point.y)*fraction;
  }
  const distance=Math.hypot(next.x-position.x,next.y-position.y);
  if(distance<.01){goal=null;return;}
  position=next;stride+=distance;walked+=distance;
  face=Math.abs(dx)>Math.abs(dy)?(dx<0?'left':'right'):(dy<0?'up':'down');
}
// The north/south paths run vertically. Hang their signs beside the road;
// on the horizontal paths leave the full lane and the sprite above it clear.
const roadSigns=Object.entries(gates).map(([id,gate])=>({id,gate,vertical:id==='north'||id==='south'}));
function drawGateSigns(ctx,position,left,top,width,height){
  for(const {id,gate,vertical} of roadSigns){
    if(Math.hypot(position.x-gate.x,position.y-gate.y)>80)continue;
    if(gate.x<left||gate.x>left+width||gate.y<top||gate.y>top+height)continue;
    const x=Math.max(left+1,Math.min(left+width-32,gate.x+(vertical?20:-15.5)));
    const y=Math.max(top+1,Math.min(top+height-9,gate.y-(vertical?9:35)));
    ctx.save();ctx.beginPath();
    if(ctx.roundRect)ctx.roundRect(x,y,31,8,1.7);else ctx.rect(x,y,31,8);
    ctx.fillStyle='#19241cf2';ctx.fill();
    ctx.strokeStyle='#c8a562';ctx.lineWidth=.35;ctx.stroke();
    ctx.font='bold 4.5px Georgia';ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.fillStyle='#ffedbe';ctx.fillText(gateDestination(id).name,x+15.5,y+4.4,28);
    ctx.restore();
  }
}
function frame(now){
  const dt=Math.min(.045,(now-previous)/1000);previous=now;
  let dx=stick.x,dy=stick.y;
  for(const key of keys){dx+=axes[key][0];dy+=axes[key][1];}
  if(goal){dx=goal.x-position.x;dy=goal.y-position.y;if(Math.hypot(dx,dy)<1.5){goal=null;dx=dy=0;}}
  if(!map.open&&!roadDialog)advance(dx,dy,dt);
  const w=canvas.clientWidth,h=canvas.clientHeight,dpr=Math.min(devicePixelRatio,2);
  if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);}
  scale=Math.max(2.4,Math.min(w,h)/125,w/1024,h/1024);
  left=Math.max(0,Math.min(1024-w/scale,position.x-w/(2*scale)));
  top=Math.max(0,Math.min(1024-h/scale,position.y-h/(2*scale)));
  ctx.setTransform(scale*dpr,0,0,scale*dpr,-left*scale*dpr,-top*scale*dpr);
  if(terrain.complete&&terrain.naturalWidth)ctx.drawImage(terrain,0,0,1024,1024);
  drawGateSigns(ctx,position,left,top,w/scale,h/scale);
  WillowmereAppearance.draw(ctx,{...position,row:face==='up'?2:face==='down'?0:1,face,frame:dx||dy?Math.floor(stride/3)%4:0,height:49.6/4,grounded:true,fallback});
  const closest=regions.reduce((a,b)=>Math.hypot(b.x-position.x,b.y-position.y)<Math.hypot(a.x-position.x,a.y-position.y)?b:a);
  if(area.textContent!==closest.name)area.textContent=closest.name;
  currentGate=Object.keys(gates).find(key=>Math.hypot(gates[key].x-position.x,gates[key].y-position.y)<13);
  enter.hidden=!currentGate;
  woods.hidden=currentGate!=='east'||roadDialog||map.open||!WillowmereProfiles.selectedExplicitly();
  if(currentGate){
    const title='Enter '+gateDestination(currentGate).name;
    if(enter.textContent!==title)enter.textContent=title;
  }
  const cueVisible=!currentGate&&closest.name==='East road junction';
  returnCue.hidden=!cueVisible;
  if(cueVisible){
    const name=gateDestination('east').name;
    const sign=(position.x>gates.east.x?'← ':'→ ')+name+' gate · Road to East Woods';
    if(returnCue.textContent!==sign)returnCue.textContent=sign;
  }
  if(dx||dy)roadside(closest);
  requestAnimationFrame(frame);
}
if(pendingCard)showRoadCard();
// A blocked gate navigation never gets here. Complete only the road the village handed over.
if(params.get('roadFor')===owner&&Object.hasOwn(gates,params.get('gate'))){
  const key='willowmere-paused-campaign-road';
  try{
    const paused=JSON.parse(sessionStorage.getItem(key));
    if(paused?.save===owner&&paused.id==='country-road-'+side)sessionStorage.removeItem(key);
  }catch{}
}
requestAnimationFrame(frame);

}
