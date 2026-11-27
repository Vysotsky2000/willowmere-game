/* Torch-first light in the alchemist's rooms. Only canvas pixels are shaded. */
(function(root){
 'use strict';
 const poses=[
  [[-.157,.11],[-.155,.105],[-.155,.105],[-.155,.105]],
  [[ .205,.125],[ .208,.125],[ .207,.122],[ .207,.124]],
  [[ .182,.125],[ .175,.118],[ .178,.12],[ .176,.12]]
 ];
 function anchor(hero,height,row,frame,face){
  const [dx,fromTop]=poses[row]?.[frame]||poses[0][1];
  return {x:hero.x+dx*height*(face==='left'?-1:1),y:hero.y-height*(1-fromTop-.04)};
 }
 const reduce=()=>!!root.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
 function draw(g,hero,{width,height,roomHeight,row,frame,face,now}){
  const fire=anchor(hero,height,row,frame,face);
  const beat=reduce()?0:Math.sin(now*.0091)*.020+Math.sin(now*.015)*.012;
  // The pool behind and below the torch illuminates the wall as well as feet.
  const r=height*(1.56+beat),cy=fire.y+height*.47;
  g.save();
  const night=g.createRadialGradient(fire.x,cy,0,fire.x,cy,r);
  night.addColorStop(0,'rgba(8,10,14,.12)');
  night.addColorStop(.32,'rgba(8,11,15,.20)');
  night.addColorStop(.60,'rgba(7,10,16,.40)');
  night.addColorStop(.84,'rgba(6,9,16,.66)');
  night.addColorStop(1,'rgba(5,8,15,.83)');
  g.fillStyle=night;g.fillRect(0,0,width,roomHeight);
  // Gentle warmth, focused on the real painted flame rather than a hero halo.
  g.globalCompositeOperation='screen';
  const glowRadius=height*.42,glow=g.createRadialGradient(fire.x,fire.y,0,fire.x,fire.y,glowRadius);
  glow.addColorStop(0,'rgba(255,184,81,'+(.22+beat)+')');
  glow.addColorStop(.22,'rgba(244,146,51,.08)');
  glow.addColorStop(1,'rgba(216,104,32,0)');
  g.fillStyle=glow;g.fillRect(fire.x-glowRadius,fire.y-glowRadius,2*glowRadius,2*glowRadius);
  g.restore();
 }
 const api=Object.freeze({anchor,draw});
 if(typeof module==='object'&&module.exports)module.exports=api;
 root.WillowmereWorkshopTorch=api;
})(typeof globalThis!=='undefined'?globalThis:this);
