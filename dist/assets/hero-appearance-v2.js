/* Willowmere outfit renderer. All animation poses share a feet-anchored 4 × 3 atlas.
   Clothing is painted artwork; small removable fittings are drawn over it. */
(()=>{'use strict';
 const outfits={cloth:'/assets/hero-walk-cloth-v2.webp',leather:'/assets/hero-walk-leather-v2.webp',mail:'/assets/hero-walk-mail-v2.webp'};
 const images={};for(const [id,url] of Object.entries(outfits)){const img=new Image();img.decoding='async';img.src=url;images[id]=img;}
 let cached={},cacheTime=-Infinity,cacheKey='';
 function state(){const key=window.WillowmereProfiles?.saveKey?.()||'willowmere-rpg-save';const now=performance.now();if(key===cacheKey&&now-cacheTime<320)return cached;
  cacheTime=now;cacheKey=key;try{cached=JSON.parse(localStorage.getItem(key)||'{}')||{};}catch(e){cached={};}return cached;
 }
 function invalidate(){cacheTime=-Infinity;}
 function outfit(s){const torso=s?.shopEquip?.torso||s?.armourVariant||'';
  if(torso==='rusted-mail')return 'mail';if(torso==='cracked-leather')return 'leather';if(torso==='old-padded')return 'cloth';
  const armour=Number(s?.armor)||0;return armour>=3?'old':armour>=2?'mail':armour>=1?'leather':'cloth';
 }
 function atlas(s,fallback){const i=images[outfit(s||state())];return i&&i.complete&&i.naturalWidth?i:fallback;}
 // Anchors measured on the painted poses in a 150-unit square, relative to
 // the top-left of each frame. The caller mirrors this space for left travel.
 const headX=[[80,78,80,79],[84,82,84,83],[75,76,75,76]];
 const beltX=[[67,67,68,68],[80,77,80,78],[93,92,93,92]];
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
  if(weapon!=='legacy-weapon-0'){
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
 function details(ctx,s,row,frame,h){const gear={...(s?.equipment||{}),...(s?.shopEquip||{})};
  paintedGear(ctx,s,gear,row,frame,h);
  ctx.save();ctx.scale(h/100,h/100);
  if(gear.greaves){const iron=gear.greaves==='rusty-greaves';ctx.lineWidth=2.5;ctx.strokeStyle=iron?'#817568':'#69462d';
   for(const x of [-9,9]){ctx.beginPath();ctx.moveTo(x-4,-27);ctx.lineTo(x-4,-17);ctx.quadraticCurveTo(x,-13,x+4,-17);ctx.lineTo(x+4,-27);ctx.stroke();ctx.strokeStyle=iron?'#b09975':'#a77b4c';ctx.lineWidth=.7;ctx.beginPath();ctx.moveTo(x-3,-22);ctx.lineTo(x+3,-22);ctx.stroke();ctx.strokeStyle=iron?'#817568':'#69462d';ctx.lineWidth=2.5;}}
  if(gear.boots){const iron=gear.boots==='hobnail-boots';ctx.fillStyle=iron?'#46403a99':'#6a4a2c85';for(const x of [-9,9]){ctx.beginPath();ctx.ellipse(x,-6,6,3.6,-.05,0,Math.PI*2);ctx.fill();if(iron){ctx.fillStyle='#b7a381';ctx.fillRect(x-4,-5,1.6,1.5);ctx.fillRect(x+2,-5,1.6,1.5);ctx.fillStyle='#46403a99';}}}
  if(gear.gauntlets){const metal=gear.gauntlets==='worn-gauntlets';ctx.fillStyle=metal?'#7c766daa':'#9b7a58a1';
   const hand=row===2?{x:-20,y:-53}:row===1?{x:16,y:-43}:{x:22,y:-47};
   ctx.beginPath();ctx.ellipse(hand.x,hand.y,4.2,7,-.19,0,Math.PI*2);ctx.fill();ctx.strokeStyle=metal?'#b6a38b':'#c3a073';ctx.lineWidth=.9;ctx.beginPath();ctx.moveTo(hand.x-2,hand.y+1);ctx.lineTo(hand.x+3,hand.y+1);ctx.stroke();
  }
  ctx.restore();
 }
 function draw(ctx,{x,y,face,row,frame,height,fallback,shadow=false}){
  const s=state(),a=atlas(s,fallback);
  if(!a||!a.naturalWidth)return false;
  const sw=a.naturalWidth/4,sh=a.naturalHeight/3,w=height*sw/sh;
  ctx.save();ctx.translate(Math.round(x),Math.round(y));if(face==='left')ctx.scale(-1,1);
  if(shadow){ctx.fillStyle='#0008';ctx.beginPath();ctx.ellipse(0,-2,w*.3,5,0,0,Math.PI*2);ctx.fill();}
  ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='medium';
  ctx.drawImage(a,frame*sw,row*sh,sw,sh,-w/2,-height,w,height);details(ctx,s,row,frame,height);ctx.restore();return true;
 }
 window.WillowmereAppearance={state,invalidate,atlas,outfit,draw};
})();
