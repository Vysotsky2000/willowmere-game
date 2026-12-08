/* Canonical campaign order and access checks shared by overworld and interiors. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  if(root)root.WillowmereCampaign=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const chapters=Object.freeze([
    {id:'healer',name:'Healer’s Cottage',complete:'healerRescued',lead:'Free Alden and Moth at the Healer’s Cottage.',outcome:'Alden and Moth are safe. Alden can heal you here.',gate:''},
    {id:'tavern',name:'Lantern Tavern',complete:'tavernQuestComplete',lead:'Save the last candle at Lantern Tavern.',outcome:'The Last Candle burns steadily. Mara can open the tavern again.',gate:'Rescue Alden in the Healer’s Cottage first.'},
    {id:'library',name:'House of Books',complete:'libraryQuestComplete',lead:'Find the silver trail in the open book at the House of Books.',outcome:'A black root took light from a burning lamp. Torren signed the bell beside that lamp on the Root Map.',gate:'Finish the Last Candle and report back to Mara.'},
    {id:'shop',name:'Worn Shield',complete:'outfitterQuestComplete',lead:'Ask Torren at the Worn Shield about the bell on the Root Map.',outcome:'Torren’s gear is mended. He named Ilya, the bellkeeper who saw the lamps go dark.',gate:'Recover the Root Map in the House of Books first.'},
    {id:'forestCottage',name:'Bellkeeper’s Cottage',complete:'cottageComplete',lead:'Free Ilya at the Bellkeeper’s Cottage. He saw the lights go out.',outcome:'Ilya has his name back. He saw the alchemist following a root under a dark lamp.',gate:'Finish Torren’s Missing Buckles quest at the Worn Shield.'},
    {id:'alchemistWorkshop',name:'Alchemist’s Workshop',complete:'alchemistWorkshopComplete',lead:'Find the root the Alchemist saw at his Workshop.',outcome:'The Alchemist traced a root from his dark lamp to Garrick’s wall.',gate:'Restore Ilya’s name at the Bellkeeper’s Cottage first.'},
    {id:'gardenRoots',name:'Garrick’s Cottage',complete:'gardenRootsComplete',lead:'Follow the root under Garrick’s Cottage to find where the light goes.',outcome:'Stolen light ran along a root toward the Old Mill’s waterwheel.',gate:'Recover the Garden Survey Sketch from the Alchemist’s Workshop.'},
    {id:'mill',name:'Old Mill',complete:'sluiceWardenDefeated',lead:'Go beneath the Old Mill to free the stolen light.',outcome:'The mill roots held the garden’s light. You opened the watergate. Water tore the roots loose. Garrick’s lamp burns again.',gate:'Take the Old Mill rubbing from the copper ring beneath Garrick’s Cottage.'},
    {id:'eastVillage',name:'East Village',complete:'eastSunriseFreed',lead:'The roots are carrying daylight into East Village.',outcome:'The well has water again. The sounding plate marks the Third Arch beneath the Lower Cistern.',gate:'Open the watergate beneath the Old Mill.'}
  ].map(Object.freeze));
  const savedAccess={
    healer:['healerDoorOpen','healerRescued'],
    tavern:['tavernDoorOpen','tavernVisited','tavernRatScoutsDefeated','tavernRatsCleared','tavernClueRead','tavernShadeCleared','tavernQuestComplete'],
    library:['libraryVisited','libraryPageRead','libraryShadeDefeated','libraryCabinetOpen','libraryWraithDefeated','libraryQuestComplete'],
    shop:['shopDoorOpen','outfitterQuest','outfitterQuestComplete'],
    forestCottage:['cottageVisited','cottageJournalRead','cottageClockSet','cottageMirrorHeard','cottageBellTuned','cottageShadeDefeated','cottageComplete'],
    alchemistWorkshop:['alchemistWorkshopComplete'],
    gardenRoots:['gardenRootsComplete'],
    mill:['sluiceWardenDefeated'],
    eastVillage:['eastSunriseFreed']
  };
  const chapter=id=>chapters.find(c=>c.id===id);
  const grandfathered=(story,id)=>savedAccess[id].some(flag=>!!story[flag])||
    (id==='alchemistWorkshop'&&story.girlTrail?.alchemist===true);
  function chapterReady(save,id){
    const i=chapters.findIndex(c=>c.id===id);if(i<0)return false;
    const story=save?.story||{};
    if(id==='mill')return !!(story.sluiceWardenDefeated||(story.gardenRootsComplete&&save?.inventory?.millRootToken));
    if(id==='gardenRoots')return !!(grandfathered(story,id)||(story.alchemistWorkshopComplete&&save?.inventory?.gardenSurveySketch));
    return !!(i===0||story[chapters[i-1].complete]||grandfathered(story,id));
  }
  function canEnter(save,id){
    if(!chapter(id))return false;
    const story=save?.story||{};
    if(grandfathered(story,id))return true;
    return (id==='library'||id==='forestCottage'||id==='alchemistWorkshop'||id==='gardenRoots'||id==='mill'||id==='eastVillage')&&chapterReady(save,id);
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
    if(save?.testKit)return null;
    if(f.compassMemoryTaken)return 'You still have her compass. You can’t remember her face.';
    if(f.sisterCompass)return 'You remember your sister giving you the brass compass.';
    return null;
  }
  function workshopLead(save){
    const story=save?.story||{},beat=story.alchemistChase?.beat;
    if(story.alchemistSearch?.rescued||beat==='sketch'||beat==='done')return 'Ask the alchemist for his survey sketch.';
    const inPursuit=beat?beat!=='glass':story.alchemistSearch?.started||story.alchemistSearch?.clues>0;
    if(inPursuit)return 'Follow the alchemist’s trail inside the workshop.';
    return 'Enter the violet glass room on the right.';
  }
  function eastObjective(save,room){
    const s=save?.story||{};
    if(s.eastSunriseFreed)return 'Chapter complete · Your sounding plate marks the Third Arch of the Lower Cistern.';
    if(s.eastGuardianDefeated)return s.eastSluiceBalanced?'Pull the sluice lever to restore the well.':'Set the sluice so water runs back to the well.';
    if(s.eastGrateRaised)return room==='depth'?'Clear the bell roots blocking the sluice.':'Take the steps in the Well workroom to find the leak.';
    if(s.eastBellHeard)return 'Use the counterweights in the Well workroom to raise the grate.';
    if(s.eastBakeryLit)return room==='well'?'Draw up Oren’s bucket. Listen below.':'Enter the public Well workroom next to Oren’s cottage.';
    if(s.eastBrinaHeard)return 'Smother the Oven Briar to save Brina’s light.';
    if(room==='bakery')return 'Talk to Brina beside the oven.';
    if(room||s.eastVisited)return 'Find Brina’s bakery. Its window has gone dark.';
    return chapter('eastVillage').lead;
  }
  function describe(save){
    const story=save?.story||{};
    const millWon=!!story.sluiceWardenDefeated;
    // Some older heroes solved the room before its handoff item existed.
    // The original mill ending takes precedence over missing earlier flags.
    let next=millWon?(story.eastSunriseFreed?null:'eastVillage'):chapters.find(c=>!story[c.complete])?.id;
    if(next==='gardenRoots'&&!chapterReady(save,'gardenRoots'))next='alchemistWorkshop';
    if(next==='mill'&&!chapterReady(save,'mill'))next='gardenRoots';
    const current=chapter(next);
    let objective=next==='eastVillage'?eastObjective(save):current?.lead||'The Bell Beneath the Well · Chapter complete';
    if(next==='library'&&story.libraryPageRead)objective='Follow the silver trail through the House of Books.';
    if(next==='shop'&&story.outfitterQuest)objective='Mend the gear at the Worn Shield so Torren’s neighbours can wear it.';
    if(next==='forestCottage'&&story.cottageShadeDefeated)objective='Ask Ilya at the Bellkeeper’s Cottage about the lost light.';
    if(next==='alchemistWorkshop'&&story.alchemistWorkshopComplete)objective='Collect the survey sketch at the Alchemist’s Workshop.';
    if(next==='gardenRoots'&&story.gardenRootsComplete)objective='Collect the Old Mill rubbing at Garrick’s Cottage.';
    const previous=current?chapters[chapters.indexOf(current)-1]:chapter('eastVillage');
    let discovery=previous?.outcome||'Shadows have trapped the healer behind his door.';
    if(next==='eastVillage'&&story.eastBakeryLit)discovery='Brina’s oven lights the bakery again. Its roots led to the dry well.';
    if(next==='eastVillage'&&story.eastBellHeard)discovery='The bucket came up dry. A bell answered from under the grate.';
    if(next==='eastVillage'&&story.eastGuardianDefeated)discovery='The guardian has fallen. A sliver of dawn shines between its roots.';
    if(next==='tavern')discovery='Alden and Moth are safe. Mara’s last candle is going dark too.';
    if(next==='library')discovery='You saved Mara’s last candle. She saw the same silver trail in a book.';
    if(next==='library'&&story.libraryPageRead)discovery='The page explains the silver trail. A black root drank light from a burning lamp.';
    if(next==='gardenRoots'&&story.gardenLightEaterSeen)discovery='The flower took your lantern’s light. Its roots run under Garrick’s wall.';
    if(next==='gardenRoots'&&story.gardenRootsComplete)discovery=chapter('gardenRoots').outcome;
    const details={
      healer: !save?.inventory?.lockpickTools?'Win an outdoor battle to find the lockpicks and cottage map.':
        'Use the lockpicks at the cottage door. No training required; Open Lock skill helps.',
      tavern:'At the door, pick the iron lock or break the boards with a Strength check.',
      shop:'At the door, pick the iron lock or break the boards with a Strength check.'
    };
    return {next,objective,discovery,purpose:'Find what is stealing Willowmere’s light—and stop it.',sisterLead:sisterLead(save),testKit:false,houses:chapters.map((c,i)=>{
      const enter=canEnter(save,c.id),ready=chapterReady(save,c.id),completed=!!story[c.complete],current=next===c.id;
      const status=completed?'Completed':enter?'Open':ready?(current?'Next':'Barred'):'Locked';
      const lead=c.id==='alchemistWorkshop'?workshopLead(save):c.id==='eastVillage'?eastObjective(save):c.lead;
      const detail=completed?c.outcome:enter?lead:ready?details[c.id]:c.gate;
      return {...c,number:i+1,enter,ready,completed,current,status,detail};
    })};
  }
  return Object.freeze({chapters,chapterReady,canEnter,healerLock,healerLockProgress,healerLockResult,settleHealerAmbush,HEALER_AMBUSH_FOE,compassAvailable,keepSisterCompass,sisterLead,workshopLead,eastObjective,describe});
});
