(function(root){'use strict';
const W=1024,H=1536,F=[16,9],SPAWN={x:512,y:1376,face:'up'};
const canEnter=s=>s?.story?.healerRescued===true;
const hasLetter=s=>s?.inventory?.lastMorningLetter===true;
const letter={title:'Letter from the Last Morning',text:'We heard the first bell as the sun rose. The village was already awake. Then someone shut a door, and every shadow turned at once.'};
function stage(s){return hasLetter(s)?4:Math.max(0,Math.min(3,Math.trunc(Number(s?.story?.lastMorningStage)||0)));}
const stages=[
 {id:'flower',label:'Look at the moonwhite flower',x:399,y:423,heading:'The wrong shadow',line:'Nell: “This is my mother’s flower. It remembers the last sunrise.”'},
 {id:'hearth',label:'Count the hearth embers',x:739,y:524,heading:'Hearth embers',line:'Two rows hold six bright embers each. How many embers are there?',answer:12,after:'The fire holds steady. Now set the bedside candle.'},
 {id:'candle',label:'Set the bedside candle',x:399,y:423,heading:'The bedside candle',line:'Three groups of five candle marks. Four have burned away. How many are left?',answer:11,after:'The flower’s shadow turns. Look at the window.'},
 {id:'window',label:'Watch the window',x:512,y:384,heading:'The Last Morning',line:'“The sun didn’t set. Someone blocked its light.”'}
];
function step(save,id,input){
 if(!canEnter(save))return {status:'locked'};
 const at=stage(save),objective=stages[at];
 if(!objective||objective.id!==id)return {status:'unavailable'};
 if(objective.answer!==undefined&&(typeof input!=='string'||!/^\d{1,3}$/.test(input.trim())||Number(input)!==objective.answer))return {status:'retry'};
 return {status:'ok',save:{...save,story:{...save.story,lastMorningStage:at+1},
  inventory:{...save.inventory,...(at===3?{lastMorningLetter:true}:{})}}};
}
const firewoodDone=s=>s?.story?.nellFirewoodDone===true;
function finishFirewood(save){
 if(!canEnter(save))return {status:'locked'};
 if(firewoodDone(save))return {status:'remembered'};
 return {status:'ok',save:{...save,story:{...save.story,nellFirewoodDone:true}}};
}
const outline=[[64,371],[125,359],[230,355],[426,354],[590,355],[679,357],[706,363],[730,380],[774,397],[817,414],[858,429],[896,447],[934,465],
 [938,503],[939,539],[943,580],[946,632],[952,664],[955,780],[961,904],[962,1000],[969,1114],[969,1209],[970,1307],[960,1397],
 [897,1407],[817,1411],[738,1415],[669,1421],[657,1497],[357,1497],[347,1421],[277,1415],[203,1413],[126,1409],[55,1399],
 [50,1313],[44,1210],[44,1118],[46,1006],[54,909],[58,810],[59,695],[56,605],[56,525],[62,452]];
const defs={
 "foundations": {
  "bed": "M 68 378 L 111 371 L 213 371 L 259 386 L 294 399 L 292 447 L 293 488 L 295 528 L 291 560 L 283 590 L 280 618 L 283 633 L 270 652 L 271 689 L 242 697 L 101 696 L 70 693 L 63 657 L 63 486 Z",
  "bedside-table": "M 272 354 L 336 353 L 352 364 L 352 399 L 340 405 L 289 405 L 277 398 Z",
  "stool": "M 282 642 L 298 638 L 336 636 L 349 645 L 365 681 L 356 687 L 328 705 L 311 708 L 308 694 L 275 685 Z",
  "hearth": "M 724 382 L 774 397 L 817 414 L 858 429 L 896 447 L 934 465 L 932 480 L 921 484 L 916 504 L 902 500 L 883 514 L 871 508 L 859 520 L 846 512 L 839 501 L 824 488 L 810 472 L 793 478 L 775 474 L 762 471 L 739 475 L 729 468 L 720 452 L 699 455 L 681 452 L 670 445 L 670 433 L 678 414 L 683 396 L 692 384 Z",
  "sewing-table": "M 804 735 L 826 738 L 891 742 L 939 733 L 965 767 L 954 870 L 921 901 L 850 908 L 824 911 L 817 874 L 807 811 L 784 773 L 775 769 Z",
  "basket": "M 879 901 Q 899 887 936 903 L 963 928 Q 959 968 933 979 L 904 980 Q 875 973 862 952 L 860 929 Z",
  "chest": "M 46 876 L 78 880 L 112 878 L 158 886 L 193 892 L 190 925 L 185 956 L 186 984 L 190 1004 L 186 1031 L 179 1059 L 177 1088 L 171 1128 L 55 1135 L 39 1123 Z"
 },
 "foreground": {
  "west-side": "M 6 61 L 20 35 L 41 28 L 59 54 L 64 87 L 62 156 L 66 211 L 66 277 L 61 335 L 66 406 L 60 468 L 55 514 L 57 586 L 57 688 L 59 752 L 54 817 L 52 912 L 45 1009 L 43 1125 L 43 1204 L 32 1226 L 19 1224 L 7 1210 L 2 1043 L 2 488 Z",
  "east-side": "M 957 68 L 966 43 L 981 27 L 1001 29 L 1015 43 L 1022 73 L 1022 1214 L 1004 1227 L 980 1211 L 970 1142 L 965 1029 L 959 927 L 955 849 L 954 783 L 947 733 L 951 659 L 945 598 L 951 530 L 947 479 L 955 417 L 951 356 L 951 264 L 954 165 Z",
  "south-west": "M 0 1211 L 34 1208 L 52 1239 L 50 1280 L 54 1315 L 283 1313 L 287 1297 L 339 1294 L 346 1315 L 354 1417 L 361 1488 L 339 1494 L 51 1491 L 26 1483 L 6 1440 L 0 1415 Z",
  "south-east": "M 656 1491 L 664 1422 L 671 1357 L 674 1313 L 679 1295 L 732 1294 L 736 1311 L 970 1314 L 974 1269 L 980 1216 L 1010 1207 L 1023 1213 L 1023 1430 L 1001 1485 L 971 1493 Z",
  "bed": "M 81 256 L 101 251 L 107 267 L 135 260 L 182 264 L 217 261 L 235 269 L 260 259 L 272 273 L 270 340 L 277 369 L 284 405 L 290 446 L 298 493 L 292 535 L 302 565 L 294 594 L 274 612 L 269 690 L 255 698 L 243 692 L 240 659 L 101 658 L 97 686 L 78 694 L 64 685 L 61 639 L 56 602 L 58 568 L 57 525 L 62 465 L 67 412 L 75 370 L 81 321 Z",
  "bedside-table": "M 266 278 L 279 280 L 299 276 L 298 262 L 304 261 L 311 238 L 305 231 L 312 225 L 316 229 L 322 222 L 330 230 L 328 238 L 322 242 L 317 261 L 334 264 L 338 287 L 347 295 L 359 300 L 358 327 L 354 405 L 340 407 L 342 350 L 290 349 L 289 406 L 276 400 L 274 339 Z",
  "stool": "M 272 614 Q 274 589 296 584 Q 315 578 337 591 Q 353 601 355 617 Q 355 629 345 638 L 364 678 L 359 685 L 350 684 L 335 648 L 324 650 L 323 703 L 316 708 L 308 702 L 313 650 L 298 646 L 285 685 L 274 685 L 270 679 L 281 635 Q 273 627 272 614 Z",
  "sewing-table": "M 784 583 L 819 581 L 860 580 L 925 576 L 934 581 L 953 652 L 957 715 L 975 748 L 971 764 L 956 771 L 955 818 L 930 817 L 914 804 L 903 773 L 864 779 L 850 803 L 848 872 L 836 909 L 825 911 L 817 901 L 820 818 L 810 813 L 803 785 L 799 754 L 791 769 L 778 772 L 776 767 L 783 725 L 792 688 L 797 650 L 790 617 Z",
  "basket": "M 855 851 Q 861 830 885 816 Q 911 806 934 820 Q 950 831 963 857 L 969 879 L 973 900 L 969 933 L 952 963 L 936 976 L 912 980 L 885 973 L 865 959 L 855 938 L 846 895 Z",
  "chest": "M 57 829 L 67 818 L 88 823 L 109 828 L 117 815 L 168 813 L 183 818 L 186 902 L 192 942 L 185 993 L 178 1046 L 172 1105 L 175 1129 L 160 1135 L 149 1124 L 73 1125 L 66 1136 L 53 1134 L 43 1114 L 39 1070 L 31 1040 L 42 986 L 38 955 L 36 940 L 41 911 L 44 878 L 44 852 Z"
 }
};
const geo=typeof module==='object'&&module.exports?require('../indoor-geometry.js'):root.WillowmereIndoorGeometry;
function fromPath(s){
 const seg=s.match(/[MLQ][^MLQZ]+/g)||[],pts=[];
 for(const line of seg){const vals=line.slice(1).trim().split(/\s+/).map(Number);
  if(line[0]!=='Q'){pts.push(vals);continue;}
  const [x,y]=pts.at(-1),[a,b,c,d]=vals;for(let i=1;i<=7;i++){const t=i/7,u=1-t;pts.push([x*u*u+2*a*t*u+c*t*t,y*u*u+2*b*t*u+d*t*t]);}}
 return pts;
}
const geometry=geo.create({bounds:{left:0,right:W,top:0,bottom:H},feet:F,
 solids:Object.entries(defs.foundations).map(([id,d])=>({id,points:fromPath(d)}))
   .concat([{id:'nell',points:[[397,525],[451,525],[455,552],[398,555]]}]),cutouts:[]});
const walkable=(x,y)=>[[0,0],[-F[0],0],[F[0],0],[0,-F[1]],[0,F[1]],[-11,-6],[11,-6],[-11,6],[11,6]]
 .every(([dx,dy])=>geo.inside(outline,x+dx,y+dy))&&geometry.walkable(x,y);
function clear(a,b){const n=Math.max(1,Math.ceil(Math.hypot(a.x-b.x,a.y-b.y)/4));for(let i=0;i<=n;i++)if(!walkable(a.x+(b.x-a.x)*i/n,a.y+(b.y-a.y)*i/n))return false;return true;}
function advance(p,dx,dy){
 const x=p.x,y=p.y;const end={x:x+dx,y:y+dy};
 if(clear(p,end)){p.x=end.x;p.y=end.y;return;}
 if(dx&&dy){if(clear(p,{x:x+dx,y})){p.x+=dx;return;}if(clear(p,{x,y:y+dy})){p.y+=dy;return;}}
 let a=0,b=1;for(let i=0;i<9;i++){const q=(a+b)/2;if(clear(p,{x:x+dx*q,y:y+dy*q}))a=q;else b=q;}
 p.x+=dx*a;p.y+=dy*a;
}
function findPath(start,end){
 if(!walkable(end.x,end.y))return null;
 if(clear(start,end))return [end];
 const sz=24,c=43,r=64,N=c*r,point=i=>({x:(i%c)*sz,y:Math.floor(i/c)*sz});
 function near(p){const x=Math.round(p.x/sz),y=Math.round(p.y/sz);let best=-1,d=Infinity;
  for(let yy=Math.max(0,y-6);yy<=Math.min(r-1,y+6);yy++)for(let xx=Math.max(0,x-6);xx<=Math.min(c-1,x+6);xx++){
   const idx=yy*c+xx,q=point(idx),dst=Math.hypot(p.x-q.x,p.y-q.y);if(dst<d&&clear(p,q)){best=idx;d=dst;}
  }return best;
 }
 const a=near(start),b=near(end);if(a<0||b<0)return null;
 const prev=new Int32Array(N);prev.fill(-2);prev[a]=-1;const todo=[a];
 for(let i=0;i<todo.length&&prev[b]===-2;i++){const x=todo[i]%c,y=Math.floor(todo[i]/c),p=point(todo[i]);
  for(const [dx,dy] of [[1,0],[0,1],[-1,0],[0,-1]]){
   const xx=x+dx,yy=y+dy,j=yy*c+xx;
   if(xx<0||xx>=c||yy<0||yy>=r||prev[j]!==-2||!clear(p,point(j)))continue;
   prev[j]=todo[i];todo.push(j);
  }}
 if(prev[b]===-2)return null;
 const route=[];for(let j=b;j>=0;j=prev[j])route.push(point(j));route.reverse();route.push(end);
 const simple=[];let from=start;
 for(let i=0;i<route.length;){let furthest=i;for(let j=route.length-1;j>i;j--)if(clear(from,route[j])){furthest=j;break;}
  from=route[furthest];simple.push(from);i=furthest+1;
 }return simple;
}
const depths={'west-side':1536,'east-side':1536,'south-west':1430,'south-east':1430,
 bed:680,'bedside-table':396,stool:696,'sewing-table':870,basket:966,chest:1118};
function layers(map,factory=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;}){
 return Object.entries(defs.foreground).map(([id,path])=>{
  const b=geo.bounds(fromPath(path)),x=Math.max(0,Math.floor(b.left)-2),y=Math.max(0,Math.floor(b.top)-2);
  const w=Math.min(W-x,Math.ceil(b.right)-x+2),h=Math.min(H-y,Math.ceil(b.bottom)-y+2),c=factory(w,h),g=c.getContext('2d');
  g.save();g.translate(-x,-y);g.clip(new Path2D(path));g.drawImage(map,0,0);g.restore();
  return {id,x,y,w,h,depth:depths[id],canvas:c};
 });
}
function foreground(g,list,p,height=290){
 for(const l of list)if(p.y<=l.depth&&p.y>=l.y&&p.y-height<=l.y+l.h&&p.x+height/2>=l.x&&p.x-height/2<=l.x+l.w)
  g.drawImage(l.canvas,l.x,l.y);
}
const api={W,H,SPAWN,stages,stage,step,firewoodDone,finishFirewood,letter,hasLetter,canEnter,walkable,clear,advance,findPath,layers,foreground,defs,depths};
if(typeof module==='object'&&module.exports)module.exports=api;
root.WillowmereWestCottage=api;
})(typeof window==='undefined'?globalThis:window);
