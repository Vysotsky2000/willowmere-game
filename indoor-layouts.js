/* Hand-traced geometry in ORIGINAL painted-image pixels. All visible timber
 * partitions and hanging fixtures are visual cutouts only; the hero's boots
 * collide with actual furniture bases, never the shadows or tall decoration. */
(function(root){
 'use strict';
 const polygon=(id,points,depth)=>({id,points,...(depth===undefined?{}:{depth})});
 const box=(id,a,b,c,d)=>polygon(id,[[a,b],[c,b],[c,d],[a,d]]);
 const tavern={
  // The tavern's wall footings, tabletop projections, and collision traces
  // are separate. Keep the near side of the recessed exit accessible but
  // stop before crossing the closed timber door.
  bounds:{left:43,top:82,right:981,bottom:1519},feet:[19,10],
  solids:[
   polygon('north-wall-footing',[[43,82],[981,82],[981,224],[904,227],[864,239],[649,240],[610,226],[558,226],[528,215],[421,215],[384,227],[330,226],[179,224],[138,235],[43,240]]),
   polygon('west-wall-footing',[[43,233],[55,233],[54,485],[53,691],[55,930],[53,1112],[51,1367],[43,1381]]),
   polygon('east-wall-footing',[[977,222],[981,222],[981,1386],[970,1367],[973,1211],[969,1114],[972,928],[971,706],[975,488]]),
   polygon('southwall-west-footing',[[43,1361],[109,1363],[222,1360],[364,1360],[404,1356],[426,1365],[426,1519],[43,1519]]),
   polygon('southwall-east-footing',[[594,1367],[616,1359],[737,1360],[847,1361],[981,1360],[981,1519],[594,1519]]),
   polygon('tavern-closed-door-footing',[[426,1385],[594,1385],[594,1519],[426,1519]]),
   // The actual firebed and curved rock apron; never add the chimney height.
   polygon('fireplace-base',[[47,373],[91,383],[138,367],[190,353],[216,350],[237,365],[245,392],[249,430],[243,456],[227,484],[214,512],[203,533],[175,548],[150,556],[111,550],[88,533],[61,514],[48,486]]),
   polygon('upper-barrel-base',[[181,232],[205,246],[249,238],[264,239],[264,265],[183,267]]),
   polygon('small-barrel-base',[[269,237],[325,237],[331,262],[267,264]]),
   polygon('back-counter-base',[[568,257],[620,257],[635,284],[975,284],[977,409],[965,435],[594,436],[578,427],[574,396],[567,350],[561,317]]),
   polygon('bar-stool-left-feet',[[651,419],[682,418],[694,453],[701,477],[690,485],[648,485],[641,477],[644,451]]),
   polygon('bar-stool-middle-feet',[[766,417],[800,418],[807,443],[814,476],[805,485],[763,483],[753,475],[759,450]]),
   polygon('bar-stool-right-feet',[[881,417],[913,417],[920,442],[927,474],[917,484],[874,482],[865,474],[872,449]]),
   // Filled furniture footprints block every approach, not only a thin
   // stripe at the near legs. Distinct benches retain the real exterior gaps.
   polygon('northwest-table-base',[[155,640],[167,632],[263,633],[274,640],[278,883],[274,910],[273,947],[248,949],[239,934],[181,934],[177,948],[157,947],[152,913],[151,890]]),
   polygon('northwest-bench-left-feet',[[100,680],[137,677],[141,690],[141,886],[138,910],[135,930],[100,930],[96,912],[95,882]]),
   polygon('northwest-bench-right-feet',[[289,680],[327,676],[332,689],[336,876],[332,908],[333,924],[292,923],[289,908],[289,876]]),
   polygon('northeast-table-base',[[661,620],[674,608],[822,608],[833,617],[837,926],[832,954],[828,988],[801,989],[797,971],[705,971],[701,990],[676,990],[667,959],[665,934]]),
   polygon('northeast-bench-left-feet',[[603,663],[642,659],[647,674],[650,915],[645,936],[646,955],[606,956],[601,939],[599,913]]),
   polygon('northeast-bench-right-feet',[[849,664],[892,661],[896,676],[900,907],[895,932],[892,950],[851,949],[848,928],[847,909]]),
   polygon('southwest-table-base',[[181,998],[193,990],[298,990],[308,998],[313,1226],[308,1254],[307,1290],[284,1292],[278,1272],[213,1272],[209,1292],[189,1291],[182,1261],[178,1229]]),
   polygon('southwest-bench-left-feet',[[125,1031],[161,1027],[166,1041],[170,1232],[164,1258],[162,1277],[125,1278],[120,1260],[119,1237]]),
   polygon('southwest-bench-right-feet',[[323,1030],[361,1027],[368,1040],[372,1233],[367,1256],[367,1277],[326,1277],[322,1255],[321,1229]]),
   polygon('round-table-base',[[732,1103],[752,1078],[785,1066],[817,1069],[839,1088],[854,1120],[854,1148],[842,1172],[827,1192],[814,1211],[772,1216],[745,1200],[731,1174],[722,1148],[722,1124]]),
   polygon('round-stool-left-feet',[[667,1143],[690,1134],[709,1147],[717,1165],[715,1191],[705,1205],[672,1206],[664,1192],[659,1174]]),
   polygon('round-stool-right-feet',[[853,1177],[879,1169],[900,1183],[907,1201],[904,1220],[897,1236],[858,1238],[849,1222],[848,1196]]),
   polygon('round-stool-bottom-feet',[[730,1212],[751,1201],[773,1210],[782,1228],[780,1254],[769,1272],[730,1273],[720,1258],[719,1234]]),
   polygon('entry-sacks-base',[[808,1343],[820,1334],[850,1329],[870,1332],[891,1343],[898,1354],[880,1361],[826,1361],[803,1355]]),
   polygon('entry-barrel-base',[[886,1319],[904,1313],[945,1314],[963,1323],[970,1347],[955,1361],[908,1362],[891,1352]]),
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
  // The lower facade is a foreground projection; the traced south line
  // limits travel beneath it. Preserve the separate recessed door jambs.
  bounds:{left:67,top:87,right:1055,bottom:1395},feet:[19,10],
  solids:[
   polygon('west-stone-footing',[[67,87],[92,87],[88,228],[83,431],[82,639],[91,737],[88,873],[85,1025],[83,1176],[67,1202]]),
   // The north wall is continuous behind both rooms. The old eastern door
   // remains painted into it; there is no separate painted-door collider.
   polygon('northwest-back-wall',[[67,87],[596,87],[596,219],[575,238],[539,248],[447,246],[362,248],[270,245],[175,243],[119,245],[67,244]]),
   polygon('northeast-back-wall',[[596,87],[1055,87],[1055,222],[596,221]]),
   polygon('south-stone-footing',[[67,1317],[75,1317],[195,1321],[365,1329],[479,1325],[596,1323],[754,1337],[855,1336],[980,1320],[1055,1318],[1055,1395],[67,1395]]),
   polygon('entrance-west-jamb',[[480,1189],[492,1217],[486,1395],[480,1395],[486,1219],[474,1192]]),
   polygon('entrance-east-jamb',[[636,1195],[642,1196],[640,1221],[639,1395],[633,1395],[634,1220]]),
   polygon('entrance-landing-end',[[486,1274],[633,1274],[633,1395],[486,1395]]),
   polygon('sickbed-feet',[[109,384],[231,386],[233,417],[109,418]]),
   polygon('sickbed-tray-feet',[[111,451],[242,452],[241,484],[111,483]]),
   polygon('bedside-stand-feet',[[234,289],[303,287],[307,318],[232,318]]),
   polygon('medicine-shelf-base',[[380,256],[540,256],[542,294],[378,293]]),
   polygon('herb-basket-base',[[327,278],[339,273],[374,274],[387,282],[388,291],[376,302],[341,303],[328,293]]),
   polygon('west-floor-plant-base',[[88,1094],[101,1084],[128,1088],[145,1097],[146,1116],[131,1129],[99,1128],[86,1111]]),
   polygon('under-bench-plant-base',[[886,744],[904,738],[925,741],[942,748],[943,760],[924,768],[894,768],[887,758]]),
   // The masonry plinth extends into the firebed, not just across the last
   // stone row. Do not use the upper fireplace painting as a footprint.
   polygon('hearth-base',[[96,776],[128,764],[153,754],[196,754],[248,748],[283,742],[304,753],[323,805],[324,855],[288,873],[140,873],[95,859]]),
   // The approach continues under the projected beam to the traced rear of
   // the firebox. Its solid stone remains connected to the left wall.
   polygon('hearth-closed-rear',[[74,721],[91,718],[131,715],[229,716],[288,721],[319,721],[396,726],[411,727],[412,747],[392,753],[316,755],[301,757],[283,746],[247,751],[194,756],[151,757],[126,768],[96,780],[79,786]]),
   polygon('hearth-stone-return-base',[[309,751],[332,752],[358,752],[381,751],[402,751],[402,758],[373,759],[339,758],[316,756]]),
   polygon('hearth-side-timber-footing',[[410,559],[437,554],[441,601],[438,661],[442,702],[440,755],[413,760],[411,703],[414,654],[410,607]]),
   polygon('hearth-stool-feet',[[268,897],[342,898],[345,934],[267,936]]),
   // This bench adjoins the alcove. Fill the non-walkable gap behind it
   // up to masonry, but follow its feet at the front and leave the aisle open.
   polygon('workbench-closed-rear-and-base',[[731,575],[795,576],[914,575],[1027,575],[1026,653],[985,669],[971,705],[974,751],[963,760],[755,761],[742,752],[727,712]]),
   // The little wooden foot on the west edge projects past the main base.
   // Block its floor contact only, not the tall timber by the alcove.
   polygon('workbench-west-foot',[[716,705],[727,706],[732,714],[740,726],[734,732],[719,731],[711,726],[711,714]]),
   polygon('east-alcove-stone-footing',[[738,552],[791,548],[829,551],[875,550],[921,554],[964,551],[1045,548],[1047,583],[969,585],[923,592],[872,588],[829,588],[790,582],[739,590]]),
   polygon('alchemy-shelf-base',[[911,658],[1063,656],[1064,695],[910,696]]),
   polygon('table-side-jug',[[983,697],[1006,689],[1033,700],[1046,727],[1050,748],[1041,769],[1023,772],[986,766],[982,739]]),
   polygon('bench-stool-feet',[[779,770],[855,773],[858,808],[779,810]]),
   polygon('chair-broken-right-feet',[[744,1007],[884,1006],[890,1043],[747,1045]]),
   polygon('chair-broken-left-feet',[[296,1113],[439,1113],[441,1154],[295,1156]]),
   polygon('trunk-right-base',[[934,1118],[1061,1120],[1061,1167],[937,1167]]),
   polygon('trunk-right-body',[[927,910],[942,892],[956,883],[970,873],[991,880],[1015,886],[1055,891],[1055,1131],[967,1125],[965,1085],[959,1046],[932,1054]]),
   // The painted eastern stone footing protrudes into the narrow strip
   // alongside the trunk. Keep the remaining planks open on its west side.
   polygon('east-stone-footing',[[1040,87],[1040,231],[1036,373],[1039,502],[1041,637],[1037,744],[1034,811],[1031,886],[1029,946],[1027,1021],[1028,1090],[1035,1149],[1034,1180],[1055,1183],[1055,87]]),
   polygon('timber-post-center-top-base',[[542,268],[589,268],[592,294],[541,297]]),
   polygon('north-timber-center-divider',[[549,87],[578,87],[578,167],[579,227],[580,281],[548,291],[548,219],[547,167]]),
   // Connect the isolated post feet along the visible narrow dividing timber.
   // The aisle around its southern tip remains open from both rooms.
   polygon('timber-center-divider',[[549,286],[579,286],[581,373],[585,382],[586,422],[581,433],[583,519],[584,531],[549,532],[548,520],[547,432],[543,422],[542,389],[547,375],[549,316]]),
   polygon('timber-post-center-lower-base',[[540,517],[588,516],[593,544],[538,544]]),
   polygon('timber-post-left-end-base',[[401,752],[451,750],[454,783],[397,784]]),
   polygon('timber-post-right-end-base',[[701,588],[754,588],[756,615],[700,615]])
  ],
  cutouts:[
   // Both the right stone alcove and left fireplace masonry are solid
   // foreground walls where they overlap a hero. Their actual wall pixels
   // are masked separately from the shelves, lanterns and supporting timber.
   polygon('right-upper-beam',[[699,374],[1078,372],[1102,379],[1101,423],[1027,422],[1003,417],[824,421],[697,421]],711),
   polygon('right-support',[[695,378],[740,377],[750,395],[747,617],[738,631],[699,628]],634),
   polygon('right-wall-lantern',[[803,413],[817,411],[822,443],[834,456],[845,477],[843,507],[828,533],[808,532],[791,505],[791,470],[801,445]],711),
   polygon('hanging-dried-herbs',[[864,410],[881,417],[890,448],[896,425],[907,438],[918,473],[918,529],[911,553],[910,582],[897,602],[882,588],[873,551],[859,541],[856,481]],711),
   polygon('medicine-shelf-front',[[921,437],[1047,434],[1060,454],[1061,655],[1045,686],[920,682],[912,648],[914,465]],689),
   polygon('north-medicine-shelf-full-silhouette',[[380,89],[536,90],[541,274],[530,289],[380,288]],294),
   polygon('top-herb-basket-full-silhouette',[[319,208],[359,200],[391,224],[401,268],[393,309],[324,309],[313,265]],312),
   polygon('bedside-stand-full-silhouette',[[229,196],[279,192],[306,205],[310,303],[282,320],[234,312]],322),
   polygon('sickbed-tray-full-silhouette',[[112,394],[227,391],[242,412],[243,463],[229,480],[111,479]],483),
   polygon('stone-alcove-wall-face',[[742,419],[919,416],[921,646],[742,646]],711),
   // The stone fireplace alcove is a real *foreground wall* when the hero
   // stands behind its face. Formerly only the fireplace itself was extracted,
   // leaving the hero's boots visibly standing on the back stonework. Its
   // painted silhouette and top beam have separate true-alpha fragments;
   // neither adds a collision barrier or covers wooden floor pixels.
   polygon('hearth-alcove-stone-wall',[[76,555],[400,555],[405,741],[383,753],[316,749],[309,636],[285,617],[242,610],[134,669],[74,676]],756),
   polygon('hearth-alcove-cap-beam',[[74,516],[399,516],[401,568],[80,568]],756),
   polygon('left-partition',[[17,521],[405,518],[432,518],[450,523],[449,562],[432,573],[404,567],[17,566]],577),
   polygon('left-partition-post',[[400,512],[438,509],[450,523],[445,739],[425,754],[400,742]],760),
   polygon('center-top-column',[[540,0],[582,0],[582,366],[541,366]],540),
   polygon('center-lower-column',[[545,365],[579,367],[589,533],[548,534]],540),
   polygon('hearth-front',[[106,637],[139,596],[260,587],[313,629],[318,822],[296,861],[136,868],[107,845],[94,792]],871),
   polygon('bed-blanket',[[110,181],[197,183],[223,206],[229,245],[232,376],[233,410],[124,416],[103,372],[106,218]],419),
   polygon('workbench-face',[[712,567],[986,565],[1017,575],[1028,684],[995,727],[729,726],[708,703]],732),
   polygon('workbench-stool-full-silhouette',[[775,707],[839,703],[860,735],[860,786],[843,807],[783,803],[771,784]],810),
   polygon('hearth-stool-full-silhouette',[[265,828],[317,826],[347,851],[350,911],[326,937],[267,929],[260,881]],940),
   polygon('broken-chair-right-full-silhouette',[[747,906],[800,905],[848,939],[886,970],[899,1020],[865,1046],[747,1011],[740,960]],1051),
   polygon('broken-chair-left-full-silhouette',[[313,1025],[369,1021],[412,1042],[441,1082],[444,1124],[380,1156],[323,1132],[291,1075]],1159),
   polygon('storage-trunk-full-silhouette',[[932,905],[986,888],[1065,936],[1065,1140],[1048,1170],[940,1168],[930,1118]],1175),
   // Bounding box only; the extractor supplies the isolated masonry contours.
   polygon('east-exterior-mullion',[[1040,637],[1111,637],[1111,1175],[1040,1175]],1175),
   polygon('bottom-wall-left',[[0,1179],[464,1177],[480,1201],[483,1402],[0,1402]],1402),
   polygon('bottom-wall-right',[[648,1193],[662,1179],[1122,1178],[1122,1402],[643,1402]],1402),
   polygon('bottom-arched-door',[[473,1209],[478,1189],[503,1177],[539,1171],[592,1171],[634,1185],[653,1213],[653,1402],[476,1402]],1402)
  ],
  // All foreground fragments come directly from the painted room illustration.
  // No replacement board texture is necessary for this alcove.
 };
 const library={
  // Bookcases block only their narrow floor bases so the hero can walk
  // behind them. Desks occupy a separate solid footprint, not just a rail.
  bounds:{left:32,top:190,right:992,bottom:1519},feet:[18,10],
  solids:[
   polygon('north-wall-footing',[[32,190],[992,190],[992,205],[848,202],[779,201],[688,200],[576,201],[553,211],[453,212],[424,200],[361,201],[260,200],[171,199],[32,201]]),
   polygon('west-wall-footing',[[32,194],[44,194],[40,360],[39,549],[40,711],[37,902],[39,1073],[42,1263],[39,1466],[32,1466]]),
   polygon('east-wall-footing',[[984,199],[992,199],[992,1468],[982,1468],[980,1305],[982,1128],[979,981],[980,802],[979,657],[979,493],[984,330]]),
   polygon('southwest-wall-footing',[[32,1465],[115,1467],[239,1464],[337,1467],[428,1464],[428,1519],[32,1519]]),
   polygon('southeast-wall-footing',[[595,1464],[686,1466],[813,1465],[896,1467],[992,1467],[992,1519],[595,1519]]),
   polygon('closed-library-door-footing',[[428,1468],[595,1468],[595,1519],[428,1519]]),
   polygon('northwest-bookcase-base',[[20,326],[219,326],[221,343],[20,345]]),
   polygon('northern-bookcase-base',[[213,326],[397,326],[397,345],[213,346]]),
   polygon('armillary-base',[[629,218],[680,216],[687,236],[627,239]]),
   polygon('archive-cabinet-base',[[819,232],[982,230],[984,251],[817,253]]),
   polygon('left-central-books-base',[[19,543],[424,541],[429,571],[18,574]]),
   polygon('right-central-books-base',[[597,543],[987,541],[988,571],[595,575]]),
   polygon('west-desk-feet',[[141,659],[355,659],[365,671],[370,782],[365,810],[358,836],[337,839],[328,831],[179,831],[175,843],[150,842],[144,812],[139,790]]),
   polygon('west-chair-feet',[[248,837],[286,834],[308,843],[312,873],[294,879],[240,878],[236,867]]),
   polygon('east-desk-feet',[[666,687],[857,684],[870,695],[874,781],[865,809],[856,838],[835,842],[824,834],[700,834],[692,844],[675,841],[667,812],[659,792]]),
   polygon('east-chair-feet',[[748,837],[793,836],[812,845],[818,873],[803,881],[742,880],[737,867]]),
   polygon('southwest-books-base',[[19,1178],[425,1177],[428,1203],[19,1206]]),
   polygon('southeast-books-base',[[600,1178],[987,1177],[990,1204],[599,1207]]),
   polygon('lower-left-stand-feet',[[43,1341],[67,1336],[124,1335],[139,1350],[137,1375],[122,1380],[52,1378],[42,1366]]),
   polygon('lower-left-jug-base',[[118,1378],[132,1370],[152,1373],[167,1387],[163,1404],[143,1408],[123,1401]]),
   polygon('lower-right-lectern-feet',[[838,1360],[860,1354],[917,1359],[943,1372],[938,1390],[920,1396],[839,1389]]),
   polygon('lower-right-scrolls-base',[[931,1428],[949,1424],[979,1427],[984,1442],[979,1456],[942,1455],[932,1444]]),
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
