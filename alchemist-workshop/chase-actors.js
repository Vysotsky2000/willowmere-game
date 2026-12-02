/* The alchemist walks on the same foot grid as the player. Only the last step
 * through an opening can leave the grid, where the jamb/stair hides his body. */
(function(root){
 'use strict';
 const cellWidth=256,cellHeight=320,sole=313;
 const poses={idle:0,scared:1,runA:2,runB:3};
 const roomFor={catch1:'glass',catch2:'workshop',attic:'attic',cellar:'cellar',refuge:'refuge',bell:'refuge',sketch:'refuge'};
 const mark=(x,y)=>({x,y});
 const fixed={attic:mark(517,657),cellar:mark(478,502),refuge:mark(515,886)};
 const entrances={glass:mark(122,1137),attic:mark(526,1241),cellar:mark(442,1298),refuge:mark(505,1330)};
 const thresholds={glass:mark(69,1125),attic:mark(526,1391),cellar:mark(235,432),refuge:mark(505,1416)};
 const cellarDoor=mark(252,491);
 const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
 const casts={windup:0,release:1,recoil:2};
 // The painted fingers, measured on the 320px cast cells about their planted stance.
 const castHands={windup:[119,23],release:[305,47],recoil:[172,39]},secondHands={windup:[258,122],release:[60,141]};
 let sprites,castSheet,keyArt,flask,sluice;
 function images(){
  if(!sprites){sprites=new Image();sprites.src='/alchemist-workshop/chase-alchemist.svg';}
  if(!keyArt){keyArt=new Image();keyArt.src='/forest-cottage/ilya-winding-key.svg';}
 }
 function paintAlchemist(g,{x,y,height,pose='idle',flip=false,alpha=1,lean=0}){
  images();if(!sprites.complete||!sprites.naturalWidth)return;
  const special=Object.hasOwn(casts,pose)&&castSheet?.complete&&castSheet.naturalWidth;
  const art=special?castSheet:sprites,w=special?320:cellWidth,index=special?casts[pose]:poses[pose]??1,scale=height/302;
  g.save();g.globalAlpha*=alpha;g.translate(x,y);g.scale(flip?-scale:scale,scale);
  // Weight shifts around the planted soles. Both the art and hand tracking use this shear.
  g.transform(1,0,lean,1,0,0);
  g.drawImage(art,index*w,0,w,cellHeight,-w/2,-sole,w,cellHeight);g.restore();
 }
 // Curved lead mullions and iron sills traced directly from the glass painting.
 const panes=[
  [361,299,398,271,440,280,467,315,470,510,363,522],
  [500,306,538,259,608,258,644,299,651,494,498,482],
  [680,318,710,283,754,299,789,334,790,540,680,510],
  [820,365,844,339,879,362,905,402,906,594,820,549]
 ];
 function panePath(g,p){
  g.beginPath();g.moveTo(p[0],p[1]);g.bezierCurveTo(...p.slice(2,8));g.lineTo(p[8],p[9]);g.lineTo(p[10],p[11]);g.closePath();
 }
 function makeReflections(){
  let stamp,cache='';
  return function(g,{hero,face,row,frame,height,atlas,time}){
   const art=root.WillowmereAppearance?.atlas(undefined,atlas)||atlas;
   if(!art?.naturalWidth)return;
   const id=art.src+':'+row+':'+frame;
   if(!stamp){stamp=document.createElement('canvas');stamp.width=160;stamp.height=180;}
   if(cache!==id){
    const brush=stamp.getContext('2d'),cw=art.naturalWidth/4,ch=art.naturalHeight/3;
    brush.clearRect(0,0,160,180);brush.drawImage(art,frame*cw,row*ch,cw,ch,0,0,160,180);
    // Stain the travelling silhouette with the silver purple of the panes.
    brush.globalCompositeOperation='source-atop';brush.fillStyle='rgba(72,49,105,.65)';brush.fillRect(0,0,160,180);
    brush.globalCompositeOperation='source-over';cache=id;
   }
   const motion=clamp((hero.x-410)/310,-1,1),depth=clamp((1140-hero.y)/460,-.36,1.08);
   const direction=face==='left'?-1:1;
   const fire=root.WillowmereWorkshopTorch.anchor({x:0,y:0},height,row,frame,face);
   panes.forEach((p,i)=>{
    const tall=(145+i%2*34)*(1+depth*.23),wide=tall*(i===0?.81:i===2?.62:.72);
    const x=(p[0]+p[8])/2+motion*(i%2?-26:23),y=p[9]+7-depth*10;
    const mirror=i%2?1:-1,flicker=.90+Math.sin(time*.008+i*.51)*.065;
    g.save();panePath(g,p);g.clip();g.translate(x,y);g.scale(mirror,1);
    g.save();g.scale(direction,1);g.globalAlpha=.91;g.drawImage(stamp,-wide/2,-tall,wide,tall);g.restore();
    const fx=fire.x/height*wide,fy=fire.y/height*tall;
    const glow=g.createRadialGradient(fx,fy,1,fx,fy,43);
    glow.addColorStop(0,'rgba(255,215,132,.83)');glow.addColorStop(.24,'rgba(229,161,96,.44)');glow.addColorStop(1,'rgba(201,126,150,0)');
    g.globalCompositeOperation='screen';g.fillStyle=glow;g.fillRect(fx-43,fy-43,86,86);
    g.beginPath();g.moveTo(fx,fy+5);g.quadraticCurveTo(fx-9,fy,fx+2,fy-14*flicker);g.quadraticCurveTo(fx+7,fy-1,fx,fy+5);g.fillStyle='#ffe2a5';g.fill();g.restore();
   });
  };
 }
 function speechBubble(){
  const wrap=document.createElement('div'),line=document.createElement('div');
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg'),tail=document.createElementNS(svg.namespaceURI,'path');
  wrap.setAttribute('role','status');wrap.hidden=true;
  wrap.style.cssText='position:fixed;inset:0;pointer-events:none;z-index:5;';
  svg.style.cssText='position:absolute;width:100%;height:100%;inset:0;overflow:hidden';
  tail.setAttribute('fill','#f3e7c9');tail.setAttribute('stroke','#382731');tail.setAttribute('stroke-width','2');svg.append(tail);
  line.style.cssText='position:absolute;background:#f3e7c9;border:2px solid #382731;border-radius:14px;padding:8px 12px;color:#271a20;font:700 16px/1.1 Georgia,serif;white-space:nowrap;box-shadow:0 3px 8px #19112155;';
  wrap.append(svg,line);document.body.append(wrap);
  return function(speaker,v){
   if(!speaker){wrap.hidden=true;return;}
   const {w,h,zoom,camera}=v,x=(speaker.x-camera.x)*zoom+w/2,y=(speaker.y-camera.y)*zoom+h/2;
   if(x<0||x>w||y<0||y>h){wrap.hidden=true;return;}
   if(!line.textContent)line.textContent='A monster! Get away!';wrap.hidden=false;
   const bw=line.offsetWidth,bh=line.offsetHeight,left=clamp(x-bw*.58,8,w-bw-8);
   const top=y<100?y+22:y-bh-19,above=top<y,baseY=above?top+bh-2:top+2;
   const anchor=clamp(x+5,left+15,left+bw-15);
   line.style.left=left+'px';line.style.top=top+'px';
   tail.setAttribute('d',`M${anchor-8},${baseY} L${x},${y} L${anchor+8},${baseY}`);
  };
 }
 function routeBetween(nav,start,dest){return nav.findPath(start,dest,true)||[];}
 // Paint one irregular wet splash, then stamp it along the path as the vial drips.
 let spillStamp;
 function droplets(g,route,visibleDistance){
  if(!spillStamp){
   spillStamp=document.createElement('canvas');spillStamp.width=42;spillStamp.height=26;
   const b=spillStamp.getContext('2d');const ink=b.createLinearGradient(0,4,0,23);
   ink.addColorStop(0,'rgba(79,180,200,.79)');ink.addColorStop(.4,'rgba(20,126,167,.81)');ink.addColorStop(1,'rgba(15,77,114,.76)');
   b.fillStyle=ink;b.beginPath();b.moveTo(2,17);b.bezierCurveTo(3,14,9,16,13,12);b.bezierCurveTo(20,4,28,8,27,11);b.bezierCurveTo(29,12,39,9,38,12);b.bezierCurveTo(36,16,25,15,21,18);b.bezierCurveTo(16,23,11,17,5,20);b.quadraticCurveTo(0,21,2,17);b.fill();
   b.fillRect(35,5,3,1.7);b.fillRect(4,23,2,1.5);b.strokeStyle='rgba(165,229,223,.68)';b.lineWidth=1.3;b.beginPath();b.moveTo(14,13);b.quadraticCurveTo(18,9,23,10);b.stroke();
  }
  let dist=0,next=6,index=0;
  for(let i=1;i<route.length;i++){
   const a=route[i-1],b=route[i],len=Math.hypot(b.x-a.x,b.y-a.y);if(!len)continue;
   while(next<=dist+len && next<=visibleDistance){
    const t=(next-dist)/len,jitter=Math.sin(++index*12.7)*7;
    const x=a.x+(b.x-a.x)*t+jitter,y=a.y+(b.y-a.y)*t;
    const size=.32+.32*(1+Math.sin(index*4.44))+(index%7===1?.40:0);
    g.save();g.translate(x,y);g.rotate(Math.sin(index*11)*.4);g.scale(size,size*.76);
    g.drawImage(spillStamp,-20,-13);g.restore();next+=13+15*(1+Math.sin(index*2.7));
   }
   dist+=len;
  }
 }
 function create({room,nav,points={},onAlarm,from,key}){
  images();
  if(!castSheet){castSheet=new Image();castSheet.src='/alchemist-workshop/chase-throw-poses.svg';}
  if(!flask){flask=new Image();flask.src='/alchemist-workshop/chase-flask.svg';}
  if(room==='cellar'&&!sluice){sluice=new Image();sluice.src='/alchemist-workshop/chase-sluice-door.svg';}
  const reflections=room==='glass'?makeReflections():null,bubble=room==='glass'?speechBubble():null;
  const targets={...fixed,catch1:mark(478,990),catch2:points.catch2||mark(365,750)};
  targets.bell=targets.sketch=targets.refuge;
  const doors={...entrances,workshop:points.exit};
  const mainDoor=id=>points[id]||({attic:mark(286,525),cellar:mark(804,628),glass:mark(875,865)})[id];
  const deep=id=>points.thresholds?.[id]||mainDoor(id);
  const height=room==='workshop'?192:219;
  const station=['attic','cellar'].includes(room)?new Image():null;
  if(station) station.src='/alchemist-workshop/chase-'+(room==='attic'?'rack':'wheel')+'.svg';
  let opening=null,openTime=0,combat=null,castFor=null,castSpot=null;
  const doorDelay=(name,hold=.46)=>({hold,pose:'idle',onStart:()=>{if(opening===name)openTime=1;}});
  function doorOpen(name,unlocked){return name===opening?clamp((openTime-1)/.4,0,1):Number(!!unlocked);}
  const npc={x:0,y:0,visible:false,alpha:1,flip:false,pose:'idle',lean:0};
  let beat=null,elapsed=0,announced=false,talking=false,travel=null,queue=[],distance=0,clock=0,clue=[],clueKey=null,spillStart=null;
  const dwellKey=room==='glass'?(key||root.WillowmereProfiles.saveKey())+':glass-active-seconds':null;
  let wasActive=false;
  function storeDwell(){
   if(!dwellKey||beat===null)return;
   try{
    if(beat==='glass')sessionStorage.setItem(dwellKey,String(Math.min(9.95,elapsed)));
    else sessionStorage.removeItem(dwellKey);
   }catch{}
  }
  if(dwellKey){
   root.addEventListener('pagehide',storeDwell);
   document.addEventListener('visibilitychange',()=>{if(document.hidden)storeDwell();});
  }
  const target=b=>roomFor[b]===room?(castFor===b&&castSpot?castSpot:targets[b]):null;
  function place(p){Object.assign(npc,p,{visible:true,pose:'idle',alpha:1,lean:0});}
  function hide(){npc.visible=false;talking=false;}
  function setClue(b){
   clue=[];clueKey=null;spillStart=null;let a,z;
   if(room==='workshop'){
    if(b==='catch2'){a=mainDoor('glass');z=targets.catch2;}
    if(b==='attic'){a=targets.catch2;z=mainDoor('attic');clueKey=z;}
    if(b==='cellar'){a=mainDoor('attic');z=mainDoor('cellar');clueKey=z;}
    if(b==='refuge'||b==='bell'){a=targets.catch2;z=mainDoor('cellar');clueKey=z;}
   }else if(room==='glass'&&b==='catch2'){a=targets.catch1;z=entrances.glass;}
   else if(room==='attic'&&b==='cellar'){a=targets.attic;z=entrances.attic;clueKey=z;}
   else if(room==='cellar'&&['refuge','bell','sketch'].includes(b)){a=targets.cellar;z=cellarDoor;clueKey=z;}
   if(a&&z)clue=[a,...routeBetween(nav,a,z)];
  }
  function settle(b){
   talking=false;npc.alpha=1;const point=target(b);if(point)place(point);else hide();
  }
  function run(p,speed=288){return {p,speed};}
  function cross(p){return {p,speed:162,cross:true};}
  function start(steps){queue=steps;travel=null;}
  function next(){
   const step=queue.shift();if(!step)return;
   if(step.hold){npc.pose=step.pose||'idle';travel={...step,left:step.hold};if(step.onStart)step.onStart();return;}
   if(step.done){step.done();next();return;}
   const path=step.route||(step.cross?[step.p]:routeBetween(nav,npc,step.p));
   travel={...step,path,full:Math.max(1,Math.hypot(step.p.x-npc.x,step.p.y-npc.y))};
  }
  function walk(dt){
   if(!travel)next();if(!travel)return;
   if(travel.hold){travel.left-=dt;if(travel.left<=0)travel=null;return;}
   const to=travel.path[0];if(!to){travel=null;return;}
   const dx=to.x-npc.x,dy=to.y-npc.y,len=Math.hypot(dx,dy),stride=Math.min(len,dt*travel.speed);
   if(len>.01){npc.x+=dx*stride/len;npc.y+=dy*stride/len;distance+=stride;if(Math.abs(dx)>1)npc.flip=dx<0;}
   if(travel.cross)npc.alpha=clamp(Math.hypot(travel.p.x-npc.x,travel.p.y-npc.y)/travel.full,0,1);
   npc.pose=Math.floor(distance/32)%2?'runA':'runB';
   if(stride>=len)travel.path.shift();
  }
  function escape(previous,b){
   // Start the escape from his last true fight position, even after a sidestep.
   const startPoint=npc.visible?mark(npc.x,npc.y):target(previous);
   combat=null;castFor=null;castSpot=null;npc.lean=0;
   beat=b;setClue(b);
   if(startPoint&&clue.length){clue=[startPoint,...routeBetween(nav,startPoint,clue[clue.length-1])];}
   if(!npc.visible&&startPoint)place(startPoint);
   let p,threshold,door;
   if(room==='glass'&&previous==='catch1'){p=entrances.glass;threshold=thresholds.glass;}
   if(room==='workshop'&&previous==='catch2'){door='attic';p=mainDoor(door);threshold=deep(door);}
   if(room==='attic'&&previous==='attic'){p=entrances.attic;threshold=thresholds.attic;}
   if(room==='cellar'&&previous==='cellar'){door='refuge';p=cellarDoor;threshold=thresholds.cellar;}
   if(room==='refuge'&&previous==='bell'&&b==='cellar'){p=entrances.refuge;threshold=thresholds.refuge;}
   if(p){spillStart=distance;opening=door||null;openTime=0;start([run(p),doorDelay(door),cross(threshold),{done:()=>{opening=null;settle(b);}}]);return;}
   settle(b);
  }
  function initialise(b){
   beat=b;setClue(b);settle(b);
   if(dwellKey){
    if(b==='glass'){
     try {const saved=Number(sessionStorage.getItem(dwellKey));if(Number.isFinite(saved))elapsed=clamp(saved,0,9.95);}catch{}
    }else storeDwell();
   }
   if(room==='workshop'&&from==='glass'&&b==='catch2'){
    spillStart=distance;place(mainDoor('glass'));start([run(targets.catch2),{done:()=>settle(b)}]);
   }else if(room==='workshop'&&from==='attic'&&b==='cellar'){
    opening='cellar';openTime=0;spillStart=distance;place(mainDoor('attic'));start([run(mainDoor('cellar')),doorDelay('cellar'),cross(deep('cellar')),{done:()=>{opening=null;settle(b);}}]);
   }else if(from&&b===room&&targets[b]&&doors[room]){
    place(room==='cellar'&&from==='refuge'?cellarDoor:doors[room]);start([run(targets[b],274),{done:()=>settle(b)}]);
   }
  }
  function alarm(){
   announced=true;place(entrances.glass);npc.flip=false;
   start([run(mark(478,990),253),{hold:.38,pose:'idle'},
    {hold:2.55,pose:'scared',onStart:()=>{
     // Persist the instant he speaks. A reload or a quick exit resumes the catch.
     if(onAlarm?.()!==false){beat='catch1';storeDwell();talking=true;}
     else {announced=false;elapsed=9;queue=[];hide();}
    }},
    {done:()=>{talking=false;settle(beat);}}]);
  }
  function prepareCast(hero){
   if(!npc.visible||travel||queue.length||roomFor[beat]!==room)return false;
   if(castFor===beat)return true;
   castFor=beat;
   const dx=npc.x-hero.x,dy=npc.y-hero.y;
   if(Math.abs(dx)>=168||Math.abs(dy)>=196)return true;
   // His fully outstretched hand spans nearly half his height. Find space for
   // the flight, keeping the boots on this room's actual reachable floor.
   const side=dx<0?-1:1,options=[];
   for(const gap of [214,172,130,94])for(const direction of [side,-side])for(const rise of [0,-65,65,-135,135]){
    const p=mark(hero.x+gap*direction,npc.y+rise);
    if(nav.walkable(p.x,p.y))options.push({p,cost:Math.hypot(p.x-npc.x,p.y-npc.y)+Math.max(0,200-gap)*2});
   }
   options.sort((a,b)=>a.cost-b.cost);
   for(const {p} of options){
    const path=routeBetween(nav,npc,p);if(!path.length)continue;
    start([{p,speed:302,route:path},{done:()=>{castSpot=mark(npc.x,npc.y);npc.pose='idle';npc.flip=hero.x<npc.x;}}]);return false;
   }
   return true;
  }
  function handPoint(pair,lean=0){
   const d=npc.flip?-1:1,y=(pair[1]-sole)*height/302;
   return {x:npc.x+d*((pair[0]-160)*height/302+y*lean),y:npc.y+y,direction:d};
  }
  function setCombatPose(f,hero){
   npc.flip=hero.x<npc.x;
   if(f.phase==='blocked'&&f.elapsed>=235){
    npc.pose='recoil';const t=clamp((f.elapsed-235)/370,0,1);
    npc.lean=.048*Math.sin(Math.PI*t);return;
   }
   if((f.phase==='incoming'&&f.elapsed<460)||(f.phase==='hit'&&f.elapsed>=405)){
    npc.pose='windup';const t=clamp(f.elapsed/460,0,1);
    npc.lean=.047*Math.sin(Math.PI*t);return;
   }
   npc.pose='release';
   const follow=f.phase==='incoming'?clamp((f.elapsed-460)/295,0,1):1;
   npc.lean=-.032*Math.sin(Math.PI*follow);
  }
  function tick({beat:b,dt,now,hero,active,fight=root.WillowmereChasePuzzles?.combat}){
   clock=now;if(beat===null)initialise(b);else if(b!==beat){queue=[];travel=null;opening=null;openTime=0;castSpot=null;castFor=null;beat=b;setClue(b);settle(b);storeDwell();}
   combat=fight?.beat===b&&roomFor[b]===room?fight:null;
   if(wasActive&&!active)storeDwell();wasActive=active;
   // Exploration pauses during an answer. The attack and reaction follow the
   // same clock as its real projectile, including the hit and blocked beats.
   if(combat&&npc.visible){setCombatPose(combat,hero);return;}
   npc.lean=0;
   if(!active)return;
   if(openTime>=1)openTime+=dt;
   if(room==='glass'&&b==='glass'&&!announced&&(elapsed+=dt)>=9.95)alarm();
   if(travel||queue.length)walk(dt);
   else if(npc.visible){npc.flip=hero.x<npc.x;npc.pose='idle';}
  }
  function paintStation(g){
   if(!station?.complete||!station.naturalWidth)return;
   if(room==='attic')g.drawImage(station,492,373,132,115);
   else {
    g.save();g.translate(511,337);g.beginPath();g.arc(0,0,29,0,Math.PI*2);g.fillStyle='#271f1a';g.fill();
    g.drawImage(station,-33,-34,66,68);g.restore();
   }
  }
  function behind(g,v){
   paintStation(g);
   if(room==='cellar'&&sluice.complete&&sluice.naturalWidth){
    const openness=doorOpen('refuge',['refuge','bell','sketch','done'].includes(beat));
    if(openness>0){
     g.drawImage(sluice,114,0,114,293,176,202,114,293);
     g.save();g.translate(176,202);g.transform(1-openness*.78,-openness*.18,0,1,0,0);
     g.drawImage(sluice,0,0,114,293,0,0,114,293);g.restore();
    }
   }
   if(reflections)reflections(g,v);if(clue.length)droplets(g,clue,spillStart===null?Infinity:distance-spillStart);
   if(clueKey&&(!opening||openTime>1.3)&&keyArt.complete&&keyArt.naturalWidth){
    g.save();g.translate(clueKey.x+4,clueKey.y+4);g.rotate(-.53+.04*Math.sin(clock*.002));g.drawImage(keyArt,-21,-14,42,29);g.restore();
   }
  }
  function actor(g){if(!npc.visible)return;
   root.WillowmereAppearance?.floorContact?.(g,npc.x,npc.y,31,.27,.39*npc.alpha);
   paintAlchemist(g,{...npc,height});
   if(combat?.phase==='incoming'&&combat.pattern==='twins'&&combat.elapsed<570&&flask.complete&&flask.naturalWidth){
    const spot=handPoint(secondHands[npc.pose]||secondHands.release,npc.lean);
    g.save();g.translate(spot.x,spot.y);g.rotate(-.16*spot.direction);g.drawImage(flask,-8,-4,16,24);g.restore();
   }
  }
  function front(g,v){if(bubble){const x=npc.x+(npc.flip?-1:1)*height*.005,y=npc.y-height*.845;
   bubble(talking&&npc.visible?{x,y}:null,v);}}
  return {tick,behind,actor,front,escape,target,doorOpen,prepareCast,
   get hand(){return handPoint(castHands[npc.pose]||castHands.windup,npc.lean);},
   get releaseHand(){return handPoint(castHands.release);},
   get offHand(){return handPoint(secondHands.release);},
   get position(){return npc.visible?npc:null;},get busy(){return !!travel||queue.length>0;},get feetY(){return npc.visible?npc.y:Infinity;}};
 }
 const api={create,paintAlchemist,exit:room=>room==='cellar'?cellarDoor:entrances[room]};root.WillowmereChaseActors=api;
 if(typeof module==='object'&&module.exports)module.exports=api;
})(typeof window==='undefined'?globalThis:window);
