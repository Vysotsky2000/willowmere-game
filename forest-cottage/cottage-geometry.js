// Hand-traced in the 1024×1536 original cottage. Solid feet and plinths are
// independent from the tall furniture art. Do not use a tabletop, chair back,
// or fireplace's upright projection as a ground barrier.
(function(root){'use strict';
const poly=(id,points,depth)=>({id,points,...(depth===undefined?{}:{depth})});
const box=(id,x1,y1,x2,y2,depth)=>poly(id,[[x1,y1],[x2,y1],[x2,y2],[x1,y2]],depth);
root.WillowmereCottageGeometry={bounds:{left:43,top:235,right:974,bottom:1497},feet:[19,10],
solids:[
 // Ground meets the north architecture below the clock and covered mirror,
 // and bends farther into the room under the diagonal eastern shelf.
 poly('north-wall-base',[[43,235],[974,235],[974,490],[903,474],[817,449],[780,443],[738,434],[708,416],[576,413],[507,409],[419,421],[351,430],[238,426],[153,427],[107,452],[43,473]]),
 poly('west-wall-base',[[43,365],[58,365],[57,494],[49,571],[54,642],[54,806],[55,923],[57,1008],[60,1126],[60,1248],[51,1386],[43,1391]]),
 poly('east-wall-base',[[961,422],[974,422],[974,1402],[961,1391],[959,1305],[964,1251],[961,1138],[963,1045],[963,964],[964,882],[967,793],[965,709],[962,610],[960,519]]),
 poly('workbench-feet',[[104,428],[380,426],[410,431],[412,467],[382,474],[343,471],[309,469],[131,472],[117,481],[106,477]]),
 poly('workbench-stool-feet',[[185,502],[207,498],[242,508],[271,509],[285,531],[275,541],[246,532],[214,536],[178,535]]),
 poly('clock-base',[[447,401],[538,399],[545,423],[532,431],[440,428]]),
 poly('mirror-feet',[[586,393],[697,397],[715,407],[707,431],[691,436],[603,431],[579,427]]),
 poly('bells-shelf-base',[[808,450],[860,455],[915,470],[965,489],[965,512],[947,514],[909,497],[852,479],[808,477]]),
 // The actual stones turn forward on the right of the grate. They allow an
 // approach along the planks north/east of the fire, but not onto its plinth.
 poly('hearth-stone',[[43,781],[71,788],[100,776],[124,760],[143,734],[150,715],[164,703],[179,713],[189,737],[192,763],[190,794],[181,820],[166,840],[146,856],[124,866],[91,875],[57,872],[43,862]]),
 poly('coal-scuttle-foot',[[53,891],[67,884],[91,886],[102,896],[105,913],[92,925],[67,924],[53,914]]),
 // The front and rear rocker contacts share one floor footprint. The much
 // taller spindles, arm tops and back remain visual, not physical, shapes.
 poly('chair-floor-footprint',[[747,805],[765,806],[795,809],[819,798],[839,781],[879,766],[911,758],[945,777],[964,805],[970,829],[955,851],[929,874],[900,884],[864,890],[839,884],[818,873],[794,854],[759,837],[742,819]]),
 poly('blue-bell-table-feet',[[48,1206],[87,1200],[157,1201],[186,1217],[194,1242],[191,1267],[177,1274],[157,1264],[74,1262],[62,1270],[45,1266]]),
 poly('right-cabinet-feet',[[849,1207],[877,1206],[938,1214],[972,1227],[981,1247],[969,1269],[951,1273],[862,1262],[851,1247]]),
 poly('west-coffer-base',[[48,517],[90,516],[132,522],[150,541],[141,553],[46,553]]),
 poly('top-scrolls-base',[[77,414],[93,410],[123,415],[145,431],[150,448],[130,462],[88,459],[76,444]]),
 // Floor joins the southern facade on both sides of the recessed stone
 // threshold. Leave the center stone path open to the original exit trigger.
 poly('southwall-left',[[43,1414],[132,1419],[250,1418],[363,1420],[415,1417],[449,1412],[445,1497],[43,1497]]),
 poly('southwall-right',[[579,1413],[611,1418],[650,1419],[739,1418],[857,1421],[974,1416],[974,1497],[580,1497],[574,1440]])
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
