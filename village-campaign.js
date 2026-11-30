/* Canonical campaign order and access checks shared by overworld and interiors. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  if(root)root.WillowmereCampaign=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const chapters=Object.freeze([
    {id:'healer',name:'Healer’s Cottage',complete:'healerRescued',lead:'Free Alden and Moth. Alden points you toward the tavern.',gate:''},
    {id:'tavern',name:'Lantern Tavern',complete:'tavernQuestComplete',lead:'Help Mara save the Last Candle. She sends you to the House of Books.',gate:'Rescue Alden in the Healer’s Cottage first.'},
    {id:'library',name:'House of Books',complete:'libraryQuestComplete',lead:'Recover the Root Map from the Inkbound Librarian. The trail leads to Torren.',gate:'Finish the Last Candle and report back to Mara.'},
    {id:'shop',name:'Worn Shield',complete:'outfitterQuestComplete',lead:'Help Torren repair the Missing Buckles. He points you to the Bellkeeper.',gate:'Recover the Root Map in the House of Books first.'},
    {id:'forestCottage',name:'Bellkeeper’s Cottage',complete:'cottageComplete',lead:'Investigate Ilya’s stolen name in the southern woods.',gate:'Finish Torren’s Missing Buckles quest at the Worn Shield.'},
    {id:'alchemistWorkshop',name:'Alchemist’s Workshop',complete:'alchemistWorkshopComplete',lead:'Enter the violet glass room on the right.',gate:'Restore Ilya’s name at the Bellkeeper’s Cottage first.'},
    {id:'gardenRoots',name:'Beneath Garrick’s Garden',complete:'gardenRootsComplete',lead:'Use the survey sketch to inspect the root markings beneath the stone wall.',gate:'Recover the Garden Survey Sketch from the Alchemist’s Workshop.'}
  ].map(Object.freeze));
  const savedAccess={
    healer:['healerDoorOpen','healerRescued'],
    tavern:['tavernDoorOpen','tavernVisited','tavernRatScoutsDefeated','tavernRatsCleared','tavernClueRead','tavernShadeCleared','tavernQuestComplete'],
    library:['libraryVisited','libraryPageRead','libraryShadeDefeated','libraryCabinetOpen','libraryWraithDefeated','libraryQuestComplete'],
    shop:['shopDoorOpen','outfitterQuest','outfitterQuestComplete'],
    forestCottage:['cottageVisited','cottageJournalRead','cottageClockSet','cottageMirrorHeard','cottageBellTuned','cottageShadeDefeated','cottageComplete'],
    alchemistWorkshop:['alchemistWorkshopComplete'],
    gardenRoots:['gardenRootsComplete']
  };
  const chapter=id=>chapters.find(c=>c.id===id);
  const grandfathered=(story,id)=>savedAccess[id].some(flag=>!!story[flag]);
  function chapterReady(save,id){
    const i=chapters.findIndex(c=>c.id===id);if(i<0)return false;
    const story=save?.story||{};
    if(id==='gardenRoots')return !!(grandfathered(story,id)||(story.alchemistWorkshopComplete&&save?.inventory?.gardenSurveySketch));
    return !!(i===0||story[chapters[i-1].complete]||grandfathered(story,id));
  }
  function canEnter(save,id){
    if(!chapter(id))return false;
    const story=save?.story||{};
    if(grandfathered(story,id))return true;
    return (id==='library'||id==='forestCottage'||id==='alchemistWorkshop'||id==='gardenRoots')&&chapterReady(save,id);
  }
  function healerLock(save){
    if(canEnter(save,'healer'))return 'open';
    if(!save?.inventory?.lockpickTools)return 'tools';
    return 'check';
  }
  const HEALER_AMBUSH_FOE='rat';
  function healerLockProgress(save){
    const story=save?.story||{};
    const count=Number(story.healerLockFailures);
    const failures=Number.isFinite(count)?Math.min(4,Math.max(0,Math.floor(count))):0;
    const ambush=story.healerLockAmbush==='spent'?'spent':story.healerLockAmbush==='pending'?'pending':null;
    return {failures,bonus:failures,ambush};
  }
  function healerLockResult(save,success){
    if(healerLock(save)!=='check'||healerLockProgress(save).ambush==='pending')return null;
    const story=save.story||(save.story={}),progress=healerLockProgress(save);
    if(success===true){
      story.healerDoorOpen=true;
      delete story.healerLockFailures;
    }else if(success===false){
      story.healerLockFailures=Math.min(4,progress.failures+1);
      if(!progress.ambush&&story.healerLockFailures===2)story.healerLockAmbush='pending';
    }else return null;
    return healerLockProgress(save);
  }
  function settleHealerAmbush(save){
    if(healerLock(save)!=='check'||healerLockProgress(save).ambush!=='pending')return false;
    save.story.healerLockAmbush='spent';
    return true;
  }
  function compassAvailable(save){
    const f=save?.story||{};
    return !save?.testKit&&(f.sisterCompass===true||(!f.cottageComplete&&(f.forgeRescue==='free'||f.outfitterQuestComplete===true)));
  }
  function keepSisterCompass(save){
    if(!compassAvailable(save)||save.story?.sisterCompass===true)return false;
    (save.story||={}).sisterCompass=true;
    (save.inventory||={}).sisterCompass=true;
    return true;
  }
  function sisterLead(save){
    const f=save?.story||{};
    if(!f.sisterCompass||save.testKit)return null;
    if(f.sluiceWardenDefeated)return 'You found her mark under the Old Mill.';
    if(f.gardenRootsComplete)return 'Look for her trail under the Old Mill.';
    if(f.alchemistWorkshopComplete)return 'Follow her sketch to Garrick’s garden.';
    if(f.cottageComplete)return 'She went to the Alchemist’s Workshop.';
    if(f.outfitterQuestComplete)return 'Find your sister. Ask Ilya where she went.';
    return 'Find your sister. Finish Torren’s repairs to reach Ilya.';
  }
  function workshopLead(save){
    const story=save?.story||{},beat=story.alchemistChase?.beat;
    if(story.alchemistSearch?.rescued||beat==='sketch'||beat==='done')return 'Ask the alchemist for his survey sketch.';
    const inPursuit=beat?beat!=='glass':story.alchemistSearch?.started||story.alchemistSearch?.clues>0;
    if(inPursuit)return 'Follow the alchemist’s trail inside the workshop.';
    return chapter('alchemistWorkshop').lead;
  }
  function describe(save){
    const story=save?.story||{};
    const next=chapters.find(c=>!story[c.complete])?.id||null;
    const details={
      healer: !save?.inventory?.lockpickTools?'Win an outdoor battle to find the lockpicks and cottage map.':
        'Use the lockpicks at the cottage door. No training required; Open Lock skill helps.',
      tavern:'At the door, pick the iron lock or break the boards with a Strength check.',
      shop:'At the door, pick the iron lock or break the boards with a Strength check.'
    };
    return {next,sisterLead:sisterLead(save),testKit:false,houses:chapters.map((c,i)=>{
      const enter=canEnter(save,c.id),ready=chapterReady(save,c.id),completed=!!story[c.complete],current=next===c.id;
      const status=completed?'Completed':enter?'Open':ready?(current?'Next':'Barred'):'Locked';
      const lead=c.id==='alchemistWorkshop'?workshopLead(save):c.lead;
      const detail=completed?'Quest complete. You can revisit.':enter?lead:ready?details[c.id]:c.gate;
      return {...c,number:i+1,enter,ready,completed,current,status,detail};
    })};
  }
  return Object.freeze({chapters,chapterReady,canEnter,healerLock,healerLockProgress,healerLockResult,settleHealerAmbush,HEALER_AMBUSH_FOE,compassAvailable,keepSisterCompass,sisterLead,workshopLead,describe});
});
