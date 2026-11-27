/* The only things that block feet are the visible stone/beam bases and the
 * actual base of the furniture. Each room traces its own nonrectangular floor.
 * There is no painted-floor overlay. All coordinates use the painted originals. */
(function(root){
 'use strict';
 const W=1024,H=1536;
 const xy=([x,y])=>({x,y});
 function room(name,art,spawn,bottom,points,rest,floor){
  // Convert the open-floor contour into one outside wall band. The two identical
  // bridge edges run away from the staircase into empty black space, never
  // across the room. Shared collision checks the actual boot ellipse, no padding.
  const [x]=floor[0],join=[x,H];
  const surround=[join,[0,H],[0,0],[W,0],[W,H],join,...floor,floor[0]];
  const layout={bounds:{left:0,top:0,right:W,bottom:H},feet:[16,8],solids:[{id:'painted-wall-and-fixture-bases',points:surround}],cutouts:[]};
  return Object.freeze({name,art,spawn:xy(spawn),bottom:xy(bottom),rest:xy(rest),points:points.map(([id,x,y])=>({id,x,y})),layout,floor});
 }
 const map=Object.freeze({
  glass:room('Glass room','./glass/scene-raster.json',[192,1147],[116,1141],[
   ['glass-note',544,684]
  ],[540,1000],[
   [75,1210],[66,1131],[122,1097],[178,1090],[222,1071],[232,1022],[253,980],
   [287,940],[294,896],[319,863],[365,838],[370,800],[403,764],[434,713],
   [428,669],[462,626],[513,625],[566,645],[611,632],[659,652],[680,699],
   [680,783],[684,851],[671,949],[645,1009],[623,1085],[619,1155],[626,1230],
   [656,1291],[712,1334],[672,1377],[636,1427],[553,1451],[474,1459],[391,1448],
   [314,1436],[240,1410],[169,1370],[121,1320],[96,1269]
  ]),
  attic:room('Workshop attic','./search-attic-compact-v2.svg',[527,1199],[526,1250],[
   ['stock',385,881],['moth',483,767],['shutters',499,642],['sky',572,792]
  ],[624,1072],[
   [527,1271],[480,1266],[460,1245],[434,1248],[427,1321],[168,1301],[161,1267],[192,1183],
   [214,1132],[249,1108],[265,1047],[322,998],[357,957],[364,817],[344,778],[327,702],
   [333,635],[383,604],[446,589],[529,585],[593,593],[634,609],[649,639],[618,667],
   [602,720],[597,813],[628,870],[672,914],[745,943],[724,972],[697,1005],[665,1080],
   [678,1149],[731,1182],[804,1209],[853,1218],[813,1285],[624,1306],[621,1251],[601,1242],[561,1269]
  ]),
  cellar:room('Workshop cellar','./search-cellar-compact-v2.svg',[441,1200],[442,1303],[
   ['flows',520,521],['gnawer',521,749],['drums',638,501],['sluice',297,501]
  ],[339,1056],[
   [441,1344],[360,1335],[352,1267],[297,1236],[231,1206],[195,1176],[251,1126],
   [278,1054],[276,1029],[348,994],[380,932],[386,866],[415,812],[420,682],
   [397,621],[338,576],[266,542],[211,505],[176,485],[221,487],[266,464],[329,436],
   [351,481],[421,488],[474,470],[536,475],[580,451],[642,466],[683,481],[707,506],
   [668,546],[638,588],[620,667],[625,725],[639,796],[658,838],[701,850],[725,952],
   [749,1026],[724,1070],[692,1115],[625,1156],[592,1200],[549,1237],[536,1318],[520,1338]
  ]),
  refuge:room('Hidden refuge','./search-refuge-compact-v2.svg',[506,1240],[504,1344],[
   ['latch',542,1136],['lift',603,902],['rescued',444,551]
  ],[540,1020],[
   [506,1376],[441,1357],[426,1310],[367,1302],[328,1275],[307,1243],[338,1218],[383,1196],[395,1150],
   [420,1127],[447,1092],[449,1049],[491,1028],[482,971],[458,929],[414,899],[383,851],
   [352,822],[348,770],[366,725],[386,671],[385,618],[366,578],[342,538],[303,499],
   [364,504],[436,504],[482,516],[535,535],[519,581],[493,631],[475,680],[454,727],[475,778],
   [497,812],[535,848],[587,863],[628,882],[672,892],[709,923],[729,944],[716,1000],
   [713,1037],[674,1055],[646,1097],[628,1135],[595,1190],[717,1197],[690,1241],
   [649,1282],[602,1297],[568,1312],[566,1357]
  ])
 });
 if(typeof module==='object'&&module.exports)module.exports=map;
 root.WillowmereSearchRooms=map;
})(typeof globalThis!=='undefined'?globalThis:this);
