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
 // A rocking chair is mostly empty air: never refill the broad gap between
 // its spindles, arms and rockers with the original floor painting.
 poly('rocking-chair',[[848,596],[865,583],[890,584],[924,604],[949,636],[955,664],[935,667],[910,631],[876,613],[853,622]],907),
 poly('rocking-chair-back-left',[[850,609],[868,620],[852,730],[834,743],[834,712]],907),
 poly('rocking-chair-back-right',[[932,643],[951,654],[951,760],[934,784],[922,762]],907),
 poly('rocking-chair-spindle-one',[[870,638],[879,639],[866,723],[858,733]],907),
 poly('rocking-chair-spindle-two',[[891,641],[899,646],[884,719],[874,723]],907),
 poly('rocking-chair-spindle-three',[[911,650],[920,659],[906,722],[897,715]],907),
 poly('rocking-chair-seat',[[795,739],[865,712],[930,739],[940,790],[929,833],[899,857],[836,834],[787,788]],907),
 poly('rocking-chair-front-arm',[[776,735],[807,727],[833,740],[839,764],[813,782],[778,772],[768,755]],907),
 poly('rocking-chair-front-leg',[[794,775],[812,781],[817,877],[802,889],[790,861]],907),
 poly('rocking-chair-rear-leg',[[923,784],[942,782],[946,860],[927,879],[916,860]],907),
 poly('rocking-chair-rockers',[[748,857],[768,863],[809,882],[872,892],[920,878],[960,854],[972,864],[953,889],[927,905],[867,909],[798,896],[753,874]],907),
 // The bell table has an open underside. Its tabletop, hanging cloth, legs
 // and shelf are separate silhouettes so a hero's boots remain visible there.
 poly('blue-handbell-table',[[42,1044],[197,1039],[227,1079],[229,1122],[204,1159],[62,1161],[35,1130]],1294),
 poly('blue-handbell-table-cloth',[[117,1113],[197,1116],[198,1191],[175,1224],[143,1208]],1294),
 poly('blue-handbell-table-left-leg',[[43,1124],[69,1132],[71,1274],[48,1292]],1294),
 poly('blue-handbell-table-right-leg',[[201,1128],[225,1129],[228,1266],[208,1293],[199,1270]],1294),
 poly('blue-handbell-table-shelf',[[73,1193],[202,1195],[204,1254],[75,1252]],1294),
 // The cabinet stops at its wooden feet. The old polygon extended another
 // 70px into bare floor and was cutting off nearby legs and torches.
 poly('right-cabinet',[[856,1052],[907,1038],[972,1046],[1001,1083],[1003,1143],[980,1165],[856,1157]],1288),
 poly('right-cabinet-front',[[857,1140],[919,1150],[927,1267],[904,1290],[856,1277]],1288),
 poly('right-cabinet-cloth',[[918,1124],[983,1117],[987,1260],[966,1290],[927,1276]],1288)
]};
if(typeof module!=='undefined'&&module.exports)module.exports=root.WillowmereCottageGeometry;
})(typeof window!=='undefined'?window:globalThis);
