/* Painted floor and the actual bases of the cabinets. The front parapet has
 * height: a walker can pass behind its upper rail, up to its masonry base. */
(function(root){
 'use strict';
 const floor=[
  [513,1460],[371,1460],[370,1418],[103,1418],[101,1263],
  [113,1216],[133,1127],[151,1034],[170,941],[188,843],[208,738],[221,649],[228,577],
  [216,575],[216,505],[220,416],[340,416],[349,495],[356,573],
  [382,580],[710,580],[719,568],[733,536],[846,536],[857,587],[870,660],
  [884,696],[875,705],[880,773],[893,833],[912,903],[928,983],[947,1100],
  [956,1192],[946,1258],[943,1418],[654,1418],[652,1460]
 ];
 // The doubled seam lies beyond the front threshold, outside reachable floor.
 const seam=[floor[0][0],1536];
 const outside=[seam,[0,1536],[0,0],[1024,0],[1024,1536],seam,...floor,floor[0]];
 const layout={bounds:{left:0,top:0,right:1024,bottom:1536},feet:[14,8],
  solids:[{id:'wall-and-furniture-bases',points:outside}],cutouts:[]};
 const point=(x,y)=>({x,y});
 const objects={
  spawn:point(548,1115),exit:point(512,1394),bench:point(518,615),
  attic:point(286,525),cellar:point(804,628),glass:point(875,865),
  catch1:point(656,955),catch2:point(365,750),
  thresholds:{attic:point(280,424),cellar:point(802,549),glass:point(943,844),exit:point(512,1456)},
  props:[
   {id:'mortar',x:234,y:799,label:'Inspect mortar',text:'Blue petals stain the stone.',art:'./chase-inspect-mortar.svg'},
   {id:'herbarium',x:184,y:1061,label:'Inspect herb book',text:'He pressed a fern beside its portrait.',art:'./chase-inspect-herbarium.svg'},
   {id:'alembic',x:622,y:616,label:'Inspect copper coil',text:'A purple drop trembles on the copper lip.',art:'./chase-inspect-alembic.svg'}
  ]
 };
 const api={layout,objects,floor};
 root.WillowmereWorkshopLayout=layout;root.WillowmereWorkshopObjects=objects;
 if(typeof module==='object'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
