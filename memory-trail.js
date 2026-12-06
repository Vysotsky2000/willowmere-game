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
  const eligible=save=>!!(save&&!save.testKit&&!save.story?.compassMemoryTaken&&
    (save.story?.outfitterQuestComplete||save.story?.cottageComplete||save.story?.sluiceWardenDefeated));
  const asked=(s,id)=>s?.story?.girlTrail?.[id]===true;
  const route=Object.freeze({
    alden:'A girl came from the East Gate. Ask the alchemist. He used to help people from that lane.',
    torren:'I saw a girl by the East Gate. She asked where the alchemist lived.',
    brina:'I saw her when the lamps went out. She was walking toward the East Gate.',
    oren:'A girl asked where this root went. She wore a cloak with a brass clasp.',
    edra:'I saw her go past this gate. She asked for a potion first. The alchemist knows more.',
    alchemist:'She came for a potion months ago. She said she was changing. I saw what the dark had done to her. I was afraid, so I turned her away.',
    alchemistLead:'She was trying to stop the change. She left for the East Gate. I should have gone after her.'
  });
  const blocked=Object.freeze({
    brina:'I’m sorry. I can’t think while that thing is in my oven.',
    oren:'The roots are under our feet. Help me open the grate, then we can talk.',
    edra:'Not while the roots are feeding. Bring back some light first.'
  });
  function available(s,id){
    if(!active(s)||!Object.hasOwn(route,id)||id==='alchemistLead')return false;
    const f=s.story;
    if(id==='brina')return !!f.eastBakeryLit;
    if(id==='oren')return !!f.eastGrateRaised;
    if(id==='edra')return !!f.eastSunriseFreed;
    if(id==='alchemist')return !!(f.alchemistSearch?.rescued||f.alchemistWorkshopComplete);
    return id==='alden'?!!f.healerRescued:true;
  }
  function mark(s,id){
    if(!available(s,id))return false;
    (s.story.girlTrail||={})[id]=true;
    return true;
  }
  function recall(s){
    if(!active(s))return '';
    if(asked(s,'alchemist')&&asked(s,'edra'))return 'The girl passed the East Gate. The alchemist turned her away. Keep her trail in mind as you search below.';
    if(asked(s,'edra'))return 'Edra saw the girl go past the East Gate after asking for a potion. Ask the alchemist what happened.';
    if(asked(s,'alchemist'))return 'The alchemist turned the girl away. Ask Edra what happened at the East Gate.';
    if(asked(s,'brina')||asked(s,'oren'))return 'People saw the girl near the East Gate. Get the dawn back so Edra will talk.';
    if(asked(s,'torren')||asked(s,'alden'))return 'The girl was seen by the East Gate. Ask the alchemist and look for witnesses in East Village.';
    return 'You remember a girl and a brass compass, but not her face. Ask Alden or Torren about her.';
  }
  function cast(s,token){
    if(!eligible(s)||typeof token!=='string'||!token)return false;
    s.story.compassMemoryTaken=true;
    (s.story.girlTrail||={}).roadSpell=token;
    return true;
  }
  function finish(s,token){
    if(!active(s)||s.story.girlTrail?.roadSpell!==token)return false;
    delete s.story.girlTrail.roadSpell;
    return true;
  }
  // Existing sample and repair rewards are evidence of trust; neither has to
  // be repeated. Diplomacy is the other route, not a prerequisite for favors.
  const helped=s=>[2,3,4].includes(Number(s?.story?.alchemistErrand))||
    asked(s,'workshopHelp');
  function ticket(storage,key,token){
    try{
      const data=JSON.parse(storage.getItem(ticketKey)||'null');
      return !!(token&&data?.[0]===key&&data?.[1]===token);
    }catch{return false;}
  }
  return Object.freeze({picture,ticketKey,question,active,eligible,asked,route,blocked,available,mark,recall,cast,finish,helped,ticket});
});
