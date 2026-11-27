/* The woods are terrain, not walls. Their crowns provide cover while trunks,
   houses, fenced gardens, masonry and river remain under the world collision
   mask. Shared polygon data also selects forest-specific combat encounters. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  root.WillowmereForest=api;
})(typeof window!=='undefined'?window:globalThis,function(){
  'use strict';
  const zones=[
    {id:'western-thicket',polygon:[[73,497],[140,468],[186,487],[195,544],[163,608],[109,650],[68,628]]},
    {id:'north-pines',polygon:[[641,60],[759,55],[800,91],[790,159],[717,184],[663,152]]},
    {id:'southern-hushwood',polygon:[[465,864],[506,838],[572,837],[616,830],[674,839],[744,845],[830,866],[873,913],[855,966],[774,994],[645,999],[529,987],[463,953]]},
    {id:'east-bank-trees',polygon:[[1414,717],[1478,693],[1514,705],[1514,831],[1462,857],[1407,814]]}
  ];
  // Sampled on existing painted pine/broadleaf crowns. The actual visible
  // foreground is extracted from individual leaf/needle pixels, never a crop
  // of the grass, dirt, fences or river underneath them.
  const crowns=[
    {x:110,y:548,rx:55,ry:66,front:620},
    {x:165,y:578,rx:44,ry:59,front:642},
    {x:705,y:100,rx:49,ry:55,front:158},
    {x:756,y:108,rx:48,ry:58,front:167},
    {x:536,y:905,rx:44,ry:63,front:969},
    {x:600,y:917,rx:55,ry:71,front:987},
    {x:665,y:906,rx:58,ry:78,front:984},
    {x:735,y:903,rx:56,ry:75,front:974},
    {x:810,y:919,rx:50,ry:64,front:991},
    {x:1455,y:774,rx:47,ry:67,front:842}
  ];
  // Small contacts at the feet of the painted trees. The canopy can overlap a
  // walker from behind without making all the ground underneath it solid.
  const trunkFeet = [
    // Western thicket, from the pine above the path to the low broadleaf.
    [73,514,6,3], [104,586,5,3], [149,603,4,2],
    // North pines, from the back of the grove toward the sawtooth lane.
    [682,63,5,2], [722,87,7,3], [778,146,8,3],
    // Southern Hushwood, from the cottage path toward the river.
    [573,996,6,3], [634,978,5,3], [703,957,8,4], [752,933,8,3], [816,898,8,3],
    // East bank. The smaller spruce disappears into the low bushes.
    [1442,798,3,2], [1488,777,5,3], [1529,813,4,3], [1481,919,13,6]
  ];
  // Hushwood's rock shelf meets the bank above the broad river stroke.
  // Follow the land-facing sides of the boulders, keeping the mossy pocket
  // and the approach to the Listening Stones open on the inland side.
  const hushwoodShore = [
    [676,1024],[683,1014],[685,1004],[690,994],[700,990],[708,990],
    [712,979],[723,973],[733,973],[737,959],[748,950],[757,949],
    [764,943],[778,940],[792,943],[794,934],[799,929],[810,925],
    [816,925],[819,916],[826,911],[838,910],[848,911],[858,902],
    [868,892],[881,882],[899,872],[902,1024]
  ];
  // Dry grass from the eastern bridge landing to the pine roots, above the
  // gray bank stone. The broad river stroke originally covered this shoulder.
  const eastLandingGrass = [
    [1385,693],[1395,686],[1446,680],[1460,682],[1466,702],[1458,729],
    [1445,751],[1428,754],[1415,750],[1401,750],[1390,744],[1386,737],
    [1387,727],[1383,714]
  ];
  // The meadow curls around the roots of the bank oak. It ends at the
  // spruce and the tall grass, before the dense wood at the map edge.
  const eastMeadow = [[1433,818],[1465,810],[1490,827],[1498,850],[1496,865],
    [1507,882],[1513,897],[1515,911],[1513,922],[1507,932],[1495,942],
    [1481,950],[1467,948],[1457,939],[1453,917],[1455,898],[1442,889],
    [1434,871],[1427,848]];
  const hollow={x:709,y:943,radius:66};
  const campsite={x:534,y:921,radius:62};
  const crowNest={x:125,y:550,radius:58};
  function within(point,polygon){
    let inside=false;
    for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){
      const a=polygon[i],b=polygon[j];
      if((a[1]>point.y)!==(b[1]>point.y)&&point.x<(b[0]-a[0])*(point.y-a[1])/(b[1]-a[1])+a[0])inside=!inside;
    }
    return inside;
  }
  function zoneAt(point){return zones.find(z=>within(point,z.polygon))||null;}
  function canopyAt(point){
    if(!zoneAt(point))return null;
    return crowns.find(c=>point.y>=c.y-c.ry*.55&&point.y<=c.front&&
      Math.pow((point.x-c.x)/(c.rx+10),2)+Math.pow((point.y-c.y)/(c.ry+10),2)<1)||null;
  }
  function nearHollow(point){return Math.hypot(point.x-hollow.x,point.y-hollow.y)<hollow.radius;}
  function nearCampsite(point){return Math.hypot(point.x-campsite.x,point.y-campsite.y)<campsite.radius;}
  function nearCrowNest(point){return Math.hypot(point.x-crowNest.x,point.y-crowNest.y)<crowNest.radius;}
  // Level-one encounters remain survivable, while the larger revenant joins
  // the pool from level two. Encounters use the normal shared combat engine.
  function foeForLevel(level,random=Math.random){
    const pool=level>=2?['veilmoth','veilmoth','briar-revenant']:['veilmoth'];
    return pool[Math.min(pool.length-1,Math.floor(Math.max(0,random())*pool.length))];
  }
  return {zones,crowns,trunkFeet,hushwoodShore,eastLandingGrass,eastMeadow,hollow,campsite,crowNest,within,zoneAt,canopyAt,nearHollow,nearCampsite,nearCrowNest,foeForLevel};
});
