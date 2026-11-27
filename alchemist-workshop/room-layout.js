/* Original 1024×1536 workshop: flat painted walls, one bench, closed exit.
 * Near-foot blocks are independent from decorative foreground silhouettes. */
(function(root){
 'use strict';
 const polygon=(id,points)=>({id,points});
 const layout={
  bounds:{left:43,top:275,right:981,bottom:1432},feet:[18,10],
  solids:[
    polygon('west-rear-pilaster',[[43,275],[136,275],[136,318],[43,318]]),
    polygon('east-rear-pilaster',[[889,275],[981,275],[981,318],[889,318]]),
    polygon('workbench-base',[[333,275],[690,275],[690,306],[679,329],[679,409],[345,411],[345,330],[333,305]]),
    polygon('glass-door-wall-base',[[865,785],[980,751],[981,775],[865,815]]),
    polygon('south-wall-base',[[43,1431],[345,1432],[404,1428],[622,1428],[680,1433],[981,1432],[981,1455],[43,1455]])
  ],cutouts:[]
 };
 const objects={bench:{x:512,y:433},exit:{x:512,y:1391},spawn:{x:512,y:564}};
 root.WillowmereWorkshopLayout=layout;root.WillowmereWorkshopObjects=objects;
 if(typeof module==='object'&&module.exports)module.exports={layout,objects};
})(typeof globalThis!=='undefined'?globalThis:this);
