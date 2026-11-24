/* Distance-based village encounters; the surrounding map owns safe terrain. */
(function(root){
  'use strict';
  const EARLY_REST_MS=12000;
  const isEarly=s=>!s?.testKit&&!s?.story?.healerRescued;
  function nextDistance(s,random=Math.random){
    if(!isEarly(s))return 280+random()*160;
    if(!s?.story?.firstBattleLootClaimed&&!s?.inventory?.healerCottageMap)return 88+random()*14;
    return 140+random()*41;
  }
  function openingGrace(s,outcome){
    return isEarly(s)&&['victory','defeat','witness-altar'].includes(outcome)?EARLY_REST_MS:0;
  }
  function starterVictoryBonus(s,foe,source,eligible){
    return isEarly(s)&&Number(s?.level)===1&&source==='roam'&&eligible&&
      ['slime','rat','beetle','crow'].includes(foe)?16:0;
  }
  function advanceDistance(walked,moved,eligible,weight=1){
    return eligible?walked+moved*weight:Math.max(0,walked-moved*2);
  }
  // Simulate the same distance rules for the optional western-lane guide.
  // It still walks the road, rather than starting a fight from the map.
  function patrolReach(start,points,walked,terrain){
    let prior=start,peak=walked;
    for(const next of points){
      const dist=Math.hypot(next.x-prior.x,next.y-prior.y);
      const steps=Math.ceil(dist/4);
      for(let i=1;i<=steps;i++){
        const t=i/steps,weight=terrain(prior.x+(next.x-prior.x)*t,prior.y+(next.y-prior.y)*t);
        walked=advanceDistance(walked,dist/steps,weight>0,weight);
        peak=Math.max(peak,walked);
      }
      prior=next;
    }
    return peak;
  }
  const api={isEarly,nextDistance,openingGrace,starterVictoryBonus,advanceDistance,patrolReach};
  if(typeof module==='object'&&module.exports)module.exports=api;
  root.WillowmereEncounterPacing=api;
})(typeof globalThis!=='undefined'?globalThis:this);
