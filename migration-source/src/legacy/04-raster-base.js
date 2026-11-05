

(function(M){
"use strict";
/* Raster-only painted world: everything is drawn into an offscreen canvas, then
   rendered as a bitmap. No SVG maps or vector asset dependencies. */
var W=M.WorldArt={width:1780,height:1160};
var POIS=[
{id:"tavern",name:"The Old Stag",x:450,y:327,w:320,h:230,entryX:655,entryY:590},
{id:"smith",name:"Blacksmith",x:1153,y:210,w:308,h:225,entryX:1200,entryY:475},
{id:"alchemist",name:"Alchemist",x:1148,y:830,w:270,h:210,entryX:1210,entryY:798},
{id:"stable",name:"Stables",x:235,y:807,w:318,h:210,entryX:581,entryY:870},
{id:"board",name:"Notice board",x:924,y:609,w:80,h:80,entryX:946,entryY:710},
{id:"tower",name:"Ruined tower",x:746,y:64,w:233,h:200,entryX:850,entryY:310},
{id:"bridge",name:"River bridge",x:1400,y:558,w:220,h:140,entryX:1320,entryY:647},
{id:"forest",name:"Forest trail",x:69,y:503,w:225,h:190,entryX:326,entryY:660}
];
W.pois=POIS;
W.blockers=[
{x:448,y:315,w:315,h:235},{x:1156,y:202,w:313,h:236},
{x:1130,y:822,w:295,h:225},{x:235,y:800,w:320,h:220},
{x:745,y:54,w:240,h:220},
{x:1460,y:0,w:320,h:547},{x:1460,y:720,w:320,h:440}
];
W.canWalk=function(x,y){
if(x<48||y<48||x>1735||y>1110)return false;
for(var i=0;i<W.blockers.length;i++){
var b=W.blockers[i];if(x>b.x-13&&x<b.x+b.w+13&&y>b.y-13&&y<b.y+b.h+13)return false;
}
return true;
};
var c,ctx,R;
function random(seed){var n=seed>>>0;return function(){n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};}
function color(c){ctx.fillStyle=c;}
function rect(x,y,w,h,col){ctx.fillStyle=col;ctx.fillRect(x,y,w,h);}
function ellipse(x,y,rx,ry,col){ctx.fillStyle=col;ctx.beginPath();ctx.ellipse(x,y,Math.max(rx,1),Math.max(ry,1),0,0,Math.PI*2);ctx.fill();}
function gradient(x,y,r,stops){
var g=ctx.createRadialGradient(x,y,0,x,y,r);
stops.forEach(function(e){g.addColorStop(e[0],e[1]);});return g;
}
function line(x,y,x2,y2,col,width){ctx.strokeStyle=col;ctx.lineWidth=width||2;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x2,y2);ctx.stroke();}
function poly(points,fill,stroke,w){
ctx.beginPath();ctx.moveTo(points[0][0],points[0][1]);for(var i=1;i<points.length;i++)ctx.lineTo(points[i][0],points[i][1]);ctx.closePath();
ctx.fillStyle=fill;ctx.fill();
if(stroke){ctx.lineWidth=w||2;ctx.strokeStyle=stroke;ctx.stroke();}
}
function fillNoise(x,y,w,h,shades,density,size){
for(var i=0;i<density;i++){
var xx=x+R()*w,yy=y+R()*h,sz=(R()*.85+.15)*size;
rect(xx,yy,sz,Math.max(1,sz*.65),shades[Math.floor(R()*shades.length)]);
}
}
function grass(){
rect(0,0,W.width,W.height,"#293d34");
var earth=ctx.createLinearGradient(0,0,1650,1160);
earth.addColorStop(0,"#33493c");earth.addColorStop(.45,"#394838");earth.addColorStop(1,"#263f38");
ctx.fillStyle=earth;ctx.fillRect(0,0,W.width,W.height);
for(var i=0;i<640;i++){
var x=R()*W.width,y=R()*W.height;
ellipse(x,y,5+R()*38,2+R()*14,R()>.45?"#34523c":"#314533");
}
fillNoise(0,0,W.width,W.height,["#43533a","#243a30","#58654a","#576044","#273f32","#5e6343"],32000,3.5);
}
function cobbles(x,y,w,h){
rect(x,y,w,h,"#625c4e");
for(var yy=y;yy<y+h;yy+=15){
for(var xx=x;xx<x+w;xx+=23){
var stagger=(Math.floor((yy-y)/15)%2)*11;
var px=xx+stagger+R()*3,py=yy+R()*3;
var ww=17+R()*6,hh=10+R()*3;
rect(px,py,ww,hh,["#777061","#706957","#88816c","#605b50","#918771"][Math.floor(R()*5)]);
rect(px+2,py+2,ww-4,1,"#b0a58a35");
if(R()>.65)rect(px+R()*ww,py+R()*hh,2,2,"#514a3b");
}
}
fillNoise(x,y,w,h,["#444f3c","#a1977c55","#3e4c3c","#aea48733"],Math.floor(w*h/75),2.4);
}
function paths(){
cobbles(710,0,230,400);
cobbles(590,365,720,370);
cobbles(0,581,650,160);
cobbles(1230,585,535,160);
cobbles(785,730,230,430);
cobbles(425,715,205,200);
cobbles(1180,705,175,185);
cobbles(840,243,125,158);
for(var i=0;i<800;i++){
var x=R()*W.width,y=R()*W.height;
if((x>665&&x<1320&&y>340&&y<785)||(x>710&&x<960&&y<430)){
if(R()>.5)rect(x,y,2+R()*5,1+R()*3,"#41534355");
}
}
}
function river(){
var g=ctx.createLinearGradient(1450,0,1725,0);g.addColorStop(0,"#293d39");g.addColorStop(.18,"#315c60");g.addColorStop(.68,"#285263");g.addColorStop(1,"#142f3b");
rect(1490,0,290,1160,g);
for(var i=0;i<3900;i++){
var x=1495+R()*285,y=R()*1160;
rect(x,y,4+R()*31,1+R()*2,
["#467a80aa","#83a4a066","#1f4156","#6f9c9d44","#193544"][Math.floor(R()*5)]);
}
for(var k=0;k<34;k++){
ellipse(1461,Math.floor(k*35+R()*13),12+R()*16,4+R()*13,"#45604a");
}
rect(1446,0,14,1160,"#3f5542");
rect(1462,0,6,1160,"#8a806245");
}
function tree(x,y,scale){
ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);
ellipse(7,33,60,23,"#172a26aa");
rect(-7,-15,15,57,"#5e422f");rect(3,-12,4,52,"#8a6341");
for(var layer=0;layer<4;layer++){
var yy=-95+layer*25,rr=46-layer*5;
ellipse(0,yy,rr,27+R()*9,["#1d382d","#294835","#34583c","#3d6042"][layer]);
}
for(var i=0;i<100;i++){
var yy=-90+R()*106,xx=(R()-.5)*85,dd=1+R()*6;
if((xx*xx/2000+(yy+45)*(yy+45)/4000)<1.4)
rect(xx,yy,dd,dd*.65,["#6e8050","#476b42","#254d39","#8b8550","#395942","#182f2e"][Math.floor(R()*6)]);
}
ctx.restore();
}
function flowers(x,y,w,h){
for(var i=0;i<Math.floor(w*h/100);i++){
var px=x+R()*w,py=y+R()*h;
rect(px,py,2,4,"#567748");
rect(px,py,3,3,["#cd714f","#d5af62","#967db3","#d2cf86","#cf9b9a"][Math.floor(R()*5)]);
}
}
function wood(x,y,w,h){
rect(x,y,w,h,"#745b46");
for(var n=0;n<w;n+=9)rect(x+n,y,2,h,"#41372e");
fillNoise(x,y,w,h,["#9b7855","#433b31","#b98a5f"],Math.floor(w*h/120),2);
}
function stoneWall(x,y,w,h){
rect(x-8,y+5,w+15,h+15,"#101f1fc0");
rect(x,y,w,h,"#717065");
for(var yy=y;yy<y+h;yy+=12){
for(var xx=x;xx<x+w;xx+=23){
rect(xx+R()*3,yy+R()*2,17+R()*3,8+R()*2,["#807f71","#5a625c","#9a9480","#77746b"][Math.floor(R()*4)]);
}
}
line(x,y+1,x+w,y+1,"#b9b29a",3);
}
function windowLight(x,y,w,h){
rect(x-3,y-4,w+6,h+8,"#3c332d");
rect(x,y,w,h,"#e8a75c");
rect(x+3,y+3,w-6,h-6,"#f3c77f");
line(x+w/2,y,x+w/2,y+h,"#473b31",4);
line(x,y+h/2,x+w,y+h/2,"#554837",3);
}
function roofShingles(x,y,w,h,shade){
var g=ctx.createLinearGradient(x,y,x+w,y+h);
g.addColorStop(0,shade==="blue"?"#374b59":"#70483f");
g.addColorStop(.45,shade==="blue"?"#33465c":"#563a37");
g.addColorStop(1,shade==="blue"?"#182e41":"#332f32");
rect(x,y,w,h,g);
for(var j=0;j<h;j+=12){
line(x,y+j,x+w,y+j,"#111e2550",2);
for(var i=(Math.floor(j/12)%2)*9;i<w;i+=18){
rect(x+i,y+j,2,5,"#8c7d6a55");
if(R()>.8)rect(x+i+5,y+j+4,7,2,"#c7b09230");
}
}
}
function house(o){
var x=o.x,y=o.y,w=o.w,h=o.h;
ellipse(x+w/2,y+h*.9,w*.6,60,"#152323ac");
rect(x+8,y+70,w-15,h-70,"#b19a74");
fillNoise(x+10,y+70,w-20,h-72,["#d0b99133","#7e775c","#ae9467","#514b3e"],Math.floor(w*h/190),4);
for(var n=25;n<w;n+=55){rect(x+n,y+82,8,h-95,"#514439");rect(x+n+3,y+83,2,h-97,"#ad8155");}
line(x+8,y+h-20,x+w-8,y+h-20,"#483c32",10);
windowLight(x+32,y+103,29,28);windowLight(x+w-66,y+103,29,28);
wood(x+w/2-22,y+h-52,46,52);
rect(x+w/2-14,y+h-49,31,40,"#302b2a");
rect(x+w/2+8,y+h-28,3,3,"#d7a563");
roofShingles(x-14,y+3,w+28,95,o.roof);
poly([[x-25,y+58],[x+w/2,y-39],[x+w+25,y+58]],o.roof==="blue"?"#43576b":"#745347","#292d32",8);
for(var j=0;j<250;j++){
var rx=x+(R()-.07)*(w+14),ry=y+R()*62;
if(ry>y+6+Math.abs(rx-(x+w/2))*.43)rect(rx,ry,2+R()*5,2,"#d6b78a22");
}
rect(x+w/2-8,y+55,14,31,"#292e2e");
windowLight(x+w/2-4,y+62,7,17);
ctx.font="bold 16px Georgia";ctx.textAlign="center";
rect(x+w/2-67,y+h-12,134,28,"#2f3328dd");
ctx.fillStyle="#e2c68b";ctx.fillText(o.label,x+w/2,y+h+8);
}
function watchTower(){
var x=760,y=77;
ellipse(x+102,y+196,128,45,"#111e1dc7");
rect(x+36,y+32,150,165,"#727569");
for(var j=0;j<155;j++){
var xx=x+40+R()*141,yy=y+34+R()*151;
rect(xx,yy,5+R()*14,3+R()*8,["#868578","#5f655e","#949082"][Math.floor(R()*3)]);
}
rect(x+60,y+111,32,57,"#1c292b");rect(x+137,y+111,31,57,"#1d2929");
for(var i=0;i<7;i++)stoneWall(x+25+i*27,y+7,23,28);
poly([[x+17,y+36],[x+108,y-22],[x+204,y+37],[x+108,y+64]],"#444b46","#272d2d",5);
ctx.font="bold 15px Georgia";ctx.fillStyle="#e3cea5";ctx.fillText("OLD TOWER",x+107,y+217);
}
function lamps(x,y){
ellipse(x+7,y+15,42,17,"#111d1a77");
rect(x-5,y-76,9,93,"#34302a");
rect(x-12,y-90,24,26,"#805b3a");
rect(x-10,y-86,20,20,"#f7b96b");
rect(x-4,y-83,9,14,"#fff3a9");
rect(x-16,y-96,32,8,"#302e2b");
}
function market(){
var x=670,y=395;
wood(x,y+70,181,15);
for(var i=0;i<5;i++)rect(x+i*37,y+20,8,65,"#6d4c36");
for(var j=0;j<6;j++){
poly([[x+j*31,y+18],[x+(j+1)*31,y+18],[x+(j+1)*31-6,y+69],[x+j*31-6,y+69]],j%2?"#d9ccb0":"#9f5548");
}
for(var k=0;k<25;k++){
var px=x+R()*170,py=y+65+R()*23;
ellipse(px,py,3+R()*4,3+R()*2,["#b57a36","#b24d38","#6f8541","#c8bd6c"][Math.floor(R()*4)]);
}
}
function squareWell(x,y){
ellipse(x+3,y+12,64,27,"#131c1d80");
ellipse(x,y,57,25,"#958e79");
ellipse(x,y-7,45,19,"#282f34");
ellipse(x,y-9,32,13,"#4d7273");
for(var i=0;i<20;i++){
var a=i*Math.PI/10;
rect(x+49*Math.cos(a),y-7+16*Math.sin(a),7,6,i%2?"#b9aa86":"#746e64");
}
rect(x-41,y-52,8,39,"#625342");rect(x+35,y-52,8,39,"#625342");
rect(x-42,y-54,87,8,"#755e42");
}
function board(x,y){
ellipse(x,y+17,41,13,"#15222077");
rect(x-31,y-57,6,75,"#6b4b35");
rect(x+25,y-57,6,75,"#6b4b35");
rect(x-42,y-74,85,67,"#50372b");
rect(x-35,y-69,69,53,"#b9a47a");
for(var i=0;i<6;i++){
var xx=x-25+R()*48,yy=y-58+R()*38;
rect(xx,yy,14+R()*20,2,"#564b3c");
}
ctx.font="bold 13px Georgia";ctx.fillStyle="#f1d5a5";ctx.textAlign="center";ctx.fillText("NOTICES",x,y-81);
}
function bridge(){
var x=1400,y=585;
rect(x-10,y-7,250,141,"#243b3a");
wood(x,y,244,115);
for(var i=0;i<11;i++)rect(x+i*23,y,5,113,"#9a7852");
line(x,y,x+240,y,"#b09b76",8);line(x,y+110,x+240,y+110,"#b09b76",8);
for(var j=0;j<8;j++){
rect(x+j*32,y-18,6,30,"#5b4332");rect(x+j*32,y+97,6,30,"#5b4332");
}
}
function villageDetails(){
market();squareWell(983,521);
board(965,664);
bridge();
stoneWall(619,742,450,17);
stoneWall(696,307,310,13);
stoneWall(1020,752,209,16);
wood(1061,524,62,12);
for(var i=0;i<26;i++){
var x=590+R()*580,y=315+R()*450;
if(R()>.5){rect(x,y,8,7,"#4f503c");rect(x+3,y-8,4,10,"#454b3c");}
}
flowers(480,520,160,60);flowers(1040,344,110,80);
for(var i=0;i<8;i++){var xx=650+i*31;rect(xx,785,5,21,"#564330");}
}
function forests(){
for(var i=0;i<85;i++){
var x=R()*1780,y=R()*1160;
var edge=x<255||x>1620||y<135||y>1040;
var clear=(x>430&&x<1500&&y>185&&y<980);
if(!edge||clear)continue;
if(x>1450&&x<1780)continue;
tree(x,y,.65+R()*.65);
}
for(var j=0;j<25;j++){
var xx=50+R()*390,yy=100+R()*950;
if(xx>220&&yy>770)continue;
tree(xx,yy,.5+R()*.6);
}
}
function lighting(){
var lights=[[735,435,95],[1148,474,125],[1233,811,105],[580,566,95],[909,556,90],[1368,682,85],[834,310,85]];
for(var i=0;i<lights.length;i++){
var p=lights[i];
ctx.fillStyle=gradient(p[0],p[1],p[2],[[0,"#ffc4722b"],[.4,"#e7a65514"],[1,"#ffa85d00"]]);
ctx.fillRect(p[0]-p[2],p[1]-p[2],p[2]*2,p[2]*2);
}
}
W.build=function(){
if(typeof document==="undefined"||!document.createElement)return null;
c=document.createElement("canvas");c.width=W.width;c.height=W.height;
ctx=c.getContext("2d");if(!ctx)return null;
R=random(98237);ctx.textBaseline="alphabetic";
grass();river();paths();forests();
house({x:452,y:319,w:303,h:224,roof:"red",label:"THE OLD STAG"});
house({x:1162,y:212,w:298,h:217,roof:"red",label:"BLACKSMITH"});
house({x:1142,y:833,w:269,h:203,roof:"blue",label:"ALCHEMIST"});
house({x:236,y:804,w:308,h:197,roof:"red",label:"STABLES"});
house({x:220,y:175,w:200,h:155,roof:"blue",label:"GRAIN STORE"});
house({x:1060,y:40,w:222,h:137,roof:"red",label:"OLD MILL"});
watchTower();villageDetails();
[[735,435],[1148,474],[1233,811],[580,566],[909,556],[1368,682],[834,310]].forEach(function(p){lamps(p[0],p[1]);});
lighting();
var shade=ctx.createLinearGradient(0,0,0,1160);shade.addColorStop(0,"#0c1f2938");shade.addColorStop(.6,"#00000000");shade.addColorStop(1,"#0a161e55");
ctx.fillStyle=shade;ctx.fillRect(0,0,W.width,W.height);
return c;
};
W.drawPerson=function(ct,x,y,step,scale){
scale=scale||2.5;
ct.save();ct.translate(Math.round(x),Math.round(y));ct.scale(scale,scale);
ct.fillStyle="#11191688";ct.beginPath();ct.ellipse(0,1,9,3,0,0,Math.PI*2);ct.fill();
var swing=Math.sin(step*9)*2;
rectPerson(-5,-10,4,10,"#35313b");rectPerson(1,-10+swing,4,10,"#373c4b");
rectPerson(-9,-21,19,13,"#583d48");
rectPerson(-13,-20,5,10,"#2f3941");rectPerson(8,-18,5,10,"#574232");
rectPerson(-4,-25,8,5,"#8c674f");rectPerson(-6,-36,12,12,"#d2a17a");
rectPerson(-7,-36,15,5,"#50372a");rectPerson(-8,-31,4,7,"#654531");
rectPerson(7,-19,3,15,"#a3adb2");rectPerson(4,-19,10,3,"#85643e");
rectPerson(-1,-29,2,2,"#362c28");rectPerson(4,-29,2,2,"#362c28");
ct.restore();
function rectPerson(px,py,w,h,c){ct.fillStyle=c;ct.fillRect(px,py,w,h);}
};
W.drawEnemy=function(ct,x,y,type,time){
ct.save();ct.translate(x,y);var wobble=Math.sin(time*5)*3;ct.translate(0,wobble);
ellipseLocal(0,19,24,7,"#071b1a66");
if(type==="slime"){
ellipseLocal(0,0,21,20,"#306f4e");ellipseLocal(-5,-3,16,17,"#6dc28b");
ellipseLocal(-6,-5,4,5,"#a6f0ac");
rectLocal(-10,0,4,4,"#19251c");rectLocal(7,0,4,4,"#19251c");
}else if(type==="beetle"){
ellipseLocal(0,0,22,17,"#303424");ellipseLocal(-5,-4,13,12,"#6c7439");
lineLocal(-14,-10,-21,-19,"#6f7453",3);lineLocal(13,-8,22,-17,"#6f7453",3);
for(var i=0;i<3;i++){lineLocal(-15,i*7-3,-24,i*8,"#495237",3);lineLocal(14,i*7-3,22,i*8,"#495237",3);}
}else if(type==="rat"){
ellipseLocal(0,0,22,14,"#635e4c");ellipseLocal(-15,-7,11,9,"#9d8f72");ellipseLocal(-22,-9,4,4,"#241f1e");
lineLocal(13,1,35,13,"#5f554c",4);
}else{
var armored=type==="knight"||type==="guardian",bandit=type==="bandit";
var coat=armored?"#6e777a":bandit?"#3c444a":"#476d44";
rectLocal(-13,-30,26,32,coat);rectLocal(-12,-4,9,21,"#3a3634");rectLocal(4,-4,9,21,"#353e3b");
rectLocal(-17,-27,8,24,coat);rectLocal(12,-27,7,24,coat);
rectLocal(-9,-47,18,21,armored?"#8b9190":bandit?"#aa8e72":"#6b9a6d");
rectLocal(-12,-49,24,6,armored?"#4e5c62":bandit?"#2d393b":"#354c32");
rectLocal(-6,-39,4,3,"#1d2424");rectLocal(5,-39,4,3,"#1d2424");
rectLocal(16,-22,4,29,"#b9b5a1");rectLocal(13,-22,12,4,"#6a4d33");
if(armored){rectLocal(-12,-29,24,6,"#9d9d92");rectLocal(-12,-14,24,4,"#aab3aa");}
}
ct.restore();
function ellipseLocal(a,b,rx,ry,fill){ct.fillStyle=fill;ct.beginPath();ct.ellipse(a,b,rx,ry,0,0,Math.PI*2);ct.fill();}
function rectLocal(a,b,w,h,fill){ct.fillStyle=fill;ct.fillRect(a,b,w,h);}
function lineLocal(a,b,x2,y2,fill,width){ct.strokeStyle=fill;ct.lineWidth=width;ct.beginPath();ct.moveTo(a,b);ct.lineTo(x2,y2);ct.stroke();}
};
})(window.MQ);

