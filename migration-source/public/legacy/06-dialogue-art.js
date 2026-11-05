

/* Fine-pixel raster NPC dialogue scenes; no emoji portraits or SVG illustrations. */
(function(M){
"use strict";
var I=M.Interiors={};
var no=()=>{};
function rand(seed){return function(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
function colorBlock(c,x,y,w,h,color){c.fillStyle=color;c.fillRect(x|0,y|0,Math.max(1,w|0),Math.max(1,h|0));}
function poly(c,pts,fill){c.beginPath();c.moveTo(pts[0][0],pts[0][1]);pts.slice(1).forEach(function(p){c.lineTo(p[0],p[1]);});c.closePath();c.fillStyle=fill;c.fill();}
function glow(c,x,y,r,color){
var g=c.createRadialGradient(x,y,1,x,y,r);
g.addColorStop(0,color);g.addColorStop(1,"#00000000");
c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
}
function sceneKind(name){
var n=(name||"").toLowerCase();
if(/mara|innkeeper|tavern/.test(n))return "tavern";
if(/smith|alden|forge/.test(n))return "smith";
if(/selene|alchem/.test(n))return "alchemist";
if(/stable/.test(n))return "stable";
if(/forest|bramble/.test(n))return "forest";
if(/tower/.test(n))return "tower";
if(/bridge/.test(n))return "bridge";
return "village";
}
function scene(c,kind){
var w=520,h=222,r=rand(28374+kind.length*73);
var wall=kind==="alchemist"?"#2b4647":kind==="tavern"?"#51493c":kind==="smith"?"#3a3834":"#383c36";
var stone=kind==="smith"||kind==="tower",outside=["forest","bridge","village","tower"].includes(kind);
colorBlock(c,0,0,w,h,"#1b292a");
var bg=c.createLinearGradient(0,0,0,h);
bg.addColorStop(0,outside?"#273e3b":wall);
bg.addColorStop(.6,outside?"#304a3d":"#4b4438");
bg.addColorStop(1,"#282b26");
c.fillStyle=bg;c.fillRect(0,0,w,h);
if(outside){
for(var i=0;i<185;i++){
var x=r()*w,y=r()*155;
colorBlock(c,x,y,1+r()*4,1+r()*2,["#536b51","#4a624b","#354f41","#667854","#283d38"][Math.floor(r()*5)]);
}
for(var p=0;p<14;p++){
var tx=r()*w;
colorBlock(c,tx,25+r()*60,6,145,"#3d3930");
for(var row=0;row<5;row++){
var yy=20+row*17+r()*14;
for(var leaf=0;leaf<36;leaf++){
var xx=tx+(r()-.5)*(45+row*11),ly=yy+(r()-.5)*19;
colorBlock(c,xx,ly,2+r()*6,1+r()*3,["#324e3c","#405b42","#536d49","#203c35","#667451"][Math.floor(r()*5)]);
}
}
}
poly(c,[[0,171],[520,152],[520,222],[0,222]],"#494638");
for(var a=0;a<900;a++){
var dx=r()*520,dy=171+r()*51;
colorBlock(c,dx,dy,2+r()*3,1,["#6e664d","#312f2a","#7f7559"][Math.floor(r()*3)]);
}
if(kind==="tower"){
for(var u=0;u<5;u++){colorBlock(c,365+u*25,35+r()*7,22,140,"#6e6b61");colorBlock(c,365+u*25,35,22,4,"#989486");}
}
if(kind==="bridge"){
for(var k=0;k<35;k++){var px=245+r()*250,py=140+r()*70;colorBlock(c,px,py,13+r()*17,1,"#608b8965");}
}
}else{
poly(c,[[0,135],[260,120],[520,138],[520,222],[0,222]],"#66533e");
for(var plank=0;plank<30;plank++){
var yy=134+plank*5;
colorBlock(c,0,yy,520,1,plank%2?"#8e745138":"#241f1b63");
for(var nail=0;nail<12;nail++)colorBlock(c,Math.floor(r()*520),yy+2,2,1,"#4e3c2f");
}
for(var post=0;post<9;post++){
var x=post*67;
colorBlock(c,x,0,8,138,"#332b27");
colorBlock(c,x+4,0,2,138,"#79634a");
}
for(var i=0;i<1200;i++){
var tx=r()*w,ty=r()*136;
colorBlock(c,tx,ty,1+r()*3,1+r()*2,["#685a45","#302f2a","#85745a","#4d5449"][Math.floor(r()*4)]);
}
colorBlock(c,0,128,w,7,"#292e29");
for(var beam=0;beam<7;beam++){
var bx=beam*90+15;
colorBlock(c,bx,0,4,138,"#42352b");
colorBlock(c,bx+2,0,2,138,"#856345");
}
function window(x,y,lit){
colorBlock(c,x-4,y-5,57,54,"#2a2c2c");
colorBlock(c,x,y,48,43,lit?"#e2ae68":"#5c6865");
colorBlock(c,x+4,y+4,39,34,lit?"#f4cb8a":"#6b8c84");
colorBlock(c,x+22,y,4,44,"#4c4033");
colorBlock(c,x,y+19,48,4,"#4b4037");
}
window(81,26,kind!=="alchemist");
window(382,17,kind!=="alchemist");
for(var shelf=0;shelf<2;shelf++){
colorBlock(c,235,23+shelf*44,116,7,"#3d342e");
for(var jar=0;jar<9;jar++){
var jx=240+jar*12,jy=2+shelf*45;
colorBlock(c,jx,jy,6+r()*4,18,["#b19364","#647a65","#b89066","#5f8481"][Math.floor(r()*4)]);
colorBlock(c,jx+2,jy+3,2,6,"#efe1a055");
}
}
if(kind==="tavern"){
colorBlock(c,18,26,82,110,"#433b33");
colorBlock(c,28,51,60,76,"#251f1b");
colorBlock(c,32,67,53,56,"#d27c42");
for(var f=0;f<135;f++){
var fx=40+r()*44,fy=71+r()*40;
colorBlock(c,fx,fy,1+r()*5,1+r()*10,["#ffcb6d","#e79d4c","#ba4e34","#ffe3a1"][Math.floor(r()*4)]);
}
glow(c,62,93,120,"#ec9c4b58");
}
if(kind==="smith"){
colorBlock(c,13,29,111,111,"#282928");
colorBlock(c,27,61,76,77,"#a24d2e");
for(var sm=0;sm<100;sm++){
colorBlock(c,30+r()*75,65+r()*60,2+r()*6,2+r()*8,["#ed9653","#e9bf6c","#c44d33","#6d372c"][Math.floor(r()*4)]);
}
glow(c,78,107,143,"#ff86455c");
}
if(kind==="alchemist"){
glow(c,327,78,130,"#63b69d3c");
for(var l=0;l<20;l++){
var bx=250+r()*150,by=60+r()*86;
colorBlock(c,bx,by,6+r()*7,6+r()*17,["#8bc3a7","#6c9da2","#476c7b","#b5b6a5"][Math.floor(r()*4)]);
}
}
if(kind==="stable"){
for(var h=0;h<20;h++){
var hx=r()*520,hy=150+r()*58;
colorBlock(c,hx,hy,8+r()*20,2,"#b29a67");
}
}
poly(c,[[135,170],[291,162],[325,185],[171,199]],"#332c26");
poly(c,[[139,165],[288,155],[319,177],[170,191]],"#806248");
for(var n=0;n<90;n++)colorBlock(c,150+r()*156,161+r()*24,2+r()*4,1,"#ae8561");
for(var m=0;m<10;m++){
var cx=180+m*11,cy=168+r()*11;
colorBlock(c,cx,cy,7,8,["#654e3c","#9e7e59","#a7a38b"][Math.floor(r()*3)]);
}
glow(c,460,96,97,"#f1b56e28");
}
for(var d=0;d<900;d++){
var x=r()*w,y=r()*h;
colorBlock(c,x,y,1+r()*2,1,["#0f18191c","#f8d39718","#37484124"][Math.floor(r()*3)]);
}
var vignette=c.createRadialGradient(w/2,h/2,65,w/2,h/2,310);
vignette.addColorStop(0,"#00000000");vignette.addColorStop(1,"#111c1bab");
c.fillStyle=vignette;c.fillRect(0,0,w,h);
}
function portrait(c,kind){
var r=rand(223+kind.length),skin="#b88f72",hair="#48372f",coat="#4d4740";
if(kind==="alchemist"){skin="#c3aa8d";hair="#4f4e4d";coat="#466966";}
if(kind==="smith"){skin="#a98668";hair="#6d6559";coat="#534738";}
if(kind==="stable"){skin="#ab8668";hair="#4e4033";coat="#5c5544";}
var w=72,h=86;
colorBlock(c,0,0,w,h,"#263b37");
for(var i=0;i<350;i++)colorBlock(c,r()*w,r()*h,1+r()*3,1,["#3b4d42","#5c624a","#1e3431"][Math.floor(r()*3)]);
colorBlock(c,10,61,52,25,coat);
colorBlock(c,15,52,44,16,coat);
colorBlock(c,19,29,35,37,skin);
colorBlock(c,17,21,39,15,hair);
for(var j=0;j<35;j++)colorBlock(c,18+r()*39,20+r()*17,1+r()*3,1+r()*3,["#84715b","#302c27","#68513e"][Math.floor(r()*3)]);
colorBlock(c,19,30,6,19,hair);
colorBlock(c,52,30,5,18,hair);
colorBlock(c,28,43,4,3,"#2f2725");
colorBlock(c,46,43,4,3,"#2f2725");
colorBlock(c,36,51,7,2,"#7e5a4a");
if(kind==="smith"||kind==="tavern"){
colorBlock(c,24,57,28,14,hair);
for(var y=0;y<15;y+=3)colorBlock(c,26+y/3,59+y,16,2,"#93785d");
}
colorBlock(c,12,70,48,4,"#ad855e");
}
I.decorate=function(name){
var d=M.$("dialog");
if(!d||typeof d.querySelector!=="function"||typeof document.createElement!=="function")return;
var row=d.querySelector(".npc-row");
if(!row||typeof d.insertBefore!=="function")return;
var type=sceneKind(name);
var wrapper=document.createElement("div");wrapper.className="dialog-scene";
var canvas=document.createElement("canvas");canvas.width=520;canvas.height=222;canvas.className="interior-art";
wrapper.appendChild(canvas);d.insertBefore(wrapper,row);wrapper.appendChild(row);
var ct=canvas.getContext("2d");if(ct){ct.imageSmoothingEnabled=false;scene(ct,type);}
var oldPortrait=row.querySelector(".portrait");
if(oldPortrait){
oldPortrait.textContent="";
var face=document.createElement("canvas");face.width=72;face.height=86;face.className="portrait-pixels";
var pt=face.getContext("2d");if(pt){pt.imageSmoothingEnabled=false;portrait(pt,type);}
oldPortrait.appendChild(face);
}
};
var base=M.speak;
M.speak=function(name,emoji,line,buttons,thought,picture){
base(name,emoji,line,buttons,thought,picture);
I.decorate(name);
};
})(window.MQ);

