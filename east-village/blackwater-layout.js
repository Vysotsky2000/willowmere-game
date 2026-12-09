/* Blackwater Row is the east bank of Willowmere, not the separate walled town.
 * Overrides only the outdoor street; room and story IDs stay unchanged. */
(() => {
  const size=[800,533];
  const pc=([x,y])=>[x/size[0]*100,y/size[1]*100];
  const anchor=(x,y,tx,ty)=>[...pc([x,y]),...pc([tx,ty])];
  const floor=[
    [135,340],[168,329],
    // The bakery lane forks north to the west shutters and Sella.
    [165,318],[159,302],[159,289],[163,278],[173,267],[184,262],
    [189,247],[193,227],[192,211],[178,196],[169,188],[157,181],
    [146,176],[147,166],[165,170],[180,178],[186,174],
    [190,158],[192,147],[194,136],[210,132],[229,134],[243,141],
    [237,154],[223,155],[211,164],[209,177],[198,190],[210,209],
    [213,228],[207,248],[198,272],[184,283],[180,295],[190,312],
    [189,326],[224,322],[268,320],[284,305],[304,295],
    [318,300],[342,284],[350,268],[373,256],[426,257],[448,243],
    // Steps from the well lead to Edra’s bell-roofed watch shelter.
    [452,221],[445,203],[435,189],[423,179],[435,168],[449,162],
    [458,153],[468,145],[475,131],[478,118],[488,104],[501,107],
    [504,122],[520,126],[540,121],[549,111],[566,112],[581,117],
    [585,129],[574,138],[554,143],[525,151],[502,151],[486,162],
    [473,173],[468,187],[477,201],[484,221],[484,233],
    [501,235],[508,254],[532,264],[556,260],[563,249],[583,249],[600,261],[635,258],[650,247],
    [670,241],[684,245],[704,259],[727,262],[753,278],[779,303],
    [759,308],[741,295],[718,287],[693,275],[675,267],[656,272],
    [635,280],[609,282],[593,278],[568,284],[523,285],[493,274],[463,272],[431,287],[393,287],
    [368,286],[349,308],[319,319],[296,333],[262,348],[228,354],[205,349],
    [176,359],[144,368]
  ].map(pc);
  // Source and surface polygons traced on the 1536×1024 lights-off image.
  // The door, roof, plants and river are not bakery spill receivers.
  const unlit=([x,y])=>[x/1536*100,y/1024*100];
  const layers=[
    {at:[490,541],reach:110,
      faces:[[[466,551],[466,541],[472,530],[484,525],[491,526],[500,532],[507,542],[508,553]]],
      spill:[[[455,547],[465,551],[510,552],[516,565],[511,593],[466,599],[449,585]],
        [[501,607],[540,597],[559,611],[546,628],[512,634],[493,621]]]},
    {at:[563,487],reach:88,
      faces:[[[546,494],[546,488],[553,481],[555,494]],[[558,494],[558,483],[564,479],[568,481],[568,493]],
        [[573,491],[572,481],[577,485],[580,491]]],
      spill:[[[539,497],[575,491],[587,490],[593,500],[583,506],[543,515]],
        [[529,526],[542,514],[549,519],[544,551],[538,556],[532,546]]]}
  ].map(p=>({...p,at:unlit(p.at),faces:p.faces.map(q=>q.map(unlit)),spill:p.spill.map(q=>q.map(unlit))}));
  // Silk of light on the culvert coping, the wet pavers and just
  // a narrow broken streak below the arch. The roof and plants stay dark.
  const lamp={
    at:unlit([1398,519]),reach:95,
    faces:[[[1389,510],[1406,510],[1403,525],[1393,526]]].map(poly=>poly.map(unlit)),
    spill:[[[1375,541],[1391,527],[1404,529],[1421,536],[1427,545],[1407,554],[1385,551]],
      [[1331,555],[1355,555],[1371,548],[1385,554],[1370,564],[1346,573],[1332,568]],
      [[1341,578],[1351,573],[1360,573],[1355,581],[1349,583]]].map(poly=>poly.map(unlit)),
    water:[[[1279,669],[1305,669],[1306,695],[1270,695]],
      [[1251,698],[1296,701],[1287,719],[1242,717]]].map(poly=>poly.map(unlit)),
    reflection:unlit([1294,676]),
    walk:[[648,270],[678,259],[706,270],[729,281],[756,295]].map(pc),
    shadeArt:'/east-village/art/canal-shade.svg'
  };
  // Cutout bounds and foot planes share the painted image’s 1536×1024 frame.
  const canalForeground=[
    ["bridge-front-lantern",270,643,58,87,718],
    ["bakery-lane-chimney",387,627,50,68,701],
    ["culvert-rail-west",1215,520,78,54,563],
    ["culvert-rail-center",1276,506,99,67,555],
    ["culvert-rail-bend",1357,530,77,83,582],
    ["culvert-rail-east",1416,560,81,77,618],
    ["culvert-post",1352,474,115,109,572]
  ];
  Object.assign(window.WillowmereEastLayout.rooms.street,{
    title:'Blackwater Row',
    art:'blackwater-row',
    heroScale:.88,
    cameraZoom:1.08,
    streetSteering:true,
    checkpointVersion:'blackwater-row-v1',
    spawn:pc([152,351]),
    floor,
    places:{
      exit:anchor(151,352,151,331),
      bakery:anchor(294,313,295,289),
      publicWell:anchor(411,268,395,241),
      well:anchor(570,268,570,241),
      shutters:anchor(170,284,165,258),
      sella:anchor(218,146,209,127),
      gate:anchor(565,131,589,102),
      nera:anchor(708,276,719,282),
      towpath:anchor(758,294,774,299),
      culvertLamp:anchor(726,278,728,270),
      // A trail at the cottage follows the raised lane to the culvert,
      // never sending the player through the boarded houses or the water.
      pipTracks:anchor(596,271,596,277),
      pipWheel:anchor(655,260,650,269),
      drain:anchor(703,270,690,309),
      pipPlank:anchor(750,291,749,299)
    },
    props:[
      {art:'house-prints',x:pc([601,0])[0],y:pc([0,275])[1],w:2.4,when:'trail'},
      {art:'house-prints',x:pc([632,0])[0],y:pc([0,269])[1],w:2.4,when:'trail'},
      {art:'house-prints',x:pc([650,0])[0],y:pc([0,264])[1],w:2.4,when:'trail'}
    ],npc:{id:'nera',x:pc([719,282])[0],y:pc([719,282])[1],height:56},lamp:pc([279,270]),bakeryLantern:pc([312,261]),
    wellLight:pc([421,228]),gateSill:pc([589,102]),edraWatch:true,window:null,
    receiverLights:{bakery:layers,lamp},
    canalForeground,
    root:[[251,328],[274,320],[293,300]].map(pc)
  });
})();
