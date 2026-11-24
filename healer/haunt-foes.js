/* The cottage’s wandering nuisances. Source-native translucent sprites:
 * built once per enemy on transparent canvas, with no floor or backdrop. */
(function(root){
 'use strict';
 const foes=Object.freeze([
  Object.freeze({id:'cottage-wisp',name:'Floorboard Wisp',omen:'A blue wisp slips up between the floorboards.',victory:'The wisp curls into a thread of smoke and slips back through the boards.'}),
  Object.freeze({id:'cursed-hairball',name:'Cursed Hairball',omen:'Something Moth coughed up rolls uphill. It has eyes.',victory:'The hairball flops into a thoroughly ordinary knot of cat fur.'})
 ]);
 const known=id=>foes.find(x=>x.id===id);
 const pick=roll=>Number.isFinite(roll)&&roll>=0&&roll<.48?foes[roll<.24?0:1]:null;
 const path=(g,coords)=>{
  g.beginPath();g.moveTo(...coords[0]);
  for(const c of coords.slice(1))g.bezierCurveTo(...c);
  g.closePath();
 };
 function eye(g,x,y,r,color){
  const light=g.createRadialGradient(x,y,.1,x,y,r*2.7);
  light.addColorStop(0,color);light.addColorStop(.44,color);light.addColorStop(1,'#a0bbff00');
  g.fillStyle=light;g.beginPath();g.ellipse(x,y,r*2.7,r*1.9,0,0,Math.PI*2);g.fill();
  g.fillStyle='#e2edfc';g.beginPath();g.ellipse(x,y,r*.48,r*.49,0,0,Math.PI*2);g.fill();
 }
 function wisp(g){
  const cloak=g.createLinearGradient(30,28,150,162);
  cloak.addColorStop(0,'#87b3cfba');cloak.addColorStop(.37,'#375774e7');cloak.addColorStop(.67,'#15233dce');cloak.addColorStop(1,'#6ca5b818');
  path(g,[[78,13],[65,34,40,28,41,63],[22,97,49,115,29,146],[57,139,72,153,63,177],[94,151,128,169,145,119],[165,80,147,55,122,48],[105,43,91,29,78,13]]);
  g.fillStyle=cloak;g.fill();
  const face=g.createRadialGradient(93,80,8,93,80,46);
  face.addColorStop(0,'#0b1426ed');face.addColorStop(.48,'#142639d9');face.addColorStop(1,'#29445a00');
  g.fillStyle=face;g.fillRect(47,34,92,92);
  g.lineWidth=2;
  for(const [color,list] of [
   ['#86bfd781',[[57,112],[42,85,60,53,65,46],[76,32,80,38,79,54]]],
   ['#8acbd678',[[126,63],[146,80,133,111,123,120],[99,146,79,150,68,163]]],
   ['#588ea76b',[[34,142],[58,133,48,112,55,101],[61,89,72,98,71,108]]]
  ]){
   g.strokeStyle=color;g.beginPath();g.moveTo(...list[0]);for(const c of list.slice(1))g.bezierCurveTo(...c);g.stroke();
  }
  eye(g,83,77,5,'#97e4f9');eye(g,105,78,4.5,'#97e4f9');
 }
 function hairball(g){
  let seed=63821;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const core=g.createRadialGradient(74,86,8,91,108,69);
  core.addColorStop(0,'#80665f');core.addColorStop(.45,'#402f36');core.addColorStop(.79,'#241c29');core.addColorStop(1,'#0e102100');
  path(g,[[35,114],[19,79,52,58,72,65],[91,48,122,57,129,72],[157,81,164,119,147,138],[133,164,106,160,85,162],[63,168,31,147,35,114]]);
  g.fillStyle=core;g.fill();
  const palette=['#aa867062','#968077ae','#d0ad8e56','#594354ad','#1c1726c4','#77678483','#c39a874d'];
  for(let i=0;i<224;i++){
   const angle=rand()*Math.PI*2,k=Math.sqrt(rand());
   const x=91+57*k*Math.cos(angle),y=107+47*k*Math.sin(angle);
   const bend=4+10*rand(),side=rand()<.5?-1:1;
   g.beginPath();g.moveTo(x-bend,y+side*bend*.45);
   g.bezierCurveTo(x-2*bend,y-side*bend,x+bend,y-side*bend*1.7,x+bend*.8,y+side*bend*.62);
   g.lineWidth=.36+rand()*1.25;g.strokeStyle=palette[i%palette.length];g.stroke();
  }
  for(const [sx,sy,dx,dy] of [[47,75,-26,-17],[120,70,28,-25],[42,128,-23,15],[147,120,21,-6],[80,154,-3,25]]){
   g.beginPath();g.moveTo(sx,sy);g.quadraticCurveTo(sx+dx*.6,sy+dy*1.1,sx+dx,sy+dy);
   g.strokeStyle='#9a7d7b9c';g.lineWidth=1;g.stroke();
  }
  eye(g,75,106,5.5,'#d881dd');eye(g,108,106,5.5,'#d881dd');
 }
 function createSprite(id,make=()=>document.createElement('canvas')){
  if(!known(id))return null;
  const cv=make();cv.width=180;cv.height=186;
  const g=cv.getContext('2d');g.lineCap='round';
  if(id==='cottage-wisp')wisp(g);else hairball(g);
  return cv;
 }
 const api=Object.freeze({foes,known,pick,createSprite});
 if(typeof module==='object'&&module.exports)module.exports=api;else root.WillowmereHauntFoes=api;
})(globalThis);
