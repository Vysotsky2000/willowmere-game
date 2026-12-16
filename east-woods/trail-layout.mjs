// Surveyed on the 1597 × 985 East Woods painting. Geometry uses the same
// world units as the west wood and the village, not device pixels.
export const world=Object.freeze({width:2879,height:1775});
export const point=(x,y)=>Object.freeze({x:x*world.width/1597,y:y*world.height/985});
export const points=Object.freeze({
 gate:point(85,434),cross:point(195,431),westTurn:point(264,388),westFork:point(344,322),
 brackenRise:point(457,216),northCurve:point(525,162),northBank:point(617,128),
 stoneBridge:point(851,138),northFork:point(980,174),firShelf:point(1115,219),
 witchFir:point(1277,327),watchFork:point(1410,412),sentry:point(1486,385),
 farEdge:point(1457,547),farMeadow:point(1342,672),southeast:point(1210,713),
 southFork:point(985,738),southBank:point(866,735),lowerPier:point(824,728),
 lowerBridge:point(593,726),westBend:point(526,666),hazel:point(389,597),
 homeBend:point(279,515),fernFork:point(417,429),fernGlade:point(504,495),
 fernReturn:point(537,602),ridgeFork:point(1065,279),alderBend:point(1117,408),
 meadowGate:point(1141,528),meadowRun:point(1107,634),oldHitch:point(1286,585),
 mossback:point(573,445),fenlight:point(1002,478)
});
const outer=['cross','westTurn','westFork','brackenRise','northCurve','northBank',
 'stoneBridge','northFork','firShelf','witchFir','watchFork','farEdge','farMeadow',
 'southeast','southFork','southBank','lowerPier','lowerBridge','westBend','hazel','homeBend','cross'];
const west=['westFork','fernFork','fernGlade','fernReturn','westBend'];
const east=['northFork','ridgeFork','alderBend','meadowGate','meadowRun','southFork'];
const detours=[['gate','cross'],['watchFork','sentry'],['southeast','oldHitch'],
 ['meadowRun','oldHitch'],['fernGlade','mossback'],['alderBend','fenlight']];
const bridges=new Set(['northBank/stoneBridge','lowerPier/lowerBridge']);
const segments=(ids,r)=>ids.slice(1).map((b,j)=>{
 const a=ids[j],bridge=bridges.has(a+'/'+b);
 const width=bridge?33:r;
 return Object.freeze({a,b,width,bridge});
});
export const edges=Object.freeze([...segments(outer,45),...segments(west,37),...segments(east,38),
 ...detours.flatMap(i=>segments(i,36))]);
export const clearings=Object.freeze([
 {id:'fern',center:point(559,430),rx:85,ry:58},
 {id:'marsh',center:point(1020,471),rx:60,ry:44},
 {id:'meadow',center:point(1264,586),rx:239,ry:146},
 {id:'watch',center:point(1482,382),rx:63,ry:44},
 {id:'arrival',center:point(110,434),rx:178,ry:48}
]);
export const water=Object.freeze([[798,0],[765,80],[745,183],[716,307],[668,440],[647,550],
 [661,612],[704,711],[722,872],[761,985]].map(([x,y])=>point(x,y)));
