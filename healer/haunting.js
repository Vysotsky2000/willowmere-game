(function(root){
 'use strict';
 // Two silhouettes travel along the open aisle and rug, beneath every actor
 // and foreground cutout. They are atmosphere, never scenery or hitboxes.
 const trails=[
  {from:[350,1000],to:[719,951],period:8100,start:830,run:3250,bend:42,width:73,height:31},
  {from:[651,868],to:[647,484],period:10200,start:3950,run:3900,bend:24,width:61,height:25}
 ];
 const clamp=x=>Math.min(1,Math.max(0,x));
 const ease=x=>x*x*(3-2*x);
 function sample(now,{enabled=true,reduced=false,subtle=false}={}){
  if(!enabled||reduced)return [];
  const t=Math.max(0,Number(now)||0);
  return trails.flatMap(({from,to,period,start,run,bend,width,height})=>{
   // The opening pass waits until shortly after the scene appears.
   if(t<start)return [];
   const step=((t-start)%period)/run;
   if(step>=1)return [];
   const fade=ease(clamp(step*5))*ease(clamp((1-step)*4));
   if(fade<=0)return [];
   const u=ease(step),phase=t*.004;
   return [{x:from[0]+(to[0]-from[0])*u,y:from[1]+(to[1]-from[1])*u+Math.sin(step*Math.PI)*bend,
    angle:Math.atan2(to[1]-from[1],to[0]-from[0]),opacity:fade*(subtle?.38:.65),
    rx:width*(.92+.08*Math.sin(phase)),ry:height*(.88+.12*Math.cos(phase))}];
  });
 }
 function draw(g,now,options){
  const shadows=sample(now,options);
  for(const {x,y,angle,opacity,rx,ry} of shadows){
   g.save();g.translate(x,y);g.rotate(angle);g.scale(rx,ry);g.globalAlpha=opacity;
   const body=g.createRadialGradient(.18,0,.02,0,0,1);
   body.addColorStop(0,'rgba(4,4,13,.92)');
   body.addColorStop(.34,'rgba(6,5,18,.72)');
   body.addColorStop(.76,'rgba(8,5,19,.35)');
   body.addColorStop(1,'rgba(8,5,19,0)');
   g.fillStyle=body;
   g.beginPath();
   g.moveTo(-1,-.1);
   g.bezierCurveTo(-.67,-.28,-.38,-.61,-.05,-.72);
   g.quadraticCurveTo(.13,-.95,.38,-.91);
   g.bezierCurveTo(.58,-.99,.64,-.75,.55,-.57);
   g.quadraticCurveTo(.86,-.52,.99,-.21);
   g.bezierCurveTo(.89,.1,.72,.23,.35,.28);
   g.quadraticCurveTo(.12,.52,-.27,.49);
   g.bezierCurveTo(-.61,.55,-.78,.28,-1,-.1);
   g.closePath();g.fill();g.restore();
  }
  return shadows.length;
 }
 const api=Object.freeze({sample,draw});
 if(typeof module==='object'&&module.exports)module.exports=api;else root.WillowmereHealerHaunting=api;
})(globalThis);
