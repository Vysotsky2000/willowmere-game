/* Willowmere outfit renderer. All animation poses share a feet-anchored 4 × 3 atlas.
   Keep the painted limb poses intact. Only pose-anchored fittings are drawn over them. */
(()=>{'use strict';
 const outfits={cloth:'/assets/hero-walk-cloth-v2.webp',leather:'/assets/hero-walk-leather-v2.webp',mail:'/assets/hero-walk-mail-v2.webp'};
 const images={};
 function loadOutfit(id){
  if(!Object.prototype.hasOwnProperty.call(outfits,id))return;
  if(!images[id]){const img=new Image();img.decoding='async';img.src=outfits[id];images[id]=img;}
  return images[id];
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
 loadOutfit(outfit(state()));
 function atlas(s,fallback){const i=loadOutfit(outfit(s||state()));return i&&i.complete&&i.naturalWidth?i:fallback;}
 // Anchors measured on the painted poses in a 150-unit square, relative to
 // the top-left of each frame. The caller mirrors this space for left travel.
 const headX=[[80,79,80,79],[84,83,84,83],[75,76,76,77]];
 const beltX=[[67,67,68,68],[80,77,80,78],[93,92,93,92]];
 // The bow travels in the free hand opposite the lit torch, with its grip
 // anchored to each painted walking pose in the same 150-unit frame space.
 const bowHandX=[[104,104,103,103],[86,84,86,85],[53,51,54,52]];
 let fieldBow;
 const fittings=new Image();
 fittings.decoding='async';
 fittings.src='/assets/hero-fittings-v1.svg';
 // Each 128px atlas cell has a centered, aspect-preserving cutout.
 function fitting(ctx,column,row,x,y,w,h){
  ctx.drawImage(fittings,column*128,row*128,128,128,x-w/2,y,w,h);
 }
 function paintedGear(ctx,s,gear,row,frame,height){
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
   (s.testKit?'tester-sword':gear.weapon||s.weaponVariant||'legacy-weapon-'+(s.weapon||0));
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
   const enchanted=weapon==='tester-sword'||weapon==='legacy-weapon-5';
   const length=needle?40:enchanted?66:weapon==='legacy-weapon-4'?62:54;
   ctx.translate(beltX[row][frame],row===2?58:56);
   ctx.rotate(row===2?-.16:row===1?.29:.20);
   const column=stone?0:copper?1:2;
   fitting(ctx,column,enchanted?3:2,0,-2,needle?length*.7:length,length);
  }
  ctx.restore();
 }
 const poseCycle=[1,0,1,2];
 // Normalized to the actual lowest boot pixel in each painted cell. The floor
 // stays at the existing collision point regardless of pose, armor or scale.
 const insole=[[.030,.044,.029],[.056,.054,.047],[.017,.031,.021]];
 const soleCenter=[[.045,-.015,.045],[.105,.047,-.10],[.018,-.014,.048]];
 function stride(distance,height,moving){
  if(!moving)return 1;
  return poseCycle[Math.floor(Math.max(0,distance)/(height*.40))%poseCycle.length];
 }
 function floorContact(ctx,x,y,radius,aspect=.29,alpha=.48){
  ctx.save();ctx.translate(x,y);ctx.scale(1,aspect);
  const ink=ctx.createRadialGradient(0,0,0,0,0,radius);
  ink.addColorStop(0,'rgba(9,6,4,'+alpha+')');ink.addColorStop(.5,'rgba(11,8,6,'+alpha*.48+')');ink.addColorStop(1,'rgba(9,6,4,0)');
  ctx.fillStyle=ink;ctx.fillRect(-radius,-radius,radius*2,radius*2);ctx.restore();
 }
 function draw(ctx,{x,y,face,row,frame,height,fallback,shadow=false,grounded=false}){
  const s=state(),a=atlas(s,fallback);
  if(!a||!a.naturalWidth)return false;
  const sw=a.naturalWidth/4,sh=a.naturalHeight/3,w=height*sw/sh;
  ctx.save();ctx.translate(grounded?x:Math.round(x),grounded?y:Math.round(y));if(face==='left')ctx.scale(-1,1);
  if(grounded){
   floorContact(ctx,(soleCenter[row]?.[frame]||0)*w,0,w*.21,.26);
   ctx.translate(0,(insole[row]?.[frame]||0)*height);
  }
  if(shadow){ctx.fillStyle='#0008';ctx.beginPath();ctx.ellipse(0,-2,w*.3,5,0,0,Math.PI*2);ctx.fill();}
  ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='medium';
  ctx.drawImage(a,frame*sw,row*sh,sw,sh,-w/2,-height,w,height);
  const gear={...(s?.equipment||{}),...(s?.shopEquip||{})};
  paintedGear(ctx,s,gear,row,frame,height);ctx.restore();return true;
 }
 window.WillowmereAppearance={state,invalidate,atlas,outfit,draw,stride,floorContact};
})();
