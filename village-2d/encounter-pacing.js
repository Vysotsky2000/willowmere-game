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
  const api={isEarly,nextDistance,openingGrace,starterVictoryBonus};
  if(typeof module==='object'&&module.exports)module.exports=api;
  root.WillowmereEncounterPacing=api;
})(typeof globalThis!=='undefined'?globalThis:this);
