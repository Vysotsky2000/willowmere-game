/* Conservative floor protection and editable art-edge suggestions for Alden's
 * original painting. These verified zones contain exposed wooden floor, rugs
 * or walkable ground—not the raised masonry, furniture, or wall-mounted props.
 * Outside the zones we do NOT guess that a pixel is floor. */
(function(root){
 'use strict';
 const FLOOR_ZONES=[
  {id:'central-passage',points:[[456,570],[694,572],[694,862],[453,863]]},
  {id:'southern-center-passage',points:[[457,869],[724,867],[724,1137],[456,1138]]},
  // Split the western walkway around the potted herbs near x≈100,y≈1050.
  // The pot and stems are foreground objects, not exposed floor pixels.
  {id:'west-open-planks-north',points:[[82,945],[247,945],[248,984],[82,985]]},
  {id:'west-open-planks-south',points:[[178,988],[250,989],[250,1106],[177,1107]]},
  {id:'east-open-planks',points:[[902,748],[1032,749],[1030,881],[904,882]]},
  {id:'upper-center-passage',points:[[467,319],[532,318],[532,504],[467,504]]},
  {id:'northeast-upper-planks',points:[[610,235],[693,236],[693,359],[611,358]]},
  {id:'south-east-open-planks',points:[[698,1082],[919,1082],[917,1151],[696,1152]]}
 ];
 function inside(x,y,points){
  let yes=false;for(let i=0,j=points.length-1;i<points.length;j=i++){
   const a=points[i],b=points[j];
   if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])yes=!yes;
  }return yes;
 }
 function makeGuard(width,height,zones=FLOOR_ZONES){
  const pixels=new Uint8Array(width*height);
  for(const zone of zones){const p=zone.points;
   const minX=Math.max(0,Math.floor(Math.min(...p.map(v=>v[0])))),maxX=Math.min(width-1,Math.ceil(Math.max(...p.map(v=>v[0]))));
   const minY=Math.max(0,Math.floor(Math.min(...p.map(v=>v[1])))),maxY=Math.min(height-1,Math.ceil(Math.max(...p.map(v=>v[1]))));
   for(let y=minY;y<=maxY;y++)for(let x=minX;x<=maxX;x++)if(inside(x+.5,y+.5,p))pixels[y*width+x]=1;
  }
  return pixels;
 }
 function protectAlpha(data,rect,guard,fullWidth){
  const a=data.data||data;
  let cleared=0;for(let y=0;y<rect.height;y++)for(let x=0;x<rect.width;x++){
   const wx=rect.x+x,wy=rect.y+y,i=(y*rect.width+x)*4;
   if(guard[wy*fullWidth+wx]&&a[i+3]){a[i]=a[i+1]=a[i+2]=a[i+3]=0;cleared++;}
  }return cleared;
 }
 function paintOutline(ctx,loops,rect,negativePaths,guard,fullWidth){
  ctx.clearRect(0,0,rect.width,rect.height);ctx.fillStyle='#fff';
  for(const loop of loops){ctx.beginPath();ctx.moveTo(loop[0][0]-rect.x,loop[0][1]-rect.y);
   for(let i=1;i<loop.length;i++)ctx.lineTo(loop[i][0]-rect.x,loop[i][1]-rect.y);ctx.closePath();ctx.fill();}
  // Explicitly approved fixtures have separate silhouettes. Cutting their
  // shapes out of stone preserves the holes even if outline points are moved.
  for(const shape of negativePaths||[]){ctx.save();ctx.translate(-rect.x,-rect.y);
   ctx.clip(new Path2D(shape));ctx.clearRect(rect.x,rect.y,rect.width,rect.height);ctx.restore();}
  const rgba=ctx.getImageData(0,0,rect.width,rect.height);
  const excluded=protectAlpha(rgba,rect,guard,fullWidth);
  if(excluded)ctx.putImageData(rgba,0,0);
  return excluded;
 }
 function fromPaths(paths){
  if(!paths||!paths.length)return null;
  const loops=[];
  for(const path of paths){
   if(/[CQSTAHV]/i.test(path))return null;
   const pts=[...path.matchAll(/[ML]\s*(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)/gi)].map(m=>[Number(m[1]),Number(m[2])]);
   if(pts.length<3)return null;loops.push(pts);
  }return loops;
 }
 function light(data,w,h,x,y){
  x=Math.max(0,Math.min(w-1,x));y=Math.max(0,Math.min(h-1,y));const i=(y*w+x)*4,a=data.data||data;
  return (a[i]*.2126+a[i+1]*.7152+a[i+2]*.0722);
 }
 function snapEdge(image,w,h,x,y,guard,radius=5){
  const startX=Math.round(x),startY=Math.round(y);
  if(radius===0&&guard?.[startY*w+startX])return null;
  const initialIsFloor=!!guard?.[startY*w+startX];
  let best=null,bestScore=25,nearest=null,nearestDistance=Infinity;
  for(let dy=-radius;dy<=radius;dy++)for(let dx=-radius;dx<=radius;dx++){
   const xx=Math.round(x+dx),yy=Math.round(y+dy);if(xx<2||yy<2||xx>=w-2||yy>=h-2||guard?.[yy*w+xx])continue;
   const distance=Math.hypot(dx,dy);
   if(distance<nearestDistance){nearestDistance=distance;nearest={x:xx,y:yy};}
   const gx=Math.abs(light(image,w,h,xx+2,yy)-light(image,w,h,xx-2,yy));
   const gy=Math.abs(light(image,w,h,xx,yy+2)-light(image,w,h,xx,yy-2));
   const score=Math.hypot(gx,gy)-distance*13;
   if(score>bestScore){bestScore=score;best={x:xx,y:yy};}
  }return best||(initialIsFloor?nearest:{x:startX,y:startY});
 }
 // A suggested floor segment is never automatically accepted: painted wood
 // can resemble masonry. The user taps a floor seed, inspects cyan preview,
 // and explicitly confirms. Search is radius- and color-bounded.
 function suggestFloor(image,w,h,startX,startY,radius=100,tolerance=36){
  const sx=Math.round(startX),sy=Math.round(startY);
  if(sx<0||sy<0||sx>=w||sy>=h)return [];
  const data=image.data||image,base=(sy*w+sx)*4,seed=[data[base],data[base+1],data[base+2]];
  const found=new Uint8Array(w*h),queue=[sy*w+sx],out=[];found[queue[0]]=1;
  for(let head=0;head<queue.length&&out.length<18000;head++){
   const idx=queue[head],x=idx%w,y=Math.floor(idx/w),p=idx*4;
   const d=Math.hypot((data[p]-seed[0])*.85,(data[p+1]-seed[1]),(data[p+2]-seed[2])*.8);
   if(d>tolerance||Math.hypot(x-sx,y-sy)>radius)continue;
   out.push(idx);
   for(const n of [idx-1,idx+1,idx-w,idx+w]){
    if(n<0||n>=found.length||found[n])continue;
    if(Math.abs(n%w-x)+Math.abs(Math.floor(n/w)-y)!==1)continue;
    found[n]=1;queue.push(n);
   }
  }return out;
 }
 function encodeBinary(data){const runs=[];
  for(let p=0;p<data.length;){if(!data[p]){p++;continue;}let n=1;while(p+n<data.length&&data[p+n])n++;runs.push(p,n);p+=n;}return runs;
 }
 function decodeBinary(data,runs){
  if(!Array.isArray(runs)||runs.length%2)throw new Error('Invalid protected-floor runs');
  for(let i=0;i<runs.length;i+=2){const start=runs[i],length=runs[i+1];
   if(!Number.isInteger(start)||!Number.isInteger(length)||start<0||length<1||start+length>data.length)throw new Error('Invalid protected-floor run');
   data.fill(1,start,start+length);
  }return data;
 }
 const api={FLOOR_ZONES,inside,makeGuard,protectAlpha,paintOutline,fromPaths,snapEdge,suggestFloor,encodeBinary,decodeBinary};
 if(typeof module==='object'&&module.exports)module.exports=api;
 root.WillowmereSmartMask=api;
})(typeof window!=='undefined'?window:globalThis);
