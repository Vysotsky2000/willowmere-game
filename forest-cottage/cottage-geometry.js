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
 box('hearth-stone',42,813,189,869),
 // Flames and the iron grate are not a traversable patch of wooden floor.
 // Match the visible firebox footprint, separate from its taller mask.
 poly('hearth-firebox',[[43,615],[123,600],[159,638],[172,704],
  [180,770],[166,805],[43,812]]),
 // The chair is a solid object at floor level, not merely two thin rockers.
 // Its seat, arms and near legs occupy this angled footprint. A narrow
 // rocker-only solid let a hero stand with both feet inside the painted seat.
 poly('chair-floor-footprint',[[784,744],[837,717],[930,745],[952,815],[958,870],[933,906],[790,909],[745,875],[764,818]]),
 box('blue-bell-table-feet',67,1260,233,1320),box('right-cabinet-feet',853,1265,976,1355),
 box('west-coffer-base',45,523,189,561),box('top-scrolls-base',80,399,178,439),
 // The bottom timber wall is solid except for the arched threshold.
 box('southwall-left',43,1365,434,1497),box('southwall-right',607,1365,974,1497)
],cutouts:[
 poly('workbench',[[78,242],[411,240],[420,275],[416,446],[397,463],[90,466],[78,446]],468),
 poly('clock',[[427,39],[453,27],[525,27],[553,62],[556,372],[535,426],[437,425]],428),
 poly('covered-mirror',[[576,94],[610,74],[698,89],[740,126],[734,366],[715,413],[583,418]],421),
 poly('brass-bells-shelf',[[777,85],[964,85],[965,401],[784,406]],410),
 // Trace the copper hood, mantle scroll, iron grate and raised stone edge.
 // The old x=198 vertical side covered a tall strip of bare floor, erasing
 // half the hero whenever his shoulder approached the fireplace.
 poly('hearth',[[0,437],[61,411],[119,423],[145,448],[151,473],
  [141,501],[151,524],[166,548],[170,574],[165,594],
  [173,616],[165,640],[172,662],[181,694],[179,718],
  [168,739],[178,759],[184,789],[184,818],[174,841],
  [158,856],[126,868],[0,869]],872),
 // A rocking chair is mostly empty air: never refill the broad gap between
 // its spindles, arms and rockers with the original floor painting.
 // These shapes trace the painted pixels, not their combined bounding box.
 // In particular, the left arm is above the seat, and the far rocker curves
 // upward toward the wall; earlier outlines sampled bare planks instead.
 poly('rocking-chair',[[867,599],[871,592],[883,594],[910,600],[938,616],
  [953,631],[960,644],[958,656],[948,659],[930,639],
  [908,624],[891,615],[872,609],[865,611]],907),
 poly('rocking-chair-back-left',[[868,622],[876,625],[868,673],
  [864,713],[860,738],[853,735],[857,696]],907),
 poly('rocking-chair-back-right',[[947,644],[958,652],[957,715],
  [947,756],[935,784],[926,768],[942,718]],907),
 poly('rocking-chair-spindle-one',[[883,632],[890,634],[878,727],[870,729]],907),
 poly('rocking-chair-spindle-two',[[900,640],[907,646],[891,727],[884,726]],907),
 poly('rocking-chair-spindle-three',[[917,650],[924,657],[907,720],[900,717]],907),
 poly('rocking-chair-left-arm',[[790,700],[801,695],[825,691],
  [853,687],[862,690],[864,696],[850,699],
  [829,704],[805,712],[792,716],[787,709]],907),
 poly('rocking-chair-left-arm-post',[[799,708],[807,711],
  [808,751],[799,759],[795,747]],907),
 poly('rocking-chair-seat',[[821,747],[859,726],[902,735],
  [929,754],[925,785],[900,817],[870,839],
  [838,827],[817,792],[814,760]],907),
 poly('rocking-chair-seat-left-rail',[[796,746],[809,739],[827,736],
  [840,741],[840,752],[820,758],[800,760]],907),
 poly('rocking-chair-left-front-leg',[[809,760],[818,765],
  [800,804],[780,828],[772,834],[770,825],[794,782]],907),
 poly('rocking-chair-right-front-leg',[[911,780],[927,780],
  [934,840],[930,862],[921,870],[916,858]],907),
 // The rockers are two distinct thin curves with floor showing between them.
 // A single large rocking-chair-rockers polygon repainted empty floor under
 // the seat (and could cut off the hero's boots through that gap).
 poly('rocking-chair-left-rocker',[[744,806],[756,808],[774,819],
  [795,828],[818,826],[824,829],[817,836],[790,836],
  [767,829],[747,819],[741,812]],907),
 poly('rocking-chair-right-rocker',[[832,867],[842,862],[866,875],
  [897,876],[930,855],[956,826],[969,812],[973,819],
  [957,845],[930,870],[900,886],[870,888],[840,881]],907),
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
