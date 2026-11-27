/* Sweep narrow foothold obstacles and take the last reachable fraction of a
 * step. This does not use the visible alpha outline as physical geometry. */
(function(root){
'use strict';
const geometry=typeof module==='object'&&module.exports?require('../indoor-geometry.js'):root.WillowmereIndoorGeometry;
let layout=root.WillowmereWorkshopLayout;
if(typeof module==='object'&&module.exports){layout=require('./room-layout.js').layout;}
function create(layout){
const {walkable}=geometry.create(layout);
const W=1024,H=1536;
function segmentOpen(x,y,xx,yy){
 const n=Math.max(1,Math.ceil(Math.hypot(xx-x,yy-y)/2.5));
 for(let i=1;i<=n;i++)if(!walkable(x+(xx-x)*i/n,y+(yy-y)*i/n))return false;
 return true;
}
function move(hero,dx,dy){
 const x=hero.x,y=hero.y,nx=x+dx,ny=y+dy;
 if(segmentOpen(x,y,nx,ny)){hero.x=nx;hero.y=ny;return true;}
 if(Math.abs(dx)>.001&&Math.abs(dy)>.001){
  if(segmentOpen(x,y,nx,y)){hero.x=nx;return true;}
  if(segmentOpen(x,y,x,ny)){hero.y=ny;return true;}
 }
 let lo=0,hi=1;
 for(let i=0;i<10;i++){
  const m=(lo+hi)/2;
  if(segmentOpen(x,y,x+dx*m,y+dy*m))lo=m;else hi=m;
 }
 if(Math.hypot(dx,dy)*lo<.002)return false;
 hero.x=x+dx*lo;hero.y=y+dy*lo;return true;
}
function findPath(start,target,snap=false){
 if(!walkable(target.x,target.y)&&!snap)return null;
 if(segmentOpen(start.x,start.y,target.x,target.y))return [target];
 const step=22,gw=48,gh=71,id=(x,y)=>x+y*gw,wx=i=>(i%gw)*step,wy=i=>Math.floor(i/gw)*step;
 const nearest=(p,from)=>{
  let ret=null,best=Infinity;const cx=Math.round(p.x/step),cy=Math.round(p.y/step);
  for(let y=Math.max(0,cy-6);y<Math.min(gh,cy+7);y++)for(let x=Math.max(0,cx-6);x<Math.min(gw,cx+7);x++){
   const px=x*step,py=y*step,d=Math.hypot(px-p.x,py-p.y);
   if(d>=best||!walkable(px,py)||(from&&!segmentOpen(p.x,p.y,px,py)))continue;
   ret=id(x,y);best=d;
  }return ret;
 };
 const first=nearest(start,true),goal=nearest(target,walkable(target.x,target.y));
 if(first===null||goal===null)return null;
 const previous=new Int32Array(gw*gh);previous.fill(-2);previous[first]=-1;const q=[first];
 for(let h=0;h<q.length;h++){
  const k=q[h];if(k===goal)break;
  const x=k%gw,y=Math.floor(k/gw);
  for(const [dx,dy] of [[0,-1],[-1,0],[1,0],[0,1]]){
   const xx=x+dx,yy=y+dy,j=id(xx,yy);
   if(xx<0||xx>=gw||yy<0||yy>=gh||previous[j]!==-2||!segmentOpen(wx(k),wy(k),xx*step,yy*step))continue;
   previous[j]=k;q.push(j);
  }
 }
 if(previous[goal]===-2)return null;
 const path=[];
 for(let k=goal;k>=0;k=previous[k])path.push({x:wx(k),y:wy(k)});
 path.reverse();
 if(segmentOpen(wx(goal),wy(goal),target.x,target.y))path.push(target);
 // A validated line-of-sight shortcut keeps grid paths from jerking along
 // redundant right angles. Every resulting segment is verified, including corners.
 const trimmed=[];
 for(let i=0,from=start;i<path.length;){
  let next=i;
  for(let j=path.length-1;j>i;j--)if(segmentOpen(from.x,from.y,path[j].x,path[j].y)){next=j;break;}
  const to=path[next];if(Math.hypot(to.x-from.x,to.y-from.y)>.001)trimmed.push(to);
  from=to;i=next+1;
 }
 return trimmed;
}
return {W,H,layout,walkable,segmentOpen,move,findPath};
}
const api={...create(layout),create};
if(typeof module==='object'&&module.exports)module.exports=api;
root.WillowmereWorkshopMovement=api;
})(typeof window!=='undefined'?window:globalThis);
