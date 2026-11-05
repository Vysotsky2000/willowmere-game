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
 function details(ctx,s,row,w,h){const gear={...(s?.equipment||{}),...(s?.shopEquip||{})};
  const px=h/100;
  // Everything is expressed relative to the planted soles (0,0). Mirroring
  // happens outside this function; all items stay attached to the moving body.
  ctx.save();ctx.scale(px,px);
  const cap=gear.helm;
  if(cap){const iron=cap==='dented-helm',back=row===2,side=row===1;
   ctx.save();ctx.translate(side?2:0,-91);
   const grad=ctx.createLinearGradient(-9,-6,9,5);
   grad.addColorStop(0,iron?'#a59883':'#6c5138');grad.addColorStop(.42,iron?'#494844':'#392a22');grad.addColorStop(1,iron?'#201c1d':'#1a1514');
   ctx.fillStyle=grad;ctx.strokeStyle=iron?'#a79679':'#8a6648';ctx.lineWidth=1.1;
   ctx.beginPath();ctx.moveTo(-8,0);ctx.quadraticCurveTo(-9,-8,-1,-9);ctx.quadraticCurveTo(8,-8,9,0);ctx.lineTo(7,4);ctx.quadraticCurveTo(0,1,-8,4);ctx.closePath();ctx.fill();ctx.stroke();
   if(iron){ctx.strokeStyle='#bca688';ctx.lineWidth=.65;ctx.beginPath();ctx.moveTo(-6,-2);ctx.lineTo(6,-2);ctx.moveTo(0,-8);ctx.lineTo(-1,2);ctx.stroke();ctx.fillStyle='#392e2b';ctx.fillRect(2,-3,3,2);}
   else{ctx.strokeStyle='#b08755';ctx.lineWidth=.7;ctx.beginPath();ctx.moveTo(-6,1);ctx.lineTo(7,1);ctx.stroke();}
   if(back){ctx.fillStyle='#261c17a8';ctx.fillRect(-5,2,10,3);}ctx.restore();
  }
  if(gear.greaves){const iron=gear.greaves==='rusty-greaves';ctx.lineWidth=2.5;ctx.strokeStyle=iron?'#817568':'#69462d';
   for(const x of [-9,9]){ctx.beginPath();ctx.moveTo(x-4,-27);ctx.lineTo(x-4,-17);ctx.quadraticCurveTo(x,-13,x+4,-17);ctx.lineTo(x+4,-27);ctx.stroke();ctx.strokeStyle=iron?'#b09975':'#a77b4c';ctx.lineWidth=.7;ctx.beginPath();ctx.moveTo(x-3,-22);ctx.lineTo(x+3,-22);ctx.stroke();ctx.strokeStyle=iron?'#817568':'#69462d';ctx.lineWidth=2.5;}}
  if(gear.boots){const iron=gear.boots==='hobnail-boots';ctx.fillStyle=iron?'#46403a99':'#6a4a2c85';for(const x of [-9,9]){ctx.beginPath();ctx.ellipse(x,-6,6,3.6,-.05,0,Math.PI*2);ctx.fill();if(iron){ctx.fillStyle='#b7a381';ctx.fillRect(x-4,-5,1.6,1.5);ctx.fillRect(x+2,-5,1.6,1.5);ctx.fillStyle='#46403a99';}}}
  if(gear.gauntlets){const metal=gear.gauntlets==='worn-gauntlets';ctx.fillStyle=metal?'#7c766daa':'#9b7a58a1';
   const hand=row===2?{x:-20,y:-53}:row===1?{x:16,y:-43}:{x:22,y:-47};
   ctx.beginPath();ctx.ellipse(hand.x,hand.y,4.2,7,-.19,0,Math.PI*2);ctx.fill();ctx.strokeStyle=metal?'#b6a38b':'#c3a073';ctx.lineWidth=.9;ctx.beginPath();ctx.moveTo(hand.x-2,hand.y+1);ctx.lineTo(hand.x+3,hand.y+1);ctx.stroke();
  }
  const weapon=gear.weapon||s?.weaponVariant;
  if(weapon==='stone-sword'||weapon==='copper-sword'||weapon==='worn-iron'){
   const metal=weapon==='copper-sword'?'#a76b42':weapon==='stone-sword'?'#a9a69b':'#a1a3a0';
   const x=row===1?-10:row===2?24:-18,y=-51;
   ctx.strokeStyle='#251d18';ctx.lineWidth=3.5;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+2,y+13);ctx.stroke();
   ctx.strokeStyle=metal;ctx.lineWidth=1.8;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+2,y+13);ctx.stroke();
   ctx.strokeStyle='#a88f66';ctx.lineWidth=2.6;ctx.beginPath();ctx.moveTo(x-5,y+5);ctx.lineTo(x+5,y+5);ctx.stroke();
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
  ctx.drawImage(a,frame*sw,row*sh,sw,sh,-w/2,-height,w,height);details(ctx,s,row,w,height);ctx.restore();return true;
 }
 window.WillowmereAppearance={state,invalidate,atlas,outfit,draw};
})();
