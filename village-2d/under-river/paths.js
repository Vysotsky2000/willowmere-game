// Coordinates are feet on the 1024 × 1536 paintings. Only the open playing
// surface belongs here. No piece of a background is redrawn over the actors.
import {rooms,freed,knows,lead,still} from './journal.js?v=toma1';
// Project the visit onto the cottage floor without changing a cave save.
export const inCottage=q=>({room:'cottage',boy:q.boy==='bank'?'walking':q.boy==='walking'?'lost':q.boy});
export const plan={
  cottage:{
    floor:[[83,749],[244,704],[448,702],[474,645],[678,645],[714,698],[916,712],[955,791],[953,1425],[74,1425]],
    exits:{outside:[507,1386,507,1290]},sites:{toma:[307,914,547,995]},bases:[[307,914,104,49]]
  },
  ledge:{
    floor:[[128,571],[238,540],[251,488],[453,459],[541,431],[572,402],[714,402],[743,455],[840,494],[882,554],[867,590],[928,600],[904,750],[954,794],[887,867],[890,948],[778,1040],[592,1051],[465,1013],[440,1080],[254,1122],[242,961],[103,883],[83,770],[46,638]],
    exits:{market:[638,426,628,523],up:[330,1115,347,1004]}
  },
  market:{
    floor:[[214,548],[245,513],[340,507],[391,560],[625,578],[679,515],[795,508],[814,573],[830,650],[881,688],[852,805],[869,1004],[967,1085],[969,1430],[55,1430],[55,846],[193,775],[210,656]],
    exits:{court:[286,513,321,620],cut:[737,518,705,624],ledge:[507,1362,515,1248]},
    sites:{rill:[710,930,532,946],mallow:[242,803,389,866]},
    bases:[[710,930,67,35],[242,803,65,32]]
  },
  court:{
    floor:[[138,525],[284,474],[365,509],[399,483],[415,404],[604,404],[628,501],[727,474],[875,528],[941,691],[946,940],[874,1093],[716,1210],[668,1238],[698,1430],[314,1430],[351,1224],[190,1102],[97,980],[72,696]],
    exits:{market:[512,1378,513,1255]},sites:{king:[511,638,508,981]},bases:[[511,638,151,69]]
  },
  cut:{
    floor:[[134,370],[227,352],[280,436],[351,473],[427,566],[579,563],[749,425],[803,356],[897,355],[873,431],[812,501],[786,527],[751,610],[823,700],[831,777],[770,884],[677,950],[626,1008],[712,1434],[280,1434],[371,1000],[239,927],[160,829],[170,683],[256,623],[211,508],[156,448]],
    exits:{market:[506,1367,500,1240],nest:[188,358,237,448],well:[844,353,795,446]},
    sites:{fenn:[731,802,566,845]},bases:[[731,802,55,30]]
  },
  nest:{
    floor:[[61,696],[206,611],[374,549],[630,575],[835,628],[873,705],[977,751],[967,1134],[863,1227],[673,1292],[593,1418],[447,1418],[392,1347],[214,1274],[97,1187],[45,930]],
    exits:{cut:[514,1391,529,1236]},sites:{ned:[690,698,461,789]},bases:[[690,698,90,42]]
  },
  well:{
    floor:[[124,715],[250,747],[422,768],[626,778],[774,745],[883,709],[902,892],[963,1034],[946,1430],[58,1430],[68,984],[121,870]],
    exits:{cut:[506,1382,508,1260]},sites:{pool:[498,700,490,884],thief:[506,368,497,909]}
  }
};
const names={toma:'Toma',outside:'Outside',up:'Up the rope',rill:'Rill',mallow:'Mallow',king:'King Rusk',ned:'Ned',fenn:'Fenn',pool:'Pool',thief:'Memory Thief'};
export function points(q) {
  const {exits,sites}=plan[q.room];
  return Object.entries({...exits,...sites}).flatMap(([id,[x,y,tx,ty]])=>{
    if(id==='ned'&&(lead(q)||q.boy==='home')||id==='king'&&q.crown==='won'||
      id==='pool'&&still(q)||id==='thief'&&(!still(q)||freed(q)))return [];
    const label=id==='well'&&!knows(q)?'Silver arch':id==='rill'&&knows(q)?'King Rill':
      id==='ned'&&q.boy==='lost'?'Boy':rooms[id]||names[id];
    return [{id,x,y,tx,ty,label,gate:!!exits[id]}];
  });
}
export function spawn(q) {
  if(q.surface)return q.surface.entry;
  const exits=plan[q.room].exits;
  const [,,x,y]=exits[q.from]||exits.up||Object.values(exits)[0];
  return {x,y,face:y<725?'down':'up'};
}
export function inside(poly,x,y){
  let inPoly=false;
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const [x1,y1]=poly[i],[x2,y2]=poly[j];
    if((y1>y)!==(y2>y)&&x<(x2-x1)*(y-y1)/(y2-y1)+x1)inPoly=!inPoly;
  }
  return inPoly;
}
export function walkable(q,x,y) {
  // Side chapters supply a transient surface, never a saved location.
  if(q.surface)return q.surface.contains(x,y);
  const {floor,bases}=plan[q.room];
  if(!inside(floor,x,y))return false;
  if(q.room==='cottage'&&q.boy==='inside'&&((x-451)/53)**2+((y-914)/31)**2<1)return false;
  if(!bases||q.room==='nest'&&(lead(q)||q.boy==='home')||q.room==='court'&&q.crown==='won')return true;
  return bases.every(([cx,cy,rx,ry])=>((x-cx)/rx)**2+((y-cy)/ry)**2>=1);
}
export const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
export function clear(q,a,b) {
  const steps=Math.ceil(distance(a,b)/6);
  for(let i=1;i<=steps;i++)if(!walkable(q,a.x+(b.x-a.x)*i/steps,a.y+(b.y-a.y)*i/steps))return false;
  return true;
}
// Route intentional taps around the pool, feet and bends. The stick uses the
// same walkable mask. Grid search is only needed when a direct step is blocked.
export function path(q,start,end) {
  if(!walkable(q,end.x,end.y))return [];
  if(clear(q,start,end))return [end];
  const size=30, queue=[{...start,prior:null}],seen=new Set();
  for(let i=0;i<queue.length;i++){
    const here=queue[i];
    if(distance(here,end)<size*2&&clear(q,here,end)){
      const via=[end];
      for(let p=here;p.prior;p=p.prior)via.push(p);
      let last=start;const route=[];
      for(let j=via.length-1;j>=0;j--){
        if(j&&clear(q,last,via[j-1]))continue;
        last={x:via[j].x,y:via[j].y};route.push(last);
      }
      return route;
    }
    for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){
      const x=here.x+dx*size,y=here.y+dy*size,code=Math.round(y)*1024+Math.round(x);
      if(seen.has(code)||!walkable(q,x,y)||!clear(q,here,{x,y}))continue;
      seen.add(code);queue.push({x,y,prior:here});
    }
  }
  return [];
}
