/* Distance-based village encounters; the surrounding map owns safe terrain. */
(function(root){
  'use strict';
  const WIN_REST_MS=3500,DEFEAT_REST_MS=9000;
  const isEarly=s=>!s?.testKit&&!s?.story?.healerRescued;
  const count=value=>Number.isFinite(Number(value))?Math.max(0,Math.floor(Number(value))):0;
  // winCount already commits once per finished combat, even for a whole
  // rat pack. Older saves sometimes only have the wandering-battle counter.
  const battleWins=s=>s?.winCount!=null||s?.roamWins!=null
    ? Math.max(count(s?.winCount),count(s?.roamWins))
    : count(s?.streetWins)+count(s?.questWins);
  const witnessVisits=s=>count(s?.story?.nightWitnessVisits);
  const witnessUnlocked=s=>battleWins(s)>=6||witnessVisits(s)>0;
  const openingPractice=s=>isEarly(s)&&!witnessUnlocked(s);
  const starterRat=s=>!!s&&isEarly(s)&&!battleWins(s)&&!s.story?.firstBattleLootClaimed&&
    !s.inventory?.healerCottageMap&&!s.inventory?.lockpickTools&&(Number(s.level)||1)===1&&!jobTarget(s);
  function witnessPace(s,visit=witnessVisits(s)){
    if(visit>=1&&visit<=3)return .32;
    return s?.story?.tavernQuestComplete?1:.56;
  }
  function noteWitness(s){
    if(!witnessUnlocked(s))return 0;
    const story=s.story||(s.story={});
    return story.nightWitnessVisits=Math.min(4,witnessVisits(s)+1);
  }
  function nextDistance(s,random=Math.random){
    if(s?.testKit)return Infinity;
    if(starterRat(s))return 14;
    if(openingPractice(s))return !s?.story?.firstBattleLootClaimed&&!s?.inventory?.healerCottageMap
      ? 40+random()*12 : 54+random()*20;
    if(!isEarly(s))return 86+random()*44;
    if(!s?.story?.firstBattleLootClaimed&&!s?.inventory?.healerCottageMap)return 76+random()*20;
    return 98+random()*38;
  }
  function openingGrace(s,outcome){
    if(s?.testKit)return 0;
    if(outcome==='victory')return openingPractice(s)?2100:WIN_REST_MS;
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
  // The river approaches favour toads, not extra battles. The map still
  // decides where an encounter is allowed (the bridge deck and swim entries
  // are safe). Weights keep the other ordinary foes in their usual ratios.
  function briarToadGround(x,y){
    return (x>=966&&x<=1080&&y>=542&&y<=746)||
      (x>=1120&&x<=1340&&y>=466&&y<=610)||
      (x>=1400&&x<=1540&&y>=610&&y<=726);
  }
  function ordinaryFoe(s,point,random=Math.random){
    const pool=['slime','rat','beetle','crow','crow'];
    if((Number(s?.level)||1)>=2)pool.push('hound');
    if(point&&briarToadGround(point.x,point.y))pool.push('slime','slime','slime');
    return pool[Math.floor(random()*pool.length)];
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
  // The Workshop approach gets one reliable pack after Ilya's handoff.
  // Descending distance distinguishes approaching the house from leaving it.
  function workshopRoadPack(s,prior,next,door){
    if(!canTrackRatPacks(s)||!(Number(s.level)>=5)||!s.story?.cottageComplete||
      s.story.alchemistWorkshopComplete||s.story.alchemistRoadPackSeen)return 0;
    const distance=Math.hypot(next.x-door.x,next.y-door.y);
    return distance>=68&&distance<=370&&distance<Math.hypot(prior.x-door.x,prior.y-door.y)?4:0;
  }
  function lateRatGround(s,zone){
    return Number(s?.level)>=5&&(zone==='southern-hushwood'||zone==='east-bank-trees');
  }
  function trackedPackSize(s,zone,random=Math.random){
    if(!canTrackRatPacks(s))return 1;
    if(lateRatGround(s,zone))return random()<.30?3:4;
    if(Number(s.level)>=3&&s.shopOwned?.shortbow)return random()<.40?2:3;
    return 2;
  }
  // Only an eligible natural encounter or an explicit hunt spends a pack roll.
  function ratPackSize(s,foe,natural,random=Math.random,zone=''){
    if(!natural||!canTrackRatPacks(s))return 1;
    if(foe!=='rat'){
      if(foe!==jobTarget(s)||!foe)return 1;
      const roll=random();
      if(roll<.90)return 1;
      return Number(s.level)>=3&&roll>=.95?3:2;
    }
    const roll=random();
    if(lateRatGround(s,zone))return roll<.10?1:roll<.27?2:roll<.57?3:4;
    if(Number(s.level)>=5)return roll<.17?1:roll<.42?2:3;
    if(Number(s.level)>=3)return roll<.27?1:roll<.57?2:3;
    return roll<.60?1:2;
  }
  // Consume only the pack part of the village ticket. The existing adventure
  // proof still belongs to the victory/loot path. Refresh or Forward cannot
  // start the same pack again and pay out a second time.
  function takeRatPack(storage,saveKey,foe,token,size){
    if(foe!=='rat'||!token||!['2','3','4'].includes(size))return 0;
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
  const api={isEarly,starterRat,battleWins,witnessVisits,witnessUnlocked,openingPractice,witnessPace,noteWitness,nextDistance,openingGrace,starterVictoryBonus,jobTarget,briarToadGround,ordinaryFoe,canTrackRatPacks,firstWesternPack,workshopRoadPack,lateRatGround,trackedPackSize,ratPackSize,takeRatPack,advanceDistance,patrolReach};
  if(typeof module==='object'&&module.exports)module.exports=api;
  root.WillowmereEncounterPacing=api;
})(typeof globalThis!=='undefined'?globalThis:this);
