/* Surveyed silhouettes on the 1536 × 1024 painted village. Each contour only
   trims the existing petal or needle mask. Canvas RGB comes from the lit painting. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  root.WillowmereFoliageFringes=api;
})(typeof window!=='undefined'?window:globalThis,function(){
  'use strict';
  const outlines={
    660: [
      [608,302], [620,286], [623,273], [631,270], [638,270], [638,259], [650,257],
      [657,262], [665,254], [676,255], [685,261], [685,271], [695,274], [701,285],
      [709,289], [719,297], [719,309], [711,323], [703,332], [689,330], [684,318],
      [674,323], [670,314], [658,322], [653,316], [644,329], [630,326], [622,319],
      [613,316]
    ],
    753: [
      [672,653], [676,635], [683,636], [687,617], [700,611], [707,614], [712,598],
      [719,596], [722,585], [731,589], [740,580], [752,580], [760,597], [768,589],
      [783,590], [791,605], [793,614], [807,617], [818,622], [822,638], [831,638],
      [839,646], [845,658], [840,676], [827,685], [820,682], [814,698], [802,704],
      [790,701], [779,688], [773,682], [766,681], [756,672], [750,685], [738,687],
      [725,680], [715,687], [701,682], [691,680], [681,676], [674,668]
    ],
    435: [
      [395,706], [400,696], [405,695], [408,685], [417,682], [421,684], [422,676],
      [432,673], [434,669], [441,672], [447,676], [453,673], [461,678], [461,687],
      [467,688], [473,695], [476,708], [470,715], [459,718], [453,710], [450,716],
      [444,715], [439,700], [432,701], [430,712], [420,716], [414,712], [406,716],
      [404,710], [399,711]
    ],
    815: [
      [814,770], [818,776], [821,781], [820,783], [825,788], [827,790],
      [826,794], [832,799], [830,803], [837,811], [833,814], [843,824],
      [839,825], [847,832], [842,836], [854,845], [848,850], [856,858],
      [848,860], [851,865], [843,869], [837,868], [830,876], [822,872],
      [815,879], [806,872], [797,877], [793,871], [787,874], [790,867],
      [778,868], [782,858], [775,858], [782,849], [777,849], [785,840],
      [780,841], [787,833], [784,834], [790,826], [788,823], [799,813],
      [796,813], [800,806], [797,805], [803,797], [801,798], [807,790],
      [803,791], [809,783], [808,782], [812,776]
    ],
    946: [
      [946,730], [951,741], [953,751], [959,757], [954,760], [963,770], [959,771],
      [969,781], [962,783], [975,789], [971,793], [980,799], [976,803], [980,810],
      [965,809], [962,814], [951,811], [945,817], [938,812], [931,816], [928,811],
      [917,816], [915,810], [905,814], [908,807], [902,809], [908,799], [904,799],
      [913,790], [908,791], [921,779], [915,780], [926,768], [921,768], [932,756],
      [928,756], [939,744], [939,742]
    ]
  };
  // Intersect the original selected pixels with the hand-surveyed crown at
  // pixel centres. A scanline can cross more than one lobe of the same tree.
  function refine(outline,rgba,width,height,left,top) {
    const inside=new Uint8Array((width+2)*(height+2));
    const stride=width+2;
    for(let row=0;row<height;row++){
      const y=top+row+.5,crossings=[];
      for(let i=0,j=outline.length-1;i<outline.length;j=i++){
        const a=outline[j],b=outline[i];
        if((a[1]>y)!==(b[1]>y))crossings.push(a[0]+(y-a[1])*(b[0]-a[0])/(b[1]-a[1]));
      }
      crossings.sort((a,b)=>a-b);
      for(let k=0;k<crossings.length;k+=2){
        const lo=Math.max(0,Math.ceil(crossings[k]-left-.5));
        const hi=Math.min(width,Math.ceil(crossings[k+1]-left-.5));
        for(let x=lo;x<hi;x++)inside[(row+1)*stride+x+1]=rgba[(row*width+x)*4+3]?1:0;
      }
    }
    // Reduce coverage only on the inside of the outer rim and its holes.
    // No blur, colour mixing, expansion or readback in the animation loop.
    for(let row=0;row<height;row++)for(let x=0;x<width;x++){
      const i=(row+1)*stride+x+1,alpha=(row*width+x)*4+3;
      if(!inside[i]){rgba[alpha]=0;continue;}
      const sides=inside[i-1]+inside[i+1]+inside[i-stride]+inside[i+stride];
      const corners=inside[i-stride-1]+inside[i-stride+1]+inside[i+stride-1]+inside[i+stride+1];
      rgba[alpha]=115+sides*27+corners*8;
    }
  }
  return {outlines,refine};
});
