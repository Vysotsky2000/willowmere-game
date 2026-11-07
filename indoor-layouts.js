/* Hand-traced geometry in ORIGINAL painted-image pixels. All visible timber
 * partitions and hanging fixtures are visual cutouts only; the hero's boots
 * collide with actual furniture bases, never the shadows or tall decoration. */
(function(root){
 'use strict';
 const polygon=(id,points,depth)=>({id,points,...(depth===undefined?{}:{depth})});
 const box=(id,a,b,c,d)=>polygon(id,[[a,b],[c,b],[c,d],[a,d]]);
 const tavern={
  // The bottom timber and door are FOREGROUND, not an invisible floor edge.
  // Feet may continue down the threshold and disappear behind that masonry.
  bounds:{left:72,top:82,right:953,bottom:1519},feet:[19,10],
  solids:[
   // Only the LAST rows of pixels occupied by real feet/bases stop movement.
   // Everything higher is handled by a separate full-object foreground mask.
   polygon('fireplace-base',[[80,498],[124,518],[171,511],[205,495],[203,533],[168,549],[87,550]]),
   polygon('upper-barrel-base',[[181,232],[205,246],[249,238],[264,239],[264,265],[183,267]]),
   polygon('small-barrel-base',[[269,237],[325,237],[331,262],[267,264]]),
   polygon('back-counter-base',[[557,383],[993,388],[997,419],[560,422]]),
   polygon('bar-stool-left-feet',[[638,493],[686,493],[692,532],[638,532]]),
   polygon('bar-stool-middle-feet',[[757,492],[813,493],[813,529],[758,533]]),
   polygon('bar-stool-right-feet',[[866,490],[921,491],[925,530],[867,532]]),
   polygon('northwest-table-base',[[149,916],[289,917],[288,951],[148,950]]),
   polygon('northwest-bench-left-feet',[[88,903],[151,903],[153,937],[87,935]]),
   polygon('northwest-bench-right-feet',[[284,907],[338,907],[340,943],[281,941]]),
   polygon('northeast-table-base',[[651,916],[853,916],[854,952],[648,952]]),
   polygon('northeast-bench-left-feet',[[599,923],[663,921],[666,953],[597,956]]),
   polygon('northeast-bench-right-feet',[[848,916],[921,916],[919,949],[848,950]]),
   polygon('southwest-table-base',[[164,1266],[321,1265],[326,1306],[162,1307]]),
   polygon('southwest-bench-left-feet',[[107,1262],[174,1262],[176,1298],[106,1298]]),
   polygon('southwest-bench-right-feet',[[319,1267],[382,1267],[385,1297],[319,1300]]),
   polygon('round-table-base',[[714,1164],[853,1165],[859,1202],[714,1205]]),
   polygon('round-stool-left-feet',[[656,1153],[729,1153],[734,1185],[655,1187]]),
   polygon('round-stool-right-feet',[[850,1152],[915,1152],[917,1189],[850,1190]]),
   polygon('round-stool-bottom-feet',[[727,1228],[808,1227],[810,1261],[726,1263]]),
   polygon('entry-sacks-base',[[800,1365],[934,1366],[938,1403],[801,1402]]),
   polygon('entry-barrel-base',[[898,1357],[984,1357],[991,1403],[900,1402]]),
   polygon('door-post-left-base',[[382,1390],[426,1390],[428,1418],[381,1418]]),
   polygon('door-post-right-base',[[588,1390],[632,1390],[634,1418],[588,1418]]),
   polygon('firewood-basket-base',[[54,599],[135,598],[142,632],[52,634]])
  ],
  cutouts:[
   polygon('tavern-fireplace-stone',[[49,260],[85,238],[148,243],[207,294],[207,458],[177,514],[129,552],[88,553],[57,520],[42,443]],550),
   polygon('upper-barrels-full-silhouette',[[174,110],[223,106],[252,120],[272,164],[266,245],[244,267],[194,266],[174,243]],270),
   polygon('small-barrel-full-silhouette',[[264,161],[307,158],[331,175],[330,251],[312,270],[270,263]],271),
   polygon('firewood-basket-full-silhouette',[[51,525],[81,514],[112,520],[141,547],[145,599],[133,633],[55,634],[47,603]],636),
   polygon('bar-counter-front',[[558,273],[594,256],[967,253],[998,279],[998,396],[976,417],[564,421],[551,393]],420),
   polygon('stool-front-left',[[640,415],[679,410],[692,425],[693,500],[685,530],[637,530],[631,501]],530),
   polygon('stool-front-center',[[761,412],[802,407],[823,428],[814,517],[798,533],[765,529],[751,502]],533),
   polygon('stool-front-right',[[871,414],[908,407],[925,428],[922,516],[909,530],[875,525],[862,497]],530),
   polygon('nw-table-top',[[149,605],[272,603],[289,623],[289,925],[272,948],[164,946],[145,919]],951),
   polygon('nw-bench-left',[[96,660],[144,655],[155,669],[154,912],[141,933],[98,935],[85,913],[86,681]],940),
   polygon('nw-bench-right',[[283,665],[327,658],[340,682],[337,916],[321,937],[283,923]],940),
   polygon('ne-table-top',[[659,598],[827,597],[852,621],[852,916],[831,945],[665,944],[649,919]],948),
   polygon('ne-bench-left',[[607,670],[653,656],[665,677],[666,926],[648,951],[606,948],[596,924]],956),
   polygon('ne-bench-right',[[848,670],[902,661],[921,681],[919,921],[899,944],[855,940],[844,918]],948),
   polygon('sw-table-top',[[176,997],[306,995],[321,1019],[326,1275],[308,1300],[181,1300],[162,1274]],1305),
   polygon('sw-bench-left',[[116,1055],[163,1048],[176,1068],[176,1276],[159,1294],[115,1291],[106,1274]],1297),
   polygon('sw-bench-right',[[320,1056],[369,1047],[384,1075],[382,1276],[362,1294],[321,1289]],1297),
   polygon('round-table-top',[[751,1049],[810,1052],[842,1075],[862,1125],[846,1175],[812,1199],[754,1202],[713,1176],[704,1120],[719,1081]],1202),
   polygon('round-stools',[[660,1103],[707,1091],[733,1116],[734,1147],[710,1184],[666,1175],[650,1137]],1185),
   polygon('round-stool-right-full-silhouette',[[847,1102],[895,1106],[920,1130],[919,1168],[893,1193],[847,1173]],1194),
   polygon('round-stool-bottom-full-silhouette',[[731,1179],[795,1181],[812,1201],[811,1245],[793,1264],[734,1264],[722,1239]],1268),
   polygon('entry-sacks-full-silhouette',[[790,1339],[813,1318],[839,1302],[872,1301],[907,1324],[941,1371],[933,1407],[802,1409],[786,1377]],1412),
   polygon('entry-barrel-face',[[898,1230],[947,1224],[977,1250],[993,1330],[979,1385],[934,1397],[901,1379],[890,1318]],1398),
   polygon('front-timber-left',[[0,1355],[391,1354],[415,1358],[415,1536],[0,1536]],1536),
   polygon('front-timber-right',[[608,1354],[1024,1355],[1024,1536],[608,1536]],1536),
   // The arched door itself must cover the boots when the walker crosses its
   // sill. It was previously left as a hole between the two wall cutouts,
   // making the hero look as though he were standing on the door's surface.
   polygon('front-door-arch',[[407,1351],[417,1326],[444,1308],[475,1302],[549,1302],[578,1310],[606,1335],[616,1361],[616,1536],[407,1536]],1536),
   polygon('side-lantern-left',[[27,751],[41,747],[47,766],[66,778],[82,809],[81,855],[62,878],[36,866],[21,824]],878),
   polygon('side-lantern-right',[[945,749],[956,749],[963,773],[987,783],[1000,819],[996,850],[979,873],[954,865],[937,831]],874)
  ]
 };
 const healer={
  // The bottom of the room is a painted foreground wall, not an invisible
  // collision barrier. The hero can descend into its recessed doorway.
  bounds:{left:67,top:87,right:1055,bottom:1395},feet:[19,10],
  solids:[
   polygon('sickbed-feet',[[109,384],[231,386],[233,417],[109,418]]),
   polygon('sickbed-tray-feet',[[111,451],[242,452],[241,484],[111,483]]),
   polygon('bedside-stand-feet',[[234,289],[303,287],[307,318],[232,318]]),
   polygon('medicine-shelf-base',[[380,256],[540,256],[542,294],[378,293]]),
   polygon('herb-basket-base',[[323,286],[396,285],[399,311],[327,313]]),
   polygon('hearth-base',[[96,814],[145,835],[286,827],[323,805],[324,855],[288,873],[140,873],[95,859]]),
   polygon('hearth-stool-feet',[[268,897],[342,898],[345,934],[267,936]]),
   polygon('workbench-feet',[[707,690],[1024,689],[1025,732],[708,735]]),
   polygon('alchemy-shelf-base',[[911,658],[1063,656],[1064,695],[910,696]]),
   polygon('bench-stool-feet',[[779,770],[855,773],[858,808],[779,810]]),
   polygon('chair-broken-right-feet',[[744,1007],[884,1006],[890,1043],[747,1045]]),
   polygon('chair-broken-left-feet',[[296,1113],[439,1113],[441,1154],[295,1156]]),
   polygon('trunk-right-base',[[934,1118],[1061,1120],[1061,1167],[937,1167]]),
   polygon('timber-post-center-top-base',[[542,268],[589,268],[592,294],[541,297]]),
   polygon('timber-post-center-lower-base',[[540,517],[588,516],[593,544],[538,544]]),
   polygon('timber-post-left-end-base',[[401,752],[451,750],[454,783],[397,784]]),
   polygon('timber-post-right-end-base',[[701,588],[754,588],[756,615],[700,615]]),
   polygon('barricaded-door-base',[[738,208],[892,208],[894,241],[736,240]])
  ],
  cutouts:[
   // Right medicine alcove: the flat wall itself stays in the background;
   // shelves, timber and herbs are each extracted into true-alpha layers.
   // The separate LEFT fireplace masonry really belongs in the foreground
   // when the hero walks behind it, and gets its own isolated wall fragments.
   polygon('right-upper-beam',[[699,374],[1078,372],[1102,379],[1101,423],[1027,422],[1003,417],[824,421],[697,421]],711),
   polygon('right-support',[[695,378],[740,377],[750,395],[747,617],[738,631],[699,628]],634),
   polygon('right-wall-lantern',[[803,413],[817,411],[822,443],[834,456],[845,477],[843,507],[828,533],[808,532],[791,505],[791,470],[801,445]],535),
   polygon('hanging-dried-herbs',[[864,410],[881,417],[890,448],[896,425],[907,438],[918,473],[918,529],[911,553],[910,582],[897,602],[882,588],[873,551],[859,541],[856,481]],607),
   polygon('medicine-shelf-front',[[921,437],[1047,434],[1060,454],[1061,655],[1045,686],[920,682],[912,648],[914,465]],689),
   polygon('north-medicine-shelf-full-silhouette',[[380,89],[536,90],[541,274],[530,289],[380,288]],294),
   polygon('top-herb-basket-full-silhouette',[[319,208],[359,200],[391,224],[401,268],[393,309],[324,309],[313,265]],312),
   polygon('bedside-stand-full-silhouette',[[229,196],[279,192],[306,205],[310,303],[282,320],[234,312]],322),
   polygon('sickbed-tray-full-silhouette',[[112,394],[227,391],[242,412],[243,463],[229,480],[111,479]],483),
   polygon('stone-alcove-wall-face',[[742,419],[913,416],[916,627],[742,628]],711),
   // The stone fireplace alcove is a real *foreground wall* when the hero
   // stands behind its face. Formerly only the fireplace itself was extracted,
   // leaving the hero's boots visibly standing on the back stonework. Its
   // painted silhouette and top beam now have separate true-alpha fragments;
   // neither adds a collision barrier or covers wooden floor pixels.
   polygon('hearth-alcove-stone-wall',[[76,555],[400,555],[405,741],[383,753],[316,749],[309,636],[285,617],[242,610],[134,669],[74,676]],756),
   polygon('hearth-alcove-cap-beam',[[74,516],[399,516],[401,568],[80,568]],756),
   polygon('left-partition',[[17,521],[405,518],[432,518],[450,523],[449,562],[432,573],[404,567],[17,566]],577),
   polygon('left-partition-post',[[400,512],[438,509],[450,523],[445,739],[425,754],[400,742]],760),
   polygon('center-top-column',[[543,0],[580,0],[583,279],[545,281]],285),
   polygon('center-lower-column',[[545,365],[579,367],[589,533],[548,534]],540),
   polygon('hearth-front',[[106,637],[139,596],[260,587],[313,629],[318,822],[296,861],[136,868],[107,845],[94,792]],871),
   polygon('bed-blanket',[[110,181],[197,183],[223,206],[229,245],[232,376],[233,410],[124,416],[103,372],[106,218]],419),
   polygon('workbench-face',[[712,567],[986,565],[1017,575],[1028,684],[995,727],[729,726],[708,703]],732),
   polygon('workbench-stool-full-silhouette',[[775,707],[839,703],[860,735],[860,786],[843,807],[783,803],[771,784]],810),
   polygon('hearth-stool-full-silhouette',[[265,828],[317,826],[347,851],[350,911],[326,937],[267,929],[260,881]],940),
   polygon('broken-chair-right-full-silhouette',[[747,906],[800,905],[848,939],[886,970],[899,1020],[865,1046],[747,1011],[740,960]],1051),
   polygon('broken-chair-left-full-silhouette',[[313,1025],[369,1021],[412,1042],[441,1082],[444,1124],[380,1156],[323,1132],[291,1075]],1159),
   polygon('storage-trunk-full-silhouette',[[932,905],[986,888],[1065,936],[1065,1140],[1048,1170],[940,1168],[930,1118]],1175),
   polygon('wall-door-barricade',[[739,102],[765,85],[859,88],[885,104],[887,213],[741,217]],222),
   polygon('bottom-wall-left',[[0,1179],[464,1177],[480,1201],[483,1402],[0,1402]],1402),
   polygon('bottom-wall-right',[[648,1193],[662,1179],[1122,1178],[1122,1402],[643,1402]],1402),
   polygon('bottom-arched-door',[[473,1209],[478,1189],[503,1177],[539,1171],[592,1171],[634,1185],[653,1213],[653,1402],[476,1402]],1402)
  ],
  // All foreground fragments come directly from the painted room illustration.
  // No replacement board texture is necessary for this alcove.
 };
 const library={
  // Only the narrow strips where shelf feet and furniture actually touch
  // the FLOOR block the walker. All the rest is freely traversable behind
  // precisely clipped complete bookshelves, desktops, plants and decorations.
  bounds:{left:32,top:190,right:992,bottom:1519},feet:[18,10],
  solids:[
   polygon('northwest-bookcase-base',[[23,325],[219,325],[221,346],[20,347]]),
   polygon('northern-bookcase-base',[[213,326],[398,326],[400,350],[213,351]]),
   polygon('armillary-base',[[631,215],[677,213],[688,238],[626,239]]),
   polygon('archive-cabinet-base',[[825,230],[987,229],[987,257],[821,260]]),
   polygon('left-central-books-base',[[20,539],[428,536],[430,580],[18,580]]),
   polygon('right-central-books-base',[[596,539],[986,537],[988,579],[595,580]]),
   polygon('west-desk-feet',[[148,795],[374,795],[376,824],[146,828]]),
   polygon('west-chair-feet',[[242,849],[310,848],[313,884],[236,883]]),
   polygon('east-desk-feet',[[666,795],[877,794],[880,824],[663,829]]),
   polygon('east-chair-feet',[[745,850],[818,850],[821,886],[744,886]]),
   polygon('southwest-books-base',[[21,1163],[426,1162],[430,1212],[19,1214]]),
   polygon('southeast-books-base',[[601,1162],[987,1162],[990,1212],[599,1215]]),
   polygon('lower-left-stand-feet',[[43,1363],[153,1360],[184,1392],[149,1411],[43,1409]]),
   polygon('lower-right-lectern-feet',[[832,1366],[991,1363],[990,1411],[830,1410]]),
   polygon('lower-right-scrolls-base',[[932,1434],[991,1435],[991,1470],[932,1469]]),
   polygon('front-post-left-base',[[338,1480],[402,1479],[405,1511],[339,1511]]),
   polygon('front-post-right-base',[[617,1480],[681,1479],[681,1511],[617,1511]])
  ],
  cutouts:[
   polygon('northwest-bookcase-face',[[22,156],[207,155],[224,176],[225,340],[21,343]],347),
   polygon('northern-bookcase-face',[[208,180],[402,182],[401,345],[207,348]],348),
   polygon('archive-cabinet-face',[[821,64],[980,62],[992,251],[821,261]],267),
   polygon('left-central-books',[[23,350],[427,350],[427,571],[20,576]],580),
   polygon('right-central-books',[[595,351],[987,350],[991,570],[596,577]],580),
   polygon('west-desk-full-silhouette',[[136,649],[149,635],[367,637],[381,648],[381,805],[361,827],[149,826],[139,811]],834),
   polygon('west-chair-full-silhouette',[[238,782],[296,781],[318,807],[313,881],[233,884],[230,807]],888),
   polygon('east-desk-full-silhouette',[[659,682],[675,670],[872,671],[887,690],[884,817],[861,838],[667,834],[658,816]],840),
   polygon('east-chair-full-silhouette',[[747,779],[804,779],[825,809],[821,883],[738,886],[737,807]],889),
   polygon('southwest-books',[[19,953],[430,953],[432,1203],[21,1210]],1214),
   polygon('southeast-books',[[596,951],[989,949],[991,1205],[598,1211]],1216),
   // Vines are not obstacles: their thin irregular painted silhouettes simply
   // pass over the hero when he ducks behind leaves or roots.
   polygon('east-wall-roots',[[944,542],[983,553],[1009,575],[1008,601],[975,612],[956,645],[929,631],[909,646],[885,626],[848,640],[844,618],[873,601],[925,593]],651),
   polygon('lower-shelf-vine',[[741,948],[782,955],[793,983],[781,1005],[787,1029],[769,1059],[745,1066],[737,1034],[742,1003]],1070),
   polygon('top-left-vine',[[276,167],[317,162],[326,187],[316,205],[329,228],[305,247],[282,224],[287,202]],248),
   polygon('left-front-stand',[[36,1243],[181,1239],[193,1394],[43,1410]],1414),
   polygon('right-front-lectern',[[828,1232],[995,1236],[995,1414],[829,1409]],1419),
   polygon('front-timber-left',[[0,1434],[359,1434],[370,1536],[0,1536]],1536),
   polygon('front-timber-right',[[660,1434],[1024,1434],[1024,1536],[650,1536]],1536),
   polygon('front-arched-door',[[359,1436],[368,1398],[385,1363],[414,1342],[457,1330],[546,1330],[589,1349],[621,1376],[654,1422],[663,1536],[357,1536]],1536),
   polygon('north-lantern',[[584,21],[610,20],[620,114],[584,120]],120)
  ]
 };
 const layouts={healer,tavern,library};
 root.WillowmereIndoorLayouts=layouts;
 if(typeof module!=='undefined'&&module.exports)module.exports=layouts;
})(typeof window!=='undefined'?window:globalThis);
