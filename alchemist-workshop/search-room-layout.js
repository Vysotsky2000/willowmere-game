/* Feet stop against the room shell. All interactables are wall-mounted or sit
 * inside the same north-wall boundary; never paste the scene over the actor. */
(function(root){
 'use strict';
 const level=(name,art,points,rest,shell)=>{
  const bottom={x:512,y:1314};
  const polygon=(id,points)=>({id,points});
  // The photograph-compatible wall profiles below follow the visible base of
  // each wall. The South stair is the single exit; the art never doubles as a mask.
  const layout={bounds:{left:shell.left,top:shell.top,right:shell.right,bottom:shell.bottom},feet:[16,8],solids:[],cutouts:[]};
  if(shell.bench)layout.solids.push(polygon('north-fixtures',shell.bench));
  const np=points.map(([id,x,y])=>({id,x,y}));
  return Object.freeze({name,art,points:np,rest:{x:rest[0],y:rest[1]},layout,bottom,spawn:{x:512,y:1220}});
 };
 const map=Object.freeze({
  attic:level('Workshop attic','./search-attic.svg',[
   ['stock',228,424],['moth',552,758],['shutters',545,431],['sky',859,424]
  ],[828,592],{left:52,top:371,right:971,bottom:1370}),
  cellar:level('Workshop cellar','./search-cellar.svg',[
   ['flows',514,404],['gnawer',706,738],['drums',823,411],['sluice',280,414]
  ],[178,588],{left:52,top:350,right:972,bottom:1374}),
  refuge:level('Hidden refuge','./search-refuge.svg',[
   ['latch',505,1062],['lift',710,645],['rescued',754,413]
  ],[198,408],{left:102,top:352,right:971,bottom:1406})
 });
 if(typeof module==='object'&&module.exports)module.exports=map;
 root.WillowmereSearchRooms=map;
})(typeof globalThis!=='undefined'?globalThis:this);