export const stops=Object.freeze([
 {at:'cross',name:'Lanternhare',clue:'A white hare stamps twice. Its tail flares.'},
 {at:'stoneBridge',name:'Heron Bridge',clue:'Listen to the water under the stones.'},
 {at:'mossback',name:'Fern Hollow',clue:'Something is tearing up the roots.'},
 {at:'fenlight',name:'Lily Pool',clue:'The reeds are moving against the wind.'},
 {at:'sentry',name:'Old Watch',clue:'Some vegetables still grow here.'},
 {at:'oldHitch',name:'Long Fern Meadow',clue:'Room for a long canter.'},
 {at:'gate',name:'Village trailhead',clue:'The road home runs west.'}
]);
export const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const finite=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y);
function closeTo(p,a,b,radius){
 if(radius<0)return false;
 const dx=b.x-a.x,dy=b.y-a.y,len=dx*dx+dy*dy;
 const t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/len));
 return (p.x-a.x-t*dx)**2+(p.y-a.y-t*dy)**2<=radius**2;
}
const decks=edges.filter(e=>e.bridge);
export function creekAt(p,buffer=0) {
 return water.some((n,i)=>i>0&&closeTo(p,water[i-1],n,53+buffer));
}
export function navigable(p,clearance=0){
 if(!finite(p)||!Number.isFinite(clearance)||clearance<0||
  p.x<36+clearance||p.x>world.width-36-clearance||p.y<36+clearance||p.y>world.height-36-clearance)return false;
 const risk=creekAt(p,clearance);
 const lane=risk?decks:edges;
 return lane.some(e=>closeTo(p,points[e.a],points[e.b],e.width-clearance))||
   (!risk&&clearings.some(c=>c.rx>clearance&&c.ry>clearance&&
    ((p.x-c.center.x)/(c.rx-clearance))**2+((p.y-c.center.y)/(c.ry-clearance))**2<=1));
}
export const mountedFootprint=14*1.18;
export function clearLine(a,b,clearance=0){
 if(!finite(a)||!finite(b)||!navigable(a,clearance)||!navigable(b,clearance))return false;
 const n=Math.max(1,Math.ceil(distance(a,b)/3));
 for(let k=1;k<n;k++){const t=k/n;if(!navigable({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t},clearance))return false;}
 return true;
}
// A thumb pointing roughly along a bank shouldn't get caught by the first
// diagonal bend. Slide along the actual road, never directly across a bank.
// Perpendicular input still stops and the camera never steers at a fork.
function slide(p,dx,dy,clearance){
 const span=Math.hypot(dx,dy);
 let best=.62*span,out=null;
 for(const {a,b,width} of edges){
  const u=points[a],v=points[b];
  if(!closeTo(p,u,v,width-clearance+.001))continue;
  const length=distance(u,v),ax=(v.x-u.x)/length,ay=(v.y-u.y)/length;
  const along=ax*dx+ay*dy;
  if(Math.abs(along)<=best)continue;
  const q={x:p.x+ax*along,y:p.y+ay*along};
  if(navigable(q,clearance)){out=q;best=Math.abs(along);}
 }
 return out;
}
export function step(p,dx,dy,dt,speed,clearance=0){
 if(!finite(p)||!navigable(p,clearance))return {...points.gate};
 if(![dx,dy,dt,speed].every(Number.isFinite)||dt<=0||speed<=0)return {...p};
 const n=Math.hypot(dx,dy);if(!n)return {...p};
 const s=Math.min(500,speed)*Math.min(.07,dt)*Math.min(1,n), total=Math.max(1,Math.ceil(s/3));
 let out={x:p.x,y:p.y};
 for(let i=0;i<total;i++){
  const q={x:out.x+dx/n*s/total,y:out.y+dy/n*s/total};
  if(!navigable(q,clearance)){
   const guided=slide(out,q.x-out.x,q.y-out.y,clearance);
   if(guided){out=guided;continue;}
   const a={x:q.x,y:out.y},b={x:out.x,y:q.y};
   if(navigable(a,clearance))out=a;
   else if(navigable(b,clearance))out=b;
   else break;
  }else out=q;
 }
 return out;
}
const names=Object.keys(points);
const links=new Map(names.map(n=>[n,[]]));
for(const e of edges){ const w=distance(points[e.a],points[e.b]);links.get(e.a).push([e.b,w]);links.get(e.b).push([e.a,w]); }
export function routeBetween(from,to){
 if(!links.has(from)||!links.has(to))return null;
 const waiting=new Set(names),ds=new Map([[from,0]]),prior=new Map();
 while(waiting.size){
  let key;for(const k of waiting)if(ds.has(k)&&(!key||ds.get(k)<ds.get(key)))key=k;
  if(!key)return null;
  if(key===to)break;
  waiting.delete(key);
  for(const [next,w] of links.get(key))if(waiting.has(next)&&(!ds.has(next)||ds.get(key)+w<ds.get(next))){
   ds.set(next,ds.get(key)+w);prior.set(next,key);
  }
 }
 if(!ds.has(to))return null;
 const path=[to];while(path[0]!==from)path.unshift(prior.get(path[0]));
 return path;
}
function visible(p,clearance){
 return names.filter(name=>distance(p,points[name])<520&&clearLine(p,points[name],clearance))
   .sort((a,b)=>distance(p,points[a])-distance(p,points[b]));
}
// A tap on the trail means that exact spot, not a snap to the nearest fork.
export function planRoute(from,to,clearance=0){
 const target=typeof to==='string'?points[to]:to;
 if(!navigable(from,clearance)||!navigable(target,clearance))return null;
 if(clearLine(from,target,clearance))return [target];
 const starts=visible(from,clearance),ends=typeof to==='string'?[to]:visible(target,clearance);
 let best,score=Infinity;
 for(const start of starts)for(const end of ends){
   const path=routeBetween(start,end);if(!path)continue;
   const route=path.map(s=>points[s]);
   if(route.at(-1)!==target)route.push(target);
   const length=route.reduce((n,b,i)=>n+distance(i?route[i-1]:from,b),0);
   if(length<score){score=length;best=route;}
 }
 return best??null;
}
export const circuit=Object.freeze([...outer.slice(0,8),...east.slice(1),...outer.slice(15)]);
