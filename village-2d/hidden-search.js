/* Hand-surveyed spots by the road and reeds. Search never overlaps a hard
   collision or changes any quest or skill attempt. */
(function(root){
 'use strict';
 const sites=Object.freeze([
  {id:'western-verge',name:'Healer’s roadside verge',x:520,y:573,r:34,dc:9,gold:2,extras:Object.freeze(['searchAldenNote','searchCopperButton']),
   hint:'A brass edge glints behind a loose cobble.',found:'A little cloth purse was tucked beneath the loose cobble.'},
  {id:'library-lane',name:'Library lane',x:1080,y:345,r:32,dc:10,gold:3,extras:Object.freeze(['searchLibraryNote','searchBookClasp']),
   hint:'The weeds part around a small nook beside the road.',found:'Behind the weeds you uncover a few old coins wrapped in waxed paper.'},
  {id:'riverside-reeds',name:'Riverside reeds',x:1240,y:584,r:33,dc:11,gold:4,extras:Object.freeze(['searchFerrymanNote','searchRiverglass']),
   hint:'Something glimmers through the reeds above the waterline.',found:'The reeds hide a purse tied to a dry root.'},
  {id:'stable-straw',name:'Stable lane',x:141,y:513,r:28,dc:7,item:'clayPonyWhistle',trace:'Hoofprints',hint:'Tiny hoofprints stop at a hollow in the straw.'},
  {id:'tavern-steps',name:'Tavern steps',x:576,y:335,r:26,dc:7,item:'peelCrown',trace:'Orange peel',hint:'Little tooth marks run along a strip of orange peel.'},
  {id:'bookshop-gutter',name:'Library doorstep',x:929,y:323,r:25,dc:7,item:'paperPondFrog',trace:'Ink spots',hint:'Two inky footprints lead under a loose page.'}
 ].map(Object.freeze));
 const XP=2;
 const claimed=(s,site)=>s?.searchFinds?.[site.id]===true || !!(site.item && s?.inventory?.[site.item]===true);
 function at(hero,s,accessible=()=>true){
  if(s?.testKit||!Number.isFinite(hero?.x)||!Number.isFinite(hero?.y))return null;
  let best=null,distance=Infinity;
  for(const place of sites){
   const d=Math.hypot(hero.x-place.x,hero.y-place.y);
   if(d<distance&&d<=place.r&&(!place.item||s?.started===true)&&!claimed(s,place)&&accessible(place)){best=place;distance=d;}
  }
  return best;
 }
 function award(s,id,success,random=Math.random){
  const site=sites.find(p=>p.id===id);
  if(!s||s.testKit||!site||success!==true||claimed(s,site)||(site.item&&s.started!==true))return null;
  const itemId=site.item||site.extras[random()<0.5?0:1];
  s.inventory={...(s.inventory||{}),[itemId]:true};
  s.searchFinds={...(s.searchFinds||{}),[id]:true};
  if(site.item)return {site,xp:0,gold:0,itemId};
  s.xp=(Number(s.xp)||0)+XP;s.gold=(Number(s.gold)||0)+site.gold;
  return {site,xp:XP,gold:site.gold,itemId};
 }
 const api=Object.freeze({sites,at,award});
 if(typeof module==='object'&&module.exports)module.exports=api;
 root.WillowmereHiddenSearch=api;
})(typeof globalThis!=='undefined'?globalThis:this);
