/* The girl and the lost dawn are connected, but the diary never names her. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  root.WillowmereMemoryTrail=api;
})(globalThis,function(){
  'use strict';
  const picture='/shop/sister-memory-v1.svg?v=mill-light1';
  const ticketKey='willowmere-memory-road-fight-v1';
  const question='Ask about the girl';
  const active=save=>!save?.testKit&&save?.story?.compassMemoryTaken===true;
  const eligible=save=>!!(save&&!save.testKit&&!save.story?.compassMemoryTaken);
  // One hidden draw per save. Each 12s threshold is a cumulative chance;
  // the last checkpoint guarantees the next safe chance, even on a new save.
  const odds=Object.freeze([0,.08,.19,.33,.51,.71,.88,1]);
  const interval=12000, limit=odds.length*interval;
  function schedule(roll){
    const i=odds.findIndex(p=>roll<p);
    return interval*(i<0?odds.length:i+1);
  }
  function advance(s,elapsed,random=Math.random){
    if(!eligible(s)||!Number.isFinite(elapsed)||elapsed<=0)return false;
    const story=s.story||={}, prior=story.memoryRoadPace;
    const valid=Number.isInteger(prior?.after)&&prior.after>=interval*2&&prior.after<=limit&&prior.after%interval===0;
    const after=valid?prior.after:schedule(random());
    const credit=story.sluiceWardenDefeated?24000:story.cottageComplete?12000:story.outfitterQuestComplete?6000:0;
    const walked=Math.min(limit,(valid?Math.max(0,Number(prior.walked)||0):credit)+Math.floor(elapsed));
    story.memoryRoadPace={walked,after};
    return true;
  }
  function due(s){
    const p=s?.story?.memoryRoadPace;
    return eligible(s)&&Number.isFinite(p?.walked)&&Number.isFinite(p?.after)&&
      p.after>=interval*2&&p.after<=limit&&p.walked>=p.after;
  }
  function remaining(s){
    const p=s?.story?.memoryRoadPace;
    return p?Math.max(1,p.after-p.walked):Infinity;
  }
  // Buffer small frame deltas; the host merges against current storage every
  // two seconds and when leaving. Waiting in a menu never grants exploration.
  function tracker(write){
    let elapsed=0;
    function flush(){
      const ms=Math.floor(elapsed);
      if(ms>0&&write(ms))elapsed-=ms;
    }
    function walk(dt,until=Infinity){
      if(Number.isFinite(dt)&&dt>0&&dt<=.075)elapsed+=dt*1000;
      if(elapsed>=Math.min(2000,until))flush();
    }
    return {walk,flush};
  }
  function openRoad(storage,key,fromEast=false){
    try{
      const token=Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
      storage.setItem(ticketKey,JSON.stringify([key,token,fromEast?'east':'west']));
      storage.removeItem('willowmere-first-battle-origin');
      return '/combat/?villageEncounter=moonshade&memoryRoad='+encodeURIComponent(token);
    }catch{return '';}
  }
  const asked=(s,id)=>s?.story?.girlTrail?.[id]===true;
  const route=Object.freeze({
    alden:'She had bitterleaf oil on her sleeve. Only the Alchemist presses it here.',
    torren:'I fixed her compass hinge. She asked me the way to the Alchemist’s workshop.'
  });
  const blocked=Object.freeze({
    brina:'Help me get the light back in my oven.',
    oren:'Help me raise the grate in the Well workroom. Then I’ll show you her straps.',
    edra:'Bring the dawn back so I can show you.'
  });
  const witnesses=Object.freeze(['brina','oren','edra']);
  function available(s,id){
    if(!active(s))return false;
    const f=s.story;
    switch(id){
      case 'brina':return !!(f.eastBakeryLit||f.eastSunriseFreed);
      case 'oren':return !!(f.eastGrateRaised||f.eastSunriseFreed);
      case 'edra':return !!f.eastSunriseFreed;
      case 'alchemist':return !!(f.alchemistSearch?.rescued||f.alchemistWorkshopComplete||asked(s,'alchemist'));
      case 'alden':return !!f.healerRescued;
      case 'torren':return true;
      default:return false;
    }
  }
  function mark(s,id){
    if(!Object.hasOwn(route,id)||!available(s,id)||asked(s,id))return false;
    (s.story.girlTrail||={})[id]=true;
    return true;
  }
  // Old witness conversations stay in girlTrail. Only an inspected object is
  // evidence. The original confession flag still means the player heard it.
  const evidenceFound=(s,id)=>witnesses.includes(id)&&s?.story?.girlTrail?.evidence?.[id]===true;
  function recordEvidence(s,id){
    if(!witnesses.includes(id)||!asked(s,'alchemist')||!available(s,id)||evidenceFound(s,id))return false;
    (s.story.girlTrail.evidence||={})[id]=true;
    return true;
  }
  const hasCure=s=>s?.inventory?.girlRemedy===true;
  const readyForCure=s=>active(s)&&asked(s,'alchemist')&&witnesses.every(id=>evidenceFound(s,id));
  const descended=s=>asked(s,'descended');
  function recordDescent(s){
    if(!active(s)||!hasCure(s)||descended(s)||!(s.story.eastGrateRaised||s.story.eastSunriseFreed))return false;
    (s.story.girlTrail||={}).descended=true;
    return true;
  }
  const workshopSteps=Object.freeze({
    ask:       ['deny','find-proof'],
    'find-proof':['take-proof','show-proof'],
    'show-proof':['show-proof','diplomacy'],
    diplomacy: ['trust','measure'],
    measure:   ['measure','fill'],
    fill:      ['fill','confess'],
    confess:   ['confess','east'],
    return:    ['give-cure','cured']
  });
  function workshopStage(s){
    if(!available(s,'alchemist'))return '';
    if(hasCure(s))return 'cured';
    if(asked(s,'alchemist'))return readyForCure(s)?'return':'east';
    const stage=s.story.girlTrail?.workshop;
    return stage!=='return'&&Object.hasOwn(workshopSteps,stage)?stage:'ask';
  }
  function advanceWorkshop(s,action){
    const step=workshopSteps[workshopStage(s)];
    if(!step||step[0]!==action)return false;
    const trail=s.story.girlTrail||={};
    if(action==='confess')trail.alchemist=true;
    else if(action==='give-cure')(s.inventory||={}).girlRemedy=true;
    else{
      if(action==='take-proof')(s.inventory||={}).girlPrescription=true;
      trail.workshop=step[1];
      return true;
    }
    delete trail.workshop;
    return true;
  }
  function destination(s){
    if(!active(s)||descended(s))return null;
    const stage=workshopStage(s);
    if(stage==='east'||stage==='cured')return 'eastVillage';
    if(stage&&stage!=='ask'||asked(s,'alden')||asked(s,'torren'))return 'alchemistWorkshop';
    return s.story.healerRescued?'healer':'shop';
  }
  const objectives=Object.freeze({
    'find-proof':'Look inside the herb book in the Alchemist’s workshop.',
    'show-proof':'Show the folded request to the Alchemist.',
    diplomacy:'Ask the Alchemist to trust you with the truth.',
    measure:'Help the Alchemist measure the order at his bench.',
    fill:'Finish filling the order at the Alchemist’s bench.',
    confess:'Ask the Alchemist what happened to the girl.',
    return:'Bring the three clues back to the Alchemist for the cure.',
    cured:'Take the cure below and find her before she loses herself.'
  });
  function recall(s){
    if(!active(s))return '';
    if(descended(s))return 'You carried the cure down Oren’s well steps. Her trail leads deeper.';
    const stage=workshopStage(s);
    if(stage==='east'){
      if(!evidenceFound(s,'brina'))return 'Follow the copper fox button to Brina’s bakery through the East Gate.';
      if(!evidenceFound(s,'oren'))return 'Ask Oren in his cottage about the girl’s hands.';
      return 'Ask Edra at the East Gate where the girl went.';
    }
    if(objectives[stage])return objectives[stage];
    if(asked(s,'torren')||asked(s,'alden'))return 'Ask the Alchemist at his workshop about the girl.';
    return 'You remember a girl and a brass compass, but not her face. Ask Alden or Torren about her.';
  }
  function cast(s,token){
    if(!eligible(s)||typeof token!=='string'||!token)return false;
    (s.story||={}).compassMemoryTaken=true;
    delete s.story.memoryRoadPace;
    (s.story.girlTrail||={}).roadSpell=token;
    return true;
  }
  function finish(s,token){
    if(!active(s)||s.story.girlTrail?.roadSpell!==token)return false;
    delete s.story.girlTrail.roadSpell;
    return true;
  }
  // The separate repair quest records earlier assistance for its own receipt.
  const helped=s=>[2,3,4].includes(Number(s?.story?.alchemistErrand))||asked(s,'workshopHelp');
  function ticket(storage,key,token){
    try{
      const data=JSON.parse(storage.getItem(ticketKey)||'null');
      return !!(token&&data?.[0]===key&&data?.[1]===token);
    }catch{return false;}
  }
  function fromEast(storage,key,token){
    try{return ticket(storage,key,token)&&JSON.parse(storage.getItem(ticketKey))[2]==='east';}
    catch{return false;}
  }
  return Object.freeze({picture,ticketKey,question,active,eligible,odds,interval,limit,schedule,advance,due,remaining,tracker,openRoad,fromEast,asked,route,blocked,available,mark,recall,destination,workshopStage,advanceWorkshop,evidenceFound,recordEvidence,readyForCure,hasCure,recordDescent,descended,cast,finish,helped,ticket});
});
