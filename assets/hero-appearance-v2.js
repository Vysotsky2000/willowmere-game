/* Willowmere outfit renderer. All animation poses share a feet-anchored 4 × 3 atlas.
   Keep the painted limb poses intact. Only pose-anchored fittings are drawn over them. */
(()=>{'use strict';
 const outfits={cloth:'/assets/hero-walk-cloth-v2.webp',leather:'/assets/hero-walk-leather-v2.webp',mail:'/assets/hero-walk-mail-v2.webp'};
 const images={}, atlasKind=new WeakMap(), walkHistory=new WeakMap();
 function loadOutfit(id){
  if(!Object.prototype.hasOwnProperty.call(outfits,id))return;
  let entry=images[id];
  // Recover once from a failed request, only when this outfit is wanted.
  // Leave the fallback playable and never retry repeatedly every frame.
  if(!entry||(!entry.retried&&performance.now()>=entry.retryAt)){
   const img=new Image(), retried=Boolean(entry);
   entry={img,retried,retryAt:Infinity};
   const attempt=entry;
   images[id]=entry;atlasKind.set(img,id);img.decoding='async';
   if(!retried)img.onerror=()=>{attempt.retryAt=performance.now()+1200;};
   img.src=outfits[id]+(retried?'?retry=1':'');
  }
  return entry.img;
 }
 let cached={},cacheTime=-Infinity,cacheKey='';
 function state(){const key=window.WillowmereProfiles?.saveKey?.()||'willowmere-rpg-save';const now=performance.now();if(key===cacheKey&&now-cacheTime<320)return cached;
  cacheTime=now;cacheKey=key;try{cached=JSON.parse(localStorage.getItem(key)||'{}')||{};}catch(e){cached={};}return cached;
 }
 function invalidate(){cacheTime=-Infinity;}
 function outfit(s){const torso=s?.shopEquip?.torso||s?.armourVariant||'';
  if(torso==='rusted-mail')return 'mail';if(torso==='cracked-leather')return 'leather';if(torso==='old-padded')return 'cloth';
  const armour=Number(s?.armor)||0;return armour>=3?'old':armour>=2?'mail':armour>=1?'leather':'cloth';
 }
 // Begin the saved outfit while the scenery loads, not the two unworn versions.
 // The regular combat scene has its own atlas. Rat bow animations still
 // benefit from waking the existing walking atlas before the first shot.
 const enteredFoe=typeof location!=='undefined'&&new URLSearchParams(location.search).get('villageEncounter');
 const gear=window.WillowmereInventory;
 const usesRatBow=enteredFoe==='rat'&&(!gear||gear.itemById(gear.wornId(state(),'weapon'))?.attackMode==='ranged');
 const deferWalkArt=typeof document!=='undefined'&&document.currentScript?.hasAttribute('data-defer-walking-art')&&
  document.documentElement.classList.contains('encounter-route')&&!usesRatBow;
 if(!deferWalkArt)loadOutfit(outfit(state()));
 function atlas(s,fallback){const i=loadOutfit(outfit(s||state()));return i&&i.complete&&i.naturalWidth?i:typeof fallback==='function'?fallback():fallback;}
 // Anchors measured on the painted poses in a 150-unit square, relative to
 // the top-left of each frame. The caller mirrors this space for left travel.
 const headX=[[80,79,80,79],[84,83,84,83],[75,76,76,77]];
 const beltX=[[67,67,68,68],[80,77,80,78],[93,92,93,92]];
 // The bow travels in the free hand opposite the lit torch, with its grip
 // anchored to each painted walking pose in the same 150-unit frame space.
 const bowHandX=[[104,104,103,103],[86,84,86,85],[53,51,54,52]];
 let fieldBow;
 let fittings;
 function loadFittings(){
  if(!fittings){fittings=new Image();fittings.decoding='async';fittings.src='/assets/hero-fittings-v1.svg';}
  return fittings;
 }
 if(!deferWalkArt)loadFittings();
 // Each 128px atlas cell has a centered, aspect-preserving cutout.
 function fitting(ctx,column,row,x,y,w,h){
  ctx.drawImage(fittings,column*128,row*128,128,128,x-w/2,y,w,h);
 }
 function paintedGear(ctx,s,gear,row,frame,height){
  loadFittings();
  if(!fittings.complete||!fittings.naturalWidth)return;
  ctx.save();
  ctx.scale(height/150,height/150);
  ctx.translate(-75,-150);
  const helm=gear.helm;
  if(helm==='dented-helm'||helm==='leather-cap'){
   const width=row===1?24:25;
   fitting(ctx,row,helm==='dented-helm'?0:1,headX[row][frame],(row===2?-3:-5)-(helm==='leather-cap'&&row===0?3:0),width,width);
  }
  const weapon=window.WillowmereInventory?.wornId(s,'weapon')||
   (gear.weapon||s.weaponVariant||'legacy-weapon-'+(s.weapon||0));
  // The wooden starter is already painted on the walking atlas.
  if(weapon==='shortbow'){
   if(!fieldBow){
    fieldBow=new Image();fieldBow.decoding='async';fieldBow.src='/assets/field-shortbow-v1.svg';
   }
   if(fieldBow.complete&&fieldBow.naturalWidth){
    ctx.translate(bowHandX[row][frame],row===0?80:87);
    if(row===0)ctx.scale(-1,1);
    ctx.rotate(row===1?.40:.13);
    ctx.drawImage(fieldBow,-23,-41,26,82);
   }
  }else if(weapon!=='legacy-weapon-0'){
   const stone=weapon==='stone-sword'||weapon==='legacy-weapon-1';
   const copper=weapon==='copper-sword';
   const needle=weapon==='duke-needle';
   const enchanted=weapon==='legacy-weapon-5';
   const length=needle?40:enchanted?66:weapon==='legacy-weapon-4'?62:54;
   ctx.translate(beltX[row][frame],row===2?58:56);
   ctx.rotate(row===2?-.16:row===1?.29:.20);
   const column=stone?0:copper?1:2;
   fitting(ctx,column,enchanted?3:2,0,-2,needle?length*.7:length,length);
  }
  ctx.restore();
 }
 const poseCycle=[1,0,1,2];
 // Each pair gives the transparent bottom margin and planted sole centre,
 // measured at the first solid boot row of that outfit's painted frame.
 const soles={
  old:[[[.033,.051],[.047,-.025],[.033,.051]],[[.058,.028],[.055,.041],[.055,-.153]],[[.022,.014],[.030,-.023],[.025,.052]]],
  cloth:[[[.028,.050],[.047,.020],[.028,.052]],[[.061,-.031],[.052,.040],[.052,-.104]],[[.017,.011],[.028,-.023],[.022,.054]]],
  leather:[[[.025,.048],[.044,.022],[.025,.054]],[[.055,-.028],[.050,.041],[.044,-.151]],[[.003,.012],[.028,-.022],[.019,.055]]],
  mail:[[[.022,.048],[.036,.025],[.022,.052]],[[.055,-.019],[.047,.035],[.044,-.133]],[[.008,.012],[.028,.003],[.014,.057]]]
 };
 // The lane uses the bottom opaque outsole row, followed by each planted
 // sole's horizontal span in a 362 px frame. A raised shoe casts no mark.
 const laneSoles={
  old:[[[13,189,210],[18,160,185],[12,189,209]],[[21,248,260],[20,168,226],[20,111,142]],[[9,174,199],[12,159,185],[9,190,212]]],
  cloth:[[[11,190,208],[17,159,183,196,216],[11,191,209]],[[22,132,163,248,259],[19,169,222],[19,112,139]],[[7,173,198],[11,159,186],[9,190,211]]],
  leather:[[[10,189,208],[16,160,184,195,217],[10,192,210]],[[21,131,166,250,259],[18,171,221],[17,114,140]],[[1,174,196],[10,159,186],[8,192,211]]],
  mail:[[[8,189,208],[14,159,184,194,220],[8,191,209]],[[20,132,162,248,261],[17,166,219],[16,111,140]],[[4,173,197],[10,160,187],[6,191,212]]]
 };
 function paintLaneContact(ctx,kind,row,frame,w,height){
  const [padding,...spans]=laneSoles[kind][row][frame];
  for(let i=0;i<spans.length;i+=2){
   const left=spans[i],right=spans[i+1];
   const center=((left+right)/724-.5)*w;
   const radius=(right-left)*.65*w/362;
   floorContact(ctx,center,0,radius,.23,.30);
  }
  ctx.translate(0,padding*height/362);
 }
 function stride(distance,height,moving){
  if(!moving)return 1;
  return poseCycle[Math.floor(Math.max(0,distance)/(height*.40))%poseCycle.length];
 }
 // Indoor rooms are painted at a much larger scale than the village. Follow
 // actual movement instead of animating against a wall or sliding between frames.
 function walkFrame(actor,height){
  const prior=walkHistory.get(actor);
  if(!prior){walkHistory.set(actor,{x:actor.x,y:actor.y,distance:0});return 1;}
  const moved=Math.hypot(actor.x-prior.x,actor.y-prior.y),step=Math.max(18,height*.14);
  prior.x=actor.x;prior.y=actor.y;
  if(moved>height*.55){prior.distance=0;return 1;}
  if(moved<.05)return 1;
  prior.distance=(prior.distance+moved)%(step*poseCycle.length);
  return poseCycle[Math.floor(prior.distance/step)];
 }
 function floorContact(ctx,x,y,radius,aspect=.29,alpha=.48){
  ctx.save();ctx.translate(x,y);ctx.scale(1,aspect);
  const ink=ctx.createRadialGradient(0,0,0,0,0,radius);
  ink.addColorStop(0,'rgba(9,6,4,'+alpha+')');ink.addColorStop(.5,'rgba(11,8,6,'+alpha*.48+')');ink.addColorStop(1,'rgba(9,6,4,0)');
  ctx.fillStyle=ink;ctx.fillRect(-radius,-radius,radius*2,radius*2);ctx.restore();
 }
 function draw(ctx,{x,y,face,row,frame,height,fallback,shadow=false,grounded=false,laneFooting=false}){
  const s=state(),a=atlas(s,fallback);
  // The village uses a pre-graded canvas for its old painted atlas.
  const width=a?.naturalWidth||(a?.tagName==='CANVAS'?a.width:0);
  const tall=a?.naturalHeight||(a?.tagName==='CANVAS'?a.height:0);
  if(!width||!tall)return false;
  const sw=width/4,sh=tall/3,w=height*sw/sh;
  ctx.save();ctx.translate(grounded?x:Math.round(x),grounded?y:Math.round(y));if(face==='left')ctx.scale(-1,1);
  if(grounded && laneFooting){
   paintLaneContact(ctx,atlasKind.get(a)||'old',row,frame,w,height);
  }else if(grounded){
   const [bottom,sole]=soles[atlasKind.get(a)||'old'][row]?.[frame]||[0,0];
   // Torchlight comes from above the hero's feet. Keep only a narrow soft
   // contact directly underneath the planted boot, not a floating oval.
   floorContact(ctx,sole*w,0,w*.14,.19,.24);
   ctx.translate(0,bottom*height);
  }else if(shadow){
   floorContact(ctx,0,0,w*.13,.18,.17);
  }
  ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='medium';
  ctx.drawImage(a,frame*sw,row*sh,sw,sh,-w/2,-height,w,height);
  const gear={...(s?.equipment||{}),...(s?.shopEquip||{})};
  paintedGear(ctx,s,gear,row,frame,height);ctx.restore();return true;
 }
 window.WillowmereAppearance={state,invalidate,atlas,outfit,draw,stride,walkFrame,floorContact};
})();
