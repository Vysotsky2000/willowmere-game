/* Clip the moving shade against the room's real alpha silhouettes. */
(function(root){
'use strict';
function create(foreground){
 const image=new Image();
 image.src='./shelf-shade-v1.svg';
 const canvas=document.createElement('canvas'),mask=canvas.getContext('2d');
 const height=128;
 let current=null;

 function start(hero,done){
  if(!image.naturalWidth)return false;
  canvas.width=Math.round(height*image.naturalWidth/image.naturalHeight);
  canvas.height=height;
  const still=root.matchMedia('(prefers-reduced-motion: reduce)').matches;
  current={start:performance.now(),still,glimpseX:hero.x<510?574:446,done};
  return true;
 }
 function frame(now){
  if(!current)return null;
  const progress=(now-current.start)/(current.still?1100:1750);
  if(progress>=1){
   const done=current.done;current=null;done();return null;
  }
  if(current.still)return {x:current.glimpseX,y:522};
  const t=Math.max(0,progress);
  return {x:355+312*t,y:522-3*Math.abs(Math.sin(t*Math.PI*8))};
 }
 function paint(ctx,layers,feet){
  const width=canvas.width,left=feet.x-width/2,top=feet.y-height;
  mask.clearRect(0,0,width,height);
  mask.drawImage(image,0,0,width,height);
  mask.save();
  mask.globalCompositeOperation='destination-out';
  mask.translate(-left,-top);
  foreground.draw(mask,layers,feet,height,width);
  mask.restore();
  ctx.save();ctx.globalAlpha=.88;ctx.drawImage(canvas,left,top);ctx.restore();
 }
 return {start,frame,paint,get active(){return current!==null;}};
}
root.WillowmereShelfGlimpse={create};
})(window);
