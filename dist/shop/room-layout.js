/* Physical bases for the live Worn Shield painting (1024×1024).
 * Contacts are independently traced from the original art. Neither a tall
 * isolating mask nor a rectangle around a whole wall decides footsteps. */
(function(root){
'use strict';
const geometry=typeof module==='object'&&module.exports?require('../indoor-geometry.js'):root.WillowmereIndoorGeometry;
const W=1024,H=1024,p=(id,points)=>({id,points});
// New scene props use their own alpha and stop the hero only at the shelf
// base, not throughout the tall on-screen projection or the open shelf gaps.
const racks=[
 {id:'broken-shelf-wide',file:'damaged-racks/broken-shelf-wide.svg',x:286,y:504,w:162,h:111,feet:614,
  footprint:[[290,594],[307,592],[339,595],[419,594],[443,594],[446,610],[440,615],[296,615],[289,609]]},
 {id:'broken-shelf-low',file:'damaged-racks/broken-shelf-low.svg',x:609,y:655,w:124,h:111,feet:765,
  footprint:[[611,745],[629,744],[658,747],[710,745],[730,745],[731,761],[725,766],[614,766],[610,761]]}
];
const layout={bounds:{left:0,top:0,right:W,bottom:H},feet:[14,9],solids:[
 // Back surface runs to the wall/floor join. The counter/shelf bases join
 // it: there is no painted walkable patch through the countertop.
 p('north-wall-footing',[[0,0],[1024,0],[1024,359],[965,355],[905,351],[855,348],[807,349],[769,352],[725,355],[685,355],[631,353],[572,349],[513,349],[452,351],[408,353],[377,362],[345,358],[305,354],[253,351],[210,351],[162,350],[123,360],[87,369],[45,365],[0,364]]),
 p('west-wall-footing',[[0,0],[46,0],[48,148],[49,273],[47,364],[53,444],[52,526],[53,592],[48,651],[47,718],[44,783],[37,858],[41,923],[47,972],[50,1008],[0,1024]]),
 p('east-wall-footing',[[978,0],[1024,0],[1024,1024],[970,1024],[977,965],[981,911],[988,856],[984,785],[977,731],[977,655],[982,590],[978,523],[975,454],[976,390],[977,338],[982,267],[981,199]]),
 p('counter-base',[[411,345],[455,348],[516,349],[571,351],[648,351],[709,347],[720,354],[715,379],[712,389],[705,394],[685,395],[672,391],[582,392],[503,390],[462,391],[440,394],[425,389],[421,378]]),
 p('sword-rack-base',[[132,347],[183,349],[239,348],[295,347],[349,347],[355,358],[351,392],[344,401],[331,396],[160,397],[142,401],[136,392]]),
 p('barrel-base',[[69,365],[80,361],[115,361],[126,366],[132,380],[128,394],[115,402],[93,405],[78,398],[71,391]]),
 p('armour-shelf-base',[[765,346],[804,346],[835,346],[854,351],[863,364],[859,386],[862,397],[846,402],[822,397],[790,398],[770,396],[762,388]]),
 // This is below the front wall's visible upper projection. Floor access
 // remains open under the facade up to the real bound, not its silhouette.
 p('south-west-wall-footing',[[0,992],[85,995],[145,999],[236,997],[328,996],[409,992],[430,988],[433,1024],[0,1024]]),
 p('south-east-wall-footing',[[597,988],[622,991],[696,994],[767,996],[838,995],[917,994],[1024,990],[1024,1024],[587,1024]]),
 p('door-west-foot',[[402,975],[435,973],[442,984],[441,1009],[434,1024],[403,1024]]),
 p('door-east-foot',[[578,972],[607,970],[617,978],[618,1024],[580,1024],[575,1007]]),
 p('entry-sill-edge',[[435,1002],[586,1002],[587,1024],[432,1024]]),
 ...racks.map(({id,footprint})=>p(id+'-base',footprint))
],cutouts:[]};
const points=[
 {id:'merchant',name:'Talk to Torren',x:566,y:478,r:123},
 {id:'racks',name:'Inspect the chipped swords',x:246,y:465,r:112},
 {id:'shelf',name:'Inspect the old armour',x:863,y:468,r:112},
 {id:'exit',name:'Leave shop',x:512,y:924,r:90}
];
const spawn={x:513,y:570,face:'up'};
const {walkable}=geometry.create(layout);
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
 const step=20,gw=52,gh=52,id=(x,y)=>x+y*gw,wx=i=>(i%gw)*step,wy=i=>Math.floor(i/gw)*step;
 const nearest=(p,from)=>{
  let ret=null,best=Infinity;const cx=Math.round(p.x/step),cy=Math.round(p.y/step);
  for(let y=Math.max(0,cy-6);y<Math.min(gh,cy+7);y++)for(let x=Math.max(0,cx-6);x<Math.min(gw,cx+7);x++){
   const px=x*step,py=y*step,d=Math.hypot(px-p.x,py-p.y);
   if(d>=best||!walkable(px,py)||(from&&!segmentOpen(p.x,p.y,px,py)))continue;
   ret=id(x,y);best=d;
  }return ret;
 };
 const first=nearest(start,true),goal=nearest(target,false);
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
function nearest(hero){
 let answer=null,dist=Infinity;
 for(const p of points){const d=Math.hypot(hero.x-p.x,hero.y-p.y);if(d<p.r&&d<dist){answer=p;dist=d;}}
 return answer;
}
const api={W,H,layout,spawn,points,racks,walkable,segmentOpen,move,findPath,nearest};
if(typeof module==='object'&&module.exports)module.exports=api;
root.WillowmereShopRoom=api;
})(typeof window!=='undefined'?window:globalThis);
