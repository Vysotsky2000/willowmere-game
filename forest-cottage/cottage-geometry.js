// Hand-traced in the 1024×1536 painted cottage. Furniture only blocks its
// small floor footprint; tall silhouettes pass OVER the hero when behind them.
// None of these shapes contain the surrounding floor or a rectangular crop.
(function(root){'use strict';
const poly=(id,points,depth)=>({id,points,...(depth===undefined?{}:{depth})});
const box=(id,x1,y1,x2,y2,depth)=>poly(id,[[x1,y1],[x2,y1],[x2,y2],[x1,y2]],depth);
root.WillowmereCottageGeometry={bounds:{left:43,top:235,right:974,bottom:1497},feet:[19,10],
solids:[
 box('workbench-feet',102,431,410,464),box('clock-base',442,377,541,427),
 box('mirror-feet',582,382,715,419),box('bells-shelf-base',790,364,955,411),
 box('hearth-stone',42,813,189,869),box('chair-rockers',797,846,950,906),
 box('blue-bell-table-feet',67,1260,233,1320),box('right-cabinet-feet',853,1265,976,1355),
 box('west-coffer-base',45,523,189,561),box('top-scrolls-base',80,399,178,439),
 // The bottom timber wall is solid except for the arched threshold.
 box('southwall-left',43,1365,434,1497),box('southwall-right',607,1365,974,1497)
],cutouts:[
 poly('workbench',[[78,242],[411,240],[420,275],[416,446],[397,463],[90,466],[78,446]],468),
 poly('clock',[[427,39],[453,27],[525,27],[553,62],[556,372],[535,426],[437,425]],428),
 poly('covered-mirror',[[576,94],[610,74],[698,89],[740,126],[734,366],[715,413],[583,418]],421),
 poly('brass-bells-shelf',[[777,85],[964,85],[965,401],[784,406]],410),
 poly('hearth',[[0,437],[61,411],[148,431],[198,467],[198,844],[159,871],[0,869]],872),
 poly('rocking-chair',[[787,552],[865,542],[927,587],[959,678],[954,851],[930,904],[798,905],[780,849]],906),
 poly('blue-handbell-table',[[62,1041],[200,1045],[234,1090],[230,1290],[209,1323],[68,1324],[56,1280]],1326),
 poly('right-cabinet',[[854,1011],[974,1010],[1008,1085],[1012,1286],[991,1359],[854,1341]],1362)
]};
if(typeof module!=='undefined'&&module.exports)module.exports=root.WillowmereCottageGeometry;
})(typeof window!=='undefined'?window:globalThis);
