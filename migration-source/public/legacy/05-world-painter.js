

/* Math Quest v3: original raster isometric scene kit.
   Every object is painted to a bitmap canvas with pixel-level grain.
   Projection: 64x32 diamond ground tiles (2:1). There are no SVG assets. */
(function(M){
"use strict";
var W={
  TW:64,TH:32,N:34,OX:1146,OY:122,width:2300,height:1390,
  pois:[],objects:[],tileTypes:[],loaded:false,heroFrames:{},enemyFrames:{},sprites:{}
};
function rnd(seed){var s=seed>>>0;return function(){s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};}
var R=rnd(20261030);
function el(w,h){var c=document.createElement("canvas");c.width=w;c.height=h;var p=c.getContext("2d");if(p)p.imageSmoothingEnabled=false;return {canvas:c,ctx:p};}
function fill(c,x,y,w,h,col){c.fillStyle=col;c.fillRect(Math.round(x),Math.round(y),Math.ceil(w),Math.ceil(h));}
function poly(c,points,color,edge){c.beginPath();c.moveTo(Math.round(points[0][0]),Math.round(points[0][1]));for(var i=1;i<points.length;i++)c.lineTo(Math.round(points[i][0]),Math.round(points[i][1]));c.closePath();c.fillStyle=color;c.fill();if(edge){c.strokeStyle=edge;c.lineWidth=1;c.stroke();}}
function within(px,py,p){var inside=false;for(var i=0,j=p.length-1;i<p.length;j=i++){var xi=p[i][0],yi=p[i][1],xj=p[j][0],yj=p[j][1];if(((yi>py)!==(yj>py))&&(px<(xj-xi)*(py-yi)/(yj-yi)+xi))inside=!inside;}return inside;}
function shadeShape(c,shape,colors,count,box){
for(var k=0;k<count;k++){var x=box[0]+R()*box[2],y=box[1]+R()*box[3];if(within(x,y,shape))fill(c,x,y,1+R()*3,1+R()*2,colors[Math.floor(R()*colors.length)]);}
}
function caption(c,text,x,y,width){
fill(c,x-width/2,y-18,width,23,"#101a1bc9");fill(c,x-width/2+2,y-16,width-4,1,"#ae8d5a");
c.fillStyle="#ebd2a0";c.font="bold 13px Georgia";c.textAlign="center";c.fillText(text,x,y-3);
}
W.project=function(u,v,z){return{x:W.OX+(u-v)*32,y:W.OY+(u+v)*16-(z||0)};};
W.unproject=function(x,y){var a=(x-W.OX)/32,b=(y-W.OY)/16;return {u:(a+b)/2,v:(b-a)/2};};
var buildings=[
{id:"tavern",name:"The Old Stag",u:10,v:14,w:4,h:4,height:126,roof:"russet",entryU:14.9,entryV:18.9,sign:"STAG"},
{id:"smith",name:"Blacksmith",u:20,v:9,w:4,h:4,height:119,roof:"slate",entryU:24.9,entryV:13.9,sign:"FORGE"},
{id:"alchemist",name:"Alchemist",u:21,v:22,w:4,h:4,height:116,roof:"slate",entryU:25.9,entryV:26.9,sign:"HERBS"},
{id:"stable",name:"Stables",u:8,v:23,w:5,h:3,height:97,roof:"russet",entryU:13.9,entryV:26.9,sign:"STABLE"},
{id:"tower",name:"Old Tower",u:8,v:6,w:3,h:4,height:164,roof:"stone",entryU:12.9,entryV:10.9,sign:"TOWER"},
{id:"cottageA",name:"Weaver's House",u:4,v:15,w:3,h:3,height:91,roof:"slate",entryU:7,entryV:18,sign:""},
{id:"cottageB",name:"Miller's House",u:25,v:5,w:3,h:3,height:90,roof:"russet",entryU:28,entryV:8,sign:""},
{id:"cottageC",name:"Herbalist's Hut",u:24,v:27,w:3,h:3,height:90,roof:"slate",entryU:27,entryV:30,sign:""}
];
var terrainRoads=[[17,17,10,17],[17,17,24,13],[17,17,25,25],[17,17,13,26],[17,17,12,10],[17,17,28,18],[17,17,7,24]];
function segDist(u,v,a,b,c,d){var dx=c-a,dy=d-b;var t=Math.max(0,Math.min(1,((u-a)*dx+(v-b)*dy)/(dx*dx+dy*dy||1)));return Math.hypot(u-a-t*dx,v-b-t*dy);}
function groundType(u,v){
if(u>=29&&u<=31&&!(v>=15&&v<=20))return "water";
if(u>=29&&u<=31&&v>=15&&v<=20)return "bridge";
if(u>29&&v>28)return "forest";
if(Math.abs(u-17)+Math.abs(v-17)<9)return "cobbles";
for(var i=0;i<terrainRoads.length;i++){var a=terrainRoads[i];if(segDist(u,v,a[0],a[1],a[2],a[3])<1.65)return "cobbles";}
if(u<6||v<6||u>29||v>29)return "forest";
return R()>.9?"earth":"grass";
}
function tile(c,x,y,type,variant){
var corners=[[x,y-16],[x+32,y],[x,y+16],[x-32,y]];
var colors={
grass:["#45523d","#3d4d3b","#3b4a36","#43513b"],
forest:["#283c33","#2e4434","#314632","#334437"],
earth:["#605845","#68604b","#585345","#625b49"],
cobbles:["#716c60","#777164","#746e62","#666557"],
water:["#27454d","#2b515a","#2d5056","#294751"],
bridge:["#69523d","#695542","#765b44","#644e3a"]
};
poly(c,corners,colors[type][variant%colors[type].length],"#1f322d77");
var palette=type==="grass"?["#68734d","#344a37","#526346","#596e49","#a18d5833"]:
type==="forest"?["#475b3d","#52664a","#23372e","#667146","#3e5435"]:
type==="earth"?["#766e54","#4f5041","#8c8065","#50483c"]:
type==="water"?["#62807a","#355f6a","#477780","#78918a44"]:
type==="bridge"?["#a08660","#4c3e31","#897253","#c5a27733"]:
["#988d77","#53574e","#85816f","#a1977a","#465345"];
for(var i=0;i<70;i++){
var tx=x-31+R()*62,ty=y-15+R()*30;
if(Math.abs(tx-x)/32+Math.abs(ty-y)/16>.94)continue;
fill(c,tx,ty,1+R()*3,R()>.75?2:1,palette[Math.floor(R()*palette.length)]);
}
if(type==="grass"||type==="forest"||type==="earth"){
for(var j=0;j<7;j++){
var gx=x+(R()-.5)*48,gy=y+(R()-.5)*22;
fill(c,gx,gy,1,4,"#61744c");
fill(c,gx+2,gy+1,1,2,"#4e6343");
}
}else if(type==="cobbles"){
for(var k=0;k<12;k++){
var bx=x+(R()-.5)*47,by=y+(R()-.5)*20;
if(Math.abs(bx-x)/32+Math.abs(by-y)/16>.75)continue;
fill(c,bx,by,7+R()*8,2,"#474d4859");
fill(c,bx+1,by+1,7+R()*6,3,["#958877","#898375","#ada28a44"][Math.floor(R()*3)]);
}
}else if(type==="water"){
for(var n=0;n<9;n++){
var rx=x+(R()-.5)*42,ry=y+(R()-.5)*16;
fill(c,rx,ry,4+R()*8,1,"#719e9a66");
}
}else if(type==="bridge"){
for(var b=0;b<5;b++){
fill(c,x-24+b*10,y-11+b*5,32,2,"#332f2a");
fill(c,x-22+b*10,y-12+b*5,26,1,"#b2966d");
}
}
}
function addObj(u,v,bitmap,dy,depthOffset,kind){
var p=W.project(u,v);
W.objects.push({u:u,v:v,x:p.x,y:p.y,dy:dy||0,depth:u+v+(depthOffset||0),bmp:bitmap,kind:kind||"prop",screenX:p.x,screenY:p.y});
}
function house(b){
var cw=410,ch=490,s={c:null,ctx:null};
s=el(cw,ch);var c=s.ctx;
var wt=b.w*32,ht=b.h*16,wallH=b.height;
var top=[207,wallH>140?124:134],left=[207-b.h*32,top[1]+b.h*16],right=[207+b.w*32,top[1]+b.w*16],bottom=[207+(b.w-b.h)*32,top[1]+(b.w+b.h)*16];
var eave=[top,left,bottom,right].map(function(p){return [p[0],p[1]+23];});
var floorY=bottom[1]+23+wallH;
var a=[eave[0][0],eave[0][1]],l=eave[1],bt=eave[2],r=eave[3];
function wall(points,dark){
poly(c,points,dark?"#7b705f":"#a69b80","#292e2b");
shadeShape(c,points,dark?["#4b5149","#89806b","#b8a687","#a79a7f"]:["#c1ae8f","#7b7b69","#d2c0a1","#655f51"],740,[70,110,270,215]);
}
wall([[l[0],l[1]],[bt[0],bt[1]],[bt[0],bt[1]+wallH],[l[0],l[1]+wallH]],false);
wall([[r[0],r[1]],[bt[0],bt[1]],[bt[0],bt[1]+wallH],[r[0],r[1]+wallH]],true);
var beam="#4c4238";
for(var k=0;k<4;k++){
var t=k/4;
var xa=l[0]+(bt[0]-l[0])*t,ya=l[1]+(bt[1]-l[1])*t;
var xb=r[0]+(bt[0]-r[0])*t,yb=r[1]+(bt[1]-r[1])*t;
fill(c,xa-3,ya+5,6,wallH-11,beam);
fill(c,xb-3,yb+5,6,wallH-11,beam);
}
function windowAt(x,y,lit){
fill(c,x-2,y-4,21,27,"#433b34");
fill(c,x,y,17,20,lit?"#d8aa67":"#323d42");
fill(c,x+2,y+2,13,15,lit?"#f0ce81":"#4d6264");
fill(c,x+8,y,2,20,"#574837");fill(c,x,y+9,17,2,"#55493a");
fill(c,x-4,y+19,26,5,"#927c61");
if(lit){c.fillStyle="#e7a95c20";c.fillRect(x-22,y-17,58,52);}
}
windowAt(left[0]+25,left[1]+38,true);
windowAt(right[0]+28,right[1]+38,b.id!=="tower");
var doorX=bt[0]-15,doorY=bt[1]+wallH-46;
fill(c,doorX,doorY,29,45,"#3b342e");
fill(c,doorX+3,doorY+1,23,41,"#66513c");
for(var pl=0;pl<4;pl++)fill(c,doorX+4+pl*6,doorY+2,2,37,"#392e2b");
fill(c,doorX+22,doorY+23,3,3,"#d3b07b");
var roofC=b.roof==="russet"?"#604a47":b.roof==="stone"?"#585f5e":"#3b4d57";
var ridge1=[Math.floor((a[0]+r[0])/2),Math.floor((a[1]+r[1])/2)-48],ridge2=[Math.floor((l[0]+bt[0])/2),Math.floor((l[1]+bt[1])/2)-48];
var planeA=[a,l,ridge2,ridge1],planeB=[ridge1,ridge2,bt,r];
poly(c,planeA,b.roof==="russet"?"#755148":b.roof==="stone"?"#626963":"#435563","#232e31");
poly(c,planeB,b.roof==="russet"?"#4d3b3d":b.roof==="stone"?"#4d5552":"#303f4c","#252f34");
shadeShape(c,planeA,b.roof==="russet"?["#a06c56","#69453d","#8c584b","#b1805c"]:["#56666d","#303d4e","#738289","#475968"],1800,[72,58,269,230]);
shadeShape(c,planeB,b.roof==="russet"?["#784b44","#543f42","#925f4e","#4c3638"]:["#405764","#273949","#566a73","#394b57"],1900,[75,58,270,230]);
for(var sy=40;sy<230;sy+=7){
for(var sx=73;sx<337;sx+=11){
if(within(sx,sy,planeA)||within(sx,sy,planeB)){
fill(c,sx+(R()*3)|0,sy,7,1,sy%14===0?"#b9ab8750":"#17293368");
}
}
}
poly(c,[[ridge1[0]-2,ridge1[1]],[ridge2[0]-2,ridge2[1]],[ridge2[0]+2,ridge2[1]+5],[ridge1[0]+2,ridge1[1]+5]],"#c4a579");
if(b.id==="tavern"){
fill(c,bt[0]-17,bt[1]+wallH-105,37,25,"#3a3b31");
c.fillStyle="#e7bc75";c.font="bold 11px Georgia";c.fillText("STAG",bt[0]-11,bt[1]+wallH-89);
}else if(b.id==="smith"){
for(var ix=0;ix<24;ix++)fill(c,bt[0]+26+R()*13,bt[1]+wallH-28+R()*15,2,2,["#fa9c46","#e6cb6d","#c35c38"][Math.floor(R()*3)]);
}else if(b.id==="alchemist"){
for(var ig=0;ig<24;ig++)fill(c,bt[0]+26+R()*13,bt[1]+wallH-30+R()*22,2,2,["#7fb1a4","#b6d1a5","#376967"][Math.floor(R()*3)]);
}
if(b.id==="tower"){
for(var st=0;st<8;st++)fill(c,115+st*17,80,15,14,st%2?"#7f8076":"#565d59");
}
return {image:s.canvas,dx:-207,dy:-floorY+(b.w+b.h)*16,depth:2.5};
}
function hutGeneric(b){
var s=house(b);return s;
}
function treeSprite(size,variant){
var height=170+size*16,width=130+size*12,s=el(width,height),c=s.ctx;
var cx=(width/2)|0,base=height-7;
fill(c,cx-6,base-70,12,66,"#3f322a");
for(var k=0;k<45;k++){var tx=cx-6+R()*12,ty=base-72+R()*65;fill(c,tx,ty,2,2,"#8c6a43");}
for(var layer=0;layer<5;layer++){
var yy=base-123+layer*21,rad=31+layer*7;
var n=86;
for(var i=0;i<n;i++){
var rr=Math.sqrt(R()),angle=R()*Math.PI*2;
var px=cx+Math.cos(angle)*rr*rad,py=yy+Math.sin(angle)*rr*(17+layer*2);
var shadow=layer>2?"#23382f":"#294337";
fill(c,px,py,4+R()*9,2+R()*6,["#263c32","#304d3c","#36523f","#4b6748","#657249","#243b32","#586846"][Math.floor(R()*7)]);
}
for(var glow=0;glow<50;glow++){
var fx=cx+(R()-.5)*rad*1.7,fy=yy-11+(R()-.5)*15;
fill(c,fx,fy,1+R()*3,1+R()*2,["#6b794c","#77905b","#4b6947","#8c8e61"][Math.floor(R()*4)]);
}
}
return {image:s.canvas,dx:-cx,dy:-height+4,depth:0};
}
function lantern(){
var s=el(70,120),c=s.ctx;
fill(c,31,28,7,84,"#292e2d");fill(c,29,17,11,17,"#5c5140");
fill(c,24,18,20,22,"#e2a45f");fill(c,28,21,13,15,"#ffe3a0");
fill(c,22,15,25,4,"#34312c");fill(c,26,11,18,3,"#4b4034");
fill(c,31,40,6,4,"#413b34");
return {image:s.canvas,dx:-35,dy:-112,depth:0};
}
function markerBoard(){
var s=el(108,112),c=s.ctx;
fill(c,23,25,7,80,"#61442f");fill(c,79,25,7,80,"#604a34");
fill(c,10,12,88,64,"#382f2b");
fill(c,15,16,77,55,"#9c8865");
for(var i=0;i<23;i++){var x=19+R()*68,y=21+R()*44;fill(c,x,y,3+R()*7,1+R()*2,["#c5b495","#796c54","#50483e"][Math.floor(R()*3)]);}
c.fillStyle="#f4d9a8";c.font="bold 13px Georgia";c.textAlign="center";c.fillText("NOTICES",54,31);
return {image:s.canvas,dx:-54,dy:-103,depth:0};
}
function wellSprite(){
var s=el(136,118),c=s.ctx;
for(var i=0;i<6;i++){
var yy=76+i*3;
poly(c,[[68,yy-26],[122,yy],[68,yy+25],[14,yy]],i%2?"#8f8b7c":"#a19a83","#464943");
}
poly(c,[[68,64],[115,88],[68,108],[22,87]],"#202f34","#b0aa96");
poly(c,[[68,69],[104,87],[68,101],[32,87]],"#4d7273");
fill(c,24,25,6,58,"#5c503c");fill(c,107,25,6,59,"#67513d");
fill(c,24,23,90,7,"#b0a17d");
fill(c,64,30,3,42,"#8d7756");
return {image:s.canvas,dx:-68,dy:-112,depth:0};
}
function marketSprite(){
var s=el(200,143),c=s.ctx;
fill(c,36,78,131,42,"#493d31");
for(var k=0;k<5;k++)fill(c,38+k*32,83,27,33,k%2?"#655640":"#5c4937");
for(var i=0;i<4;i++)fill(c,35+i*41,23,6,91,"#6d5640");
for(var j=0;j<8;j++){
poly(c,[[20+j*20,36],[40+j*20,36],[36+j*20,76],[16+j*20,76]],j%2?"#c5af8c":"#8e4e45");
}
for(var f=0;f<95;f++){
fill(c,35+R()*130,103+R()*12,2+R()*5,2+R()*3,["#a1a05b","#d3a35d","#824b37","#617b43"][Math.floor(R()*4)]);
}
return {image:s.canvas,dx:-98,dy:-132,depth:0};
}
function bench(){
var s=el(100,60),c=s.ctx;
fill(c,17,29,65,11,"#70543d");fill(c,22,31,54,2,"#a3845f");
fill(c,27,41,5,13,"#3c362d");fill(c,67,41,5,13,"#3c362d");
return {image:s.canvas,dx:-48,dy:-55,depth:0};
}
function makeSprite(kind,direction,frame){
var s=el(44,60),c=s.ctx,side=direction||"se";
var walk=(frame%4===1?2:frame%4===3?-2:0),breath=frame%4===2?1:0;
function p(x,y,w,h,color){fill(c,x,y,w,h,color);}
var coat=kind==="hero"?"#5c4144":kind==="innkeeper"?"#685a49":kind==="smith"?"#4a4a45":kind==="alchemist"?"#3a5d5b":"#515d4d";
var skin=kind==="smith"?"#bc9372":"#d7ad86";
var hair=kind==="alchemist"?"#49423b":kind==="innkeeper"?"#4d362d":"#533c34";
var face=side==="ne"||side==="nw"?"away":"front";
p(15,42,7,13-walk,"#2d3536");p(23,42+walk,7,13+walk,"#292d34");
p(13,34+breath,19,15,"#493b37");p(11,20+breath,24,23,coat);
for(var i=0;i<35;i++)p(12+R()*22,22+R()*20,1+R()*2,1,["#967a5c","#2c3333","#6d554c"][Math.floor(R()*3)]);
p(10,23+breath,5,15+walk,"#393c39");p(33,23+breath,5,15-walk,"#363c3b");
p(16,12+breath,14,17,skin);
p(14,11+breath,18,7,hair);
p(14,14+breath,5,6,hair);p(29,14+breath,4,8,hair);
if(face==="front"){p(19,22+breath,2,2,"#33312b");p(26,22+breath,2,2,"#33312b");p(21,27+breath,5,1,"#8e6253");}
else {p(side==="ne"?25:18,22+breath,2,2,"#342f30");}
if(kind==="hero"){
p(12,24,5,21,"#703f40");p(17,42,11,5,"#514741");
p(36,21+walk,3,24,"#adb7b2");p(35,18+walk,5,4,"#cbd0c5");p(32,37+walk,11,3,"#725541");
p(18,31,11,3,"#b18c60");p(21,32,2,3,"#d1b075");
}
if(kind==="smith"){p(13,31,19,13,"#786449");p(17,15,16,6,"#aea49a");}
if(kind==="innkeeper"){p(17,38,14,15,"#b4a080");p(12,36,5,13,"#5b4d44");}
if(kind==="alchemist"){p(19,30,4,17,"#9cb7a2");p(24,30,3,17,"#59847f");}
return s.canvas;
}
function enemySprite(kind,frame){
var s=el(66,56),c=s.ctx;
var bob=frame%2?2:0;
if(kind==="slime"){
for(var row=0;row<30;row++){
var r=(row/30),ww=Math.floor(25*Math.sin(Math.PI*(r*.82+.12)));
fill(c,33-ww,45-row+bob,ww*2,1,
row%5===0?"#7ca285":row>14?"#375a4e":"#4b8063");
}
for(var i=0;i<165;i++){
var px=19+R()*30,py=16+bob+R()*25;
if(((px-33)/25)**2+((py-33)/22)**2<1)fill(c,px,py,1+R()*2,1+R()*2,["#95b79a","#314d45","#608d74"][Math.floor(R()*3)]);
}
fill(c,25,34+bob,3,4,"#20312d");fill(c,39,33+bob,3,4,"#20312d");
}else if(kind==="rat"||kind==="beetle"){
var shell=kind==="rat"?"#63584a":"#48583e";
poly(c,[[11,32+bob],[18,22+bob],[43,20+bob],[53,31+bob],[39,43+bob],[13,41+bob]],shell,"#2b2d2a");
for(var j=0;j<125;j++)fill(c,12+R()*40,22+R()*16,1+R()*3,1,kind==="rat"?"#877462":"#667753");
if(kind==="rat"){
poly(c,[[8,29+bob],[2,22+bob],[4,36+bob]],"#756556");fill(c,7,31+bob,2,2,"#c59d78");fill(c,9,32+bob,2,2,"#1a1b1a");
fill(c,51,36+bob,8,2,"#aa8b7b");
}else{
fill(c,19,17+bob,9,5,"#3d4530");fill(c,33,15+bob,8,6,"#536c48");
for(var q=0;q<3;q++){pLine(c,15+q*14,42+bob,10+q*16,48+bob,"#282f2a");}
}
}else{
var skin=kind==="goblin"?"#687e56":kind==="knight"?"#8c979b":"#9f8971";
fill(c,24,22+bob,20,24,"#4c4d4c");fill(c,21,14+bob,25,16,skin);
poly(c,[[21,20+bob],[10,10+bob],[16,29+bob]],skin);
poly(c,[[45,20+bob],[56,12+bob],[51,29+bob]],skin);
fill(c,26,23+bob,3,3,"#252b29");fill(c,39,23+bob,3,3,"#252b29");
fill(c,29,45+bob,6,10,"#2d3333");fill(c,37,45+bob,6,10,"#303c3d");
fill(c,48,23+bob,3,25,"#b4b6ae");
}
return s.canvas;
}
function pLine(c,x,y,x2,y2,col){c.strokeStyle=col;c.lineWidth=2;c.beginPath();c.moveTo(x,y);c.lineTo(x2,y2);c.stroke();}
W.drawPerson=function(c,x,y,step,scale,dir){
scale=scale||1.1;dir=dir||"se";var f=Math.floor(step*2)%4;
var key=dir+f;if(!W.heroFrames[key])W.heroFrames[key]=makeSprite("hero",dir,f);
var spr=W.heroFrames[key];c.imageSmoothingEnabled=false;
c.fillStyle="#101a1880";c.beginPath();c.ellipse(x,y,18*scale,5*scale,0,0,Math.PI*2);c.fill();
c.drawImage(spr,Math.round(x-22*scale),Math.round(y-53*scale),Math.round(44*scale),Math.round(60*scale));
};
W.drawEnemy=function(c,x,y,type,t){
var f=Math.floor(t*4)%4,key=type+f;
if(!W.enemyFrames[key])W.enemyFrames[key]=enemySprite(type,f);
var spr=W.enemyFrames[key];c.imageSmoothingEnabled=false;c.drawImage(spr,Math.round(x-33),Math.round(y-50),66,56);
};
W.canWalk=function(x,y){
var p=W.unproject(x,y);
if(p.u<2.5||p.v<2.5||p.u>31.5||p.v>31.5)return false;
var u=p.u,v=p.v;
if(u>29&&u<32&&!(v>14&&v<21))return false;
for(var i=0;i<buildings.length;i++){var b=buildings[i];if(u>b.u-.3&&u<b.u+b.w+.25&&v>b.v-.3&&v<b.v+b.h+.25)return false;}
if(Math.hypot(u-16.5,v-17.5)<.65)return false;
return true;
};
function poi(b){
var anchor=W.project(b.u,b.v);
var ep=W.project(b.entryU,b.entryV);
return{id:b.id,name:b.name,x:anchor.x-160,y:anchor.y-b.height-125,w:320,h:b.height+275,entryX:ep.x,entryY:ep.y};
}
W.pois=buildings.filter(function(b){return ["tavern","smith","alchemist","stable","tower"].includes(b.id);}).map(poi);
[{id:"board",name:"Notice board",u:18.9,v:18.1,w:60,h:90},
{id:"forest",name:"Forest trail",u:6,v:23,w:85,h:88},
{id:"bridge",name:"River bridge",u:28,v:18,w:105,h:85}].forEach(function(o){
var p=W.project(o.u,o.v);
W.pois.push({id:o.id,name:o.name,x:p.x-o.w/2,y:p.y-o.h,w:o.w,h:o.h,entryX:p.x,entryY:p.y});
});
W.build=function(){
R=rnd(20261030);
var s=el(W.width,W.height),c=s.ctx;
if(!c)return s.canvas;
c.imageSmoothingEnabled=false;
fill(c,0,0,W.width,W.height,"#152925");
W.tileTypes=[];
for(var z=0;z<W.N*2;z++){
for(var u=0;u<W.N;u++){
var v=z-u;if(v<0||v>=W.N)continue;
var t=groundType(u,v),p=W.project(u+.5,v+.5);
W.tileTypes.push([u,v,t]);tile(c,p.x,p.y,t,Math.floor(R()*4));
}
}
W.objects=[];
for(var j=0;j<buildings.length;j++){
var b=buildings[j],spr=hutGeneric(b);
addObj(b.u+b.w/2,b.v+b.h/2,spr,b.height+70,b.w+b.h-1,"building");
var obj=W.objects[W.objects.length-1];
var anchor=W.project(b.u,b.v);
obj.screenX=anchor.x;obj.screenY=anchor.y;
obj.depth=b.u+b.v+b.w+b.h-1;
obj.bmp=spr;
}
var well=wellSprite();
addObj(16.4,17.5,well,0,0,"well");
var board=markerBoard();addObj(18.9,18.1,board,0,0,"board");
var market=marketSprite();addObj(17,12.8,market,0,0,"market");
for(var bi=0;bi<3;bi++){var benchObj=bench();addObj(14+bi*2,19.8,benchObj,0,0,"bench");}
for(var li=0;li<23;li++){
var lu=5+R()*25,lv=5+R()*25;
if(W.canWalk(W.project(lu,lv).x,W.project(lu,lv).y)&&Math.hypot(lu-17,lv-17)>6){
var la=lantern();addObj(lu,lv,la,0,0,"lamp");
}
}
var places=[];
for(var tr=0;tr<260;tr++){
var tu=2+R()*30,tv=2+R()*30;
var nearBuilding=buildings.some(function(b){return tu>b.u-2&&tu<b.u+b.w+2&&tv>b.v-2&&tv<b.v+b.h+2;});
if(nearBuilding||Math.hypot(tu-17,tv-17)<10||tu>28.5||R()>.71)continue;
places.push([tu,tv]);
}
places.forEach(function(p,i){var t=treeSprite(i%3,Math.floor(R()*9));addObj(p[0],p[1],t,0,0,"tree");});
W.objects.sort(function(a,b){return a.depth-b.depth;});
W.loaded=true;
return s.canvas;
};
W.drawObjects=function(c,camX,camY,playerX,playerY,phase,t){
var depth=W.unproject(playerX,playerY);
var current=depth.u+depth.v;
var visible=[];
for(var i=0;i<W.objects.length;i++){
var o=W.objects[i],x=o.screenX+(o.bmp.dx||0),y=o.screenY+(o.bmp.dy||0);
if(x>camX+1200||x+410<camX-100||y>camY+850||y+360<camY-120)continue;
visible.push(o);
}
for(var a=0;a<visible.length;a++){
var o=visible[a];
if(o.depth>current)break;
c.drawImage(o.bmp.image,Math.round(o.screenX+o.bmp.dx),Math.round(o.screenY+o.bmp.dy));
if(o.kind==="lamp")W.light(c,o.screenX,o.screenY-83,t);
}
if(phase==="back"){
W.drawPerson(c,playerX,playerY,t/165,1.05,M.explore&&M.explore.facing||"se");
for(var f=a;f<visible.length;f++){
var q=visible[f];
c.drawImage(q.bmp.image,Math.round(q.screenX+q.bmp.dx),Math.round(q.screenY+q.bmp.dy));
if(q.kind==="lamp")W.light(c,q.screenX,q.screenY-83,t);
}
}
};
W.light=function(c,x,y,t){
var r=38+Math.sin(t/380)*3;
var g=c.createRadialGradient(x,y,2,x,y,r);
g.addColorStop(0,"#ffe7b567");g.addColorStop(.2,"#e7a95b40");g.addColorStop(1,"#a1723300");
c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
};
M.WorldArt=W;
})(window.MQ);

