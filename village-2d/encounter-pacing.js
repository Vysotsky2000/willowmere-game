/* Distance-based village encounters; the surrounding map owns safe terrain. */
(function(root){
  'use strict';
  const WIN_REST_MS=3500,DEFEAT_REST_MS=9000;
  const isEarly=s=>!s?.testKit&&!s?.story?.healerRescued;
  function nextDistance(s,random=Math.random){
    if(s?.testKit)return Infinity;
    if(!isEarly(s))return 86+random()*44;
    if(!s?.story?.firstBattleLootClaimed&&!s?.inventory?.healerCottageMap)return 76+random()*20;
    return 98+random()*38;
  }
  function openingGrace(s,outcome){
    if(s?.testKit)return 0;
    if(outcome==='victory')return WIN_REST_MS;
    return outcome==='defeat'||outcome==='witness-altar'?DEFEAT_REST_MS:0;
  }
  function starterVictoryBonus(s,foe,source,eligible){
    return isEarly(s)&&Number(s?.level)===1&&source==='roam'&&eligible&&
      ['slime','rat','beetle','crow'].includes(foe)?16:0;
  }
  const jobTargets=['slime','rat','beetle'];
  function jobTarget(s){
    return Number.isInteger(s?.activeJob)&&s.activeJob===s.questStage?jobTargets[s.activeJob]:undefined;
  }
  function canTrackRatPacks(s){
    return !s?.testKit&&!!(s?.story?.firstBattleLootClaimed||s?.story?.healerRescued||
      Number(s?.roamWins)>0||(s?.inventory?.healerCottageMap&&s.inventory.lockpickTools));
  }
  // Until the first pack is beaten, the western road offers a duo. An unfinished
  // contract for another species gets its ordinary target first, at its usual distance.
  function firstWesternPack(s){
    if(!canTrackRatPacks(s)||s?.shopOwned?.shortbow)return 0;
    const target=jobTarget(s);
    return target&&target!=='rat'&&!(Number(s.jobProgress)>=1)?1:2;
  }
  // A group replaces the drawn foe with road rats. A solo keeps the drawn species.
  function ratPackSize(s,foe,natural,random=Math.random){
    if(!natural||!canTrackRatPacks(s))return 1;
    if(foe!=='rat'){
      if(foe!==jobTarget(s)||!foe)return 1;
      const roll=random();
      return roll<.90?1:roll<.975?2:3;
    }
    const roll=random();
    return roll<.60?1:roll<.90?2:3;
  }
  // Consume only the pack part of the village ticket. The existing adventure
  // proof still belongs to the victory/loot path. Refresh or Forward cannot
  // start the same pack again and pay out a second time.
  function takeRatPack(storage,saveKey,foe,token,size){
    if(foe!=='rat'||!token||(size!=='2'&&size!=='3'))return 0;
    try{
      const key='willowmere-first-battle-origin';
      const ticket=JSON.parse(storage.getItem(key));
      if(!Array.isArray(ticket)||ticket[0]!==saveKey||ticket[1]!==foe||
        ticket[2]!==token||ticket[3]!==true||ticket[4]!==Number(size))return 0;
      storage.setItem(key,JSON.stringify(ticket.slice(0,4)));
      return Number(size);
    }catch{return 0;}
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
  const api={isEarly,nextDistance,openingGrace,starterVictoryBonus,jobTarget,canTrackRatPacks,firstWesternPack,ratPackSize,takeRatPack,advanceDistance,patrolReach};
  if(typeof module==='object'&&module.exports)module.exports=api;
  root.WillowmereEncounterPacing=api;
})(typeof globalThis!=='undefined'?globalThis:this);
