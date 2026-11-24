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
   hint:'Something glimmers through the reeds above the waterline.',found:'The reeds hide a purse tied to a dry root.'}
 ].map(Object.freeze));
 const XP=2;
 const claimed=(s,id)=>s?.searchFinds?.[id]===true;
 function at(hero,s,accessible=()=>true){
  if(s?.testKit||!Number.isFinite(hero?.x)||!Number.isFinite(hero?.y))return null;
  let best=null,distance=Infinity;
  for(const place of sites){
   const d=Math.hypot(hero.x-place.x,hero.y-place.y);
   if(d<distance&&d<=place.r&&!claimed(s,place.id)&&accessible(place)){best=place;distance=d;}
  }
  return best;
 }
 function award(s,id,success,random=Math.random){
  const site=sites.find(p=>p.id===id);
  if(!s||s.testKit||!site||success!==true||claimed(s,id))return null;
  const itemId=site.extras[random()<0.5?0:1];
  s.inventory={...(s.inventory||{}),[itemId]:true};
  s.searchFinds={...(s.searchFinds||{}),[id]:true};
  s.xp=(Number(s.xp)||0)+XP;s.gold=(Number(s.gold)||0)+site.gold;
  return {site,xp:XP,gold:site.gold,itemId};
 }
 const api=Object.freeze({sites,at,award});
 if(typeof module==='object'&&module.exports)module.exports=api;
 root.WillowmereHiddenSearch=api;
})(typeof globalThis!=='undefined'?globalThis:this);
