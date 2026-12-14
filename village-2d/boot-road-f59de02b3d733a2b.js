
/* village-campaign.js */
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

;

/* indoor-joystick.js */
/* Touch-friendly 360-degree thumbstick for Willowmere exploration. */
(()=>{'use strict';
const css=`
.wm-joystick{position:relative;isolation:isolate;flex:none;width:122px;height:122px;min-width:122px;min-height:122px;border-radius:50%;pointer-events:auto;touch-action:none;user-select:none;cursor:grab;display:grid;place-items:center;border:2px solid #b39b705e;background:radial-gradient(circle at 45% 38%,#48606b66 0%,#162e3bdc 58%,#07121be8 100%);box-shadow:0 8px 30px #000b,inset 0 0 0 11px #0b1d2d66,inset 0 0 0 25px #947b3730}
.wm-joystick::before{content:'';position:absolute;inset:24px;border:1px dashed #ba9e6c6b;border-radius:50%;pointer-events:none}
.wm-joystick-knob{position:absolute;left:50%;top:50%;width:52px;height:52px;border:1px solid #e2c58b;border-radius:50%;background:radial-gradient(circle at 36% 28%,#a38e65,#536b67 42%,#20323c 85%);box-shadow:0 4px 13px #000c,inset 0 2px 4px #fff2;display:grid;place-items:center;color:#f4d9a8;font-size:22px;transform:translate(-50%,-50%) translate(var(--jx,0px),var(--jy,0px));pointer-events:none}
.wm-joystick-label{position:absolute;bottom:5px;color:#d6bf8e;font:600 9px system-ui,sans-serif;letter-spacing:.2em;pointer-events:none}
.wm-joystick:focus-visible{outline:3px solid #f0d69b;outline-offset:3px}.wm-joystick.dragging{border-color:#e0c78b;box-shadow:0 8px 35px #000b,0 0 22px #c6a35a3b,inset 0 0 0 11px #0b1d2d66}
@media(max-height:580px){.wm-joystick{width:98px;height:98px;min-width:98px;min-height:98px}.wm-joystick-knob{width:43px;height:43px}.wm-joystick::before{inset:18px}}`;
function ensureStyle(){if(document.querySelector('#wm-joystick-style'))return;const el=document.createElement('style');el.id='wm-joystick-style';el.textContent=css;document.head.append(el);}
function attach(root,onMove){ensureStyle();let x=0,y=0,active=null;
 const knob=root.querySelector('.wm-joystick-knob');
 function set(clientX,clientY){const r=root.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2,range=Math.max(24,Math.min(r.width,r.height)/2-25),dx=(clientX-cx)/range,dy=(clientY-cy)/range,len=Math.hypot(dx,dy),scale=len>1?1/len:1;
  x=dx*scale;y=dy*scale;if(Math.hypot(x,y)<.12){x=0;y=0;}
  knob.style.setProperty('--jx',x*range+'px');knob.style.setProperty('--jy',y*range+'px');onMove?.(x,y);
 }
 function reset(){active=null;x=0;y=0;root.classList.remove('dragging');knob.style.setProperty('--jx','0px');knob.style.setProperty('--jy','0px');onMove?.(0,0);}
 root.addEventListener('pointerdown',e=>{if(active!==null||(e.pointerType==='mouse'&&e.button!==0))return;e.preventDefault();active=e.pointerId;root.setPointerCapture(e.pointerId);root.classList.add('dragging');set(e.clientX,e.clientY);});
 root.addEventListener('pointermove',e=>{if(e.pointerId===active){e.preventDefault();set(e.clientX,e.clientY);}});
 for(const event of ['pointerup','pointercancel','lostpointercapture'])root.addEventListener(event,e=>{if(active===e.pointerId)reset();});
 root.addEventListener('keydown',e=>{const mapping={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};if(mapping[e.key]){e.preventDefault();const [xx,yy]=mapping[e.key];x=xx;y=yy;knob.style.setProperty('--jx',xx*24+'px');knob.style.setProperty('--jy',yy*24+'px');onMove?.(x,y);}});
 root.addEventListener('keyup',e=>{if(e.key.startsWith('Arrow'))reset();});
 return {get x(){return x;},get y(){return y;},get magnitude(){return Math.hypot(x,y);},reset};
}
window.WillowmereIndoorJoystick={attach};
})();

;

/* village-2d/road-centerlines-v1.js */
// Willowmere: image-measured dirt/cobble centreline survey; generated by refine_road_centerlines.py.
// At Ilya’s garden fence use the same dry northern bend as the verified story route.
window.preciseRoadLines=[[[251.0,217.0],[263.5,220.2],[276.7,221.5],[289.5,227.1],[298.8,237.5],[304.1,249.5],[306.0,263.9],[306.6,276.2],[307.1,288.4],[309.6,299.8],[316.1,309.1],[323.6,320.3],[329.3,332.7],[335.0,345.0],[346.6,351.8],[358.2,358.6],[370.9,361.9],[384.5,359.6],[398.4,365.3],[411.5,367.0],[423.3,369.3],[435.0,375.7],[447.0,380.1],[459.2,382.5],[470.2,389.2],[481.9,394.6],[494.4,398.1],[506.8,401.6],[520.5,401.4],[534.6,401.6],[549.3,399.8],[557.0,398.0]],[[335.0,345.0],[338.2,361.5],[344.7,380.2],[327.3,384.3],[315.9,392.9],[311.1,406.1],[312.3,418.6],[307.4,424.7],[289.2,433.5],[270.1,435.6],[255.9,434.0],[243.3,434.0],[231.0,436.0],[219.8,434.0],[208.6,432.0],[203.0,431.0]],[[557.0,398.0],[566.6,386.7],[574.2,375.2],[575.8,363.5],[576.4,352.0],[579.0,340.3],[579.9,327.7],[575.3,315.1],[572.0,309.0]],[[557.0,398.0],[557.9,411.1],[562.7,424.0],[563.6,437.2],[562.2,450.6],[562.5,464.0],[562.8,477.1],[564.9,489.7],[568.9,501.9],[569.2,515.7],[576.7,526.7],[587.2,535.5],[597.7,544.3],[604.0,547.0],[611.5,545.5],[624.7,544.0],[637.6,544.5],[648.0,548.4],[657.5,552.2],[669.1,556.3],[681.8,558.6],[694.4,558.8],[706.6,559.0],[718.1,553.3],[730.6,551.6],[743.4,551.8],[757.0,558.0]],[[753.0,401.0],[758.7,411.6],[764.4,422.1],[770.1,432.7],[775.0,443.7],[779.0,455.1],[783.0,466.6],[787.0,478.0],[787.8,491.6],[788.6,505.2],[786.8,517.6],[782.4,528.8],[778.0,540.0],[766.2,547.5],[757.0,558.0]],[[753.0,401.0],[766.2,398.2],[779.4,395.4],[791.9,392.0],[803.6,388.0],[816.6,387.8],[829.4,385.5],[841.2,379.3],[852.6,373.3],[864.8,369.2],[875.6,364.2],[886.4,359.9],[897.4,355.6],[907.2,347.5],[917.4,339.4],[929.0,335.0],[929.0,322.2],[929.0,309.4],[929.0,303.0]],[[753.0,401.0],[760.2,389.6],[765.4,376.8],[763.3,362.8],[756.4,351.4],[752.0,341.2],[754.2,330.9],[760.6,320.0],[760.9,309.2],[761.5,297.1],[760.5,282.4],[761.8,268.2],[761.4,255.0],[760.8,240.7],[757.5,225.3],[756.6,210.9],[752.1,198.4],[748.9,187.6],[741.8,177.4],[732.9,168.8],[718.7,157.5],[716.3,144.9],[724.0,132.0]],[[929.0,335.0],[932.5,347.2],[934.8,354.7],[943.6,347.8],[954.0,346.5],[962.3,348.1],[970.3,348.1],[981.7,346.1],[996.0,345.3],[1010.0,349.8],[1023.0,353.3],[1035.2,355.8],[1047.2,358.2],[1059.4,361.1],[1070.2,368.4],[1081.5,373.7],[1094.0,375.7],[1105.7,380.1],[1117.1,384.4],[1128.1,388.5],[1141.0,392.0],[1154.8,393.8],[1166.6,397.1],[1176.4,400.7],[1188.2,404.3],[1200.0,408.0],[1212.0,401.0],[1224.0,394.0],[1222.3,380.7],[1220.7,367.3],[1219.0,354.0]],[[231.0,436.0],[217.8,431.5],[205.0,431.1],[192.5,432.6],[178.7,436.4],[166.7,445.2],[156.1,453.2],[144.1,462.6],[140.1,476.2],[136.9,487.9],[137.6,500.8],[141.0,512.9],[146.9,524.0],[152.9,535.4],[145.0,549.0],[151.0,552.3],[157.0,555.6],[163.0,558.9],[169.0,562.1],[175.0,565.4],[181.0,568.7],[187.0,572.0],[193.3,572.2],[199.7,572.4],[206.0,572.7],[212.3,572.9],[218.7,573.1],[225.0,573.3],[231.3,573.6],[237.7,573.8],[244.0,574.0],[250.6,574.4],[257.1,574.9],[263.7,575.3],[270.2,575.8],[276.8,576.2],[283.2,578.7],[296.0,581.5],[303.0,578.0],[308.7,583.8],[320.7,591.3],[333.4,597.0],[347.7,601.0],[363.1,601.9],[377.4,599.6],[390.3,595.4],[402.9,589.2],[415.4,583.1],[422.0,582.0],[428.4,579.0],[441.5,575.0],[455.5,577.0],[469.5,579.0],[483.3,578.9],[496.7,576.4],[509.8,573.3],[522.8,570.3],[534.9,563.4],[547.1,556.5],[559.4,551.8],[572.0,549.3],[584.5,546.8],[597.4,546.3],[604.0,547.0]],[[422.0,582.0],[432.7,580.0],[438.0,582.0]],[[757.0,558.0],[766.5,547.0],[778.2,541.5],[789.8,537.0],[800.8,531.6],[812.3,524.0],[819.7,534.4],[828.3,540.8],[839.7,546.5],[849.8,553.9],[860.2,557.4],[870.8,561.2],[881.5,562.0],[894.9,564.0],[908.9,564.0],[922.5,563.0],[935.7,563.0],[948.9,563.0],[962.1,563.0],[975.7,566.7],[989.3,568.3],[1003.0,570.0],[1015.9,572.5],[1028.8,575.0],[1039.8,581.0],[1052.0,587.8],[1060.2,600.1],[1067.4,611.4],[1076.0,621.3],[1084.2,630.5],[1091.1,640.9],[1097.9,651.4],[1102.0,656.0],[1104.9,661.7],[1113.6,670.4],[1122.3,679.1],[1128.0,682.0]],[[1128,682],[1154,681],[1184,673],[1214,665],[1249,661],[1282,665],[1315,673],[1345,682],[1374,683],[1398,681],[1425,675],[1457,668],[1492,659],[1521,650]],[[1102.0,656.0],[1101.5,668.0],[1101.0,680.0],[1094.2,689.2],[1088.8,699.8],[1080.8,708.6],[1071.5,717.0],[1060.0,721.7],[1047.7,723.2],[1036.6,726.4],[1025.2,727.4],[1013.9,728.2],[1002.9,729.0],[990.1,730.4],[976.5,728.0],[964.9,724.4],[953.6,722.8],[941.2,723.0],[927.8,727.0],[915.6,727.4],[904.6,730.2],[894.1,730.9],[883.9,734.0],[873.3,737.1],[863.7,742.7],[854.3,748.8],[843.6,753.3],[831.7,757.5],[821.0,761.1],[810.4,764.9],[798.0,770.3],[787.4,779.2],[775.5,786.6],[763.8,793.8],[752.3,800.3],[739.2,802.4],[726.5,804.3],[714.6,805.9],[702.5,807.5],[691.2,810.9],[679.5,812.2],[670.2,815.0],[658.7,813.8],[645.9,812.7],[633.4,810.5],[619.3,811.0],[605.3,811.3],[592.4,809.6],[579.4,807.9],[565.8,804.9],[553.3,800.3],[542.8,796.5],[538.0,795.0]],[[303.0,578.0],[309.0,591.3],[318.7,599.7],[329.3,606.8],[340.5,615.1],[350.2,624.9],[355.3,636.9],[357.3,649.3],[357.2,662.0],[357.0,674.2],[353.5,686.5],[352.1,699.0],[351.2,711.2],[348.2,723.3],[344.0,728.0],[343.1,735.3],[336.3,746.8],[329.6,758.1],[315.2,763.0],[305.9,771.3],[293.7,774.7],[280.3,776.4],[266.1,776.5],[251.8,777.0],[237.5,777.4],[225.5,779.3],[216.4,780.5],[205.9,781.6],[192.9,790.5],[179.5,803.5],[174.0,795.0]],[[344.0,728.0],[354.0,736.0],[364.0,744.0],[374.0,750.0],[384.0,756.0],[394.2,762.0],[405.6,766.3],[416.9,768.3],[427.4,767.2],[439.5,764.5],[452.1,763.8],[464.4,773.3],[475.7,783.7],[486.4,793.1],[498.4,800.7],[511.4,802.8],[524.4,800.9],[538.0,795.0]],[[538.0,795.0],[541.2,805.8],[546.3,816.1],[553.1,826.9],[557.5,839.1],[560.0,852.9],[557.9,865.6],[555.7,877.6],[550.9,889.7],[544.1,900.3],[537.5,910.6],[528.8,921.9],[518.5,932.0],[507.6,939.7],[495.6,945.6],[483.3,949.1],[458.0,936.0],[422.1,960.0],[409.8,964.0],[397.0,970.0]],[[1200.0,408.0],[1212.4,408.4],[1224.4,410.8],[1236.1,412.7],[1247.7,414.0],[1259.2,417.3],[1265.0,418.0],[1270.6,419.6],[1276.2,421.2],[1281.8,422.8],[1287.4,424.4],[1293.0,426.0],[1296.8,430.6],[1300.6,435.2],[1304.4,439.8],[1308.2,444.4],[1312.0,449.0],[1313.6,455.2],[1315.2,461.4],[1316.8,467.6],[1318.4,473.8],[1320.0,480.0],[1320.8,486.8],[1321.6,493.6],[1322.4,500.4],[1323.2,507.2],[1324.0,514.0],[1322.0,519.7],[1320.0,525.3],[1318.0,531.0],[1316.0,536.7],[1314.0,542.3],[1312.0,548.0],[1313.7,553.7],[1315.3,559.3],[1317.0,565.0],[1311.7,568.0],[1306.3,571.0],[1301.0,574.0],[1297.2,578.2],[1293.4,582.4],[1289.6,586.6],[1285.8,590.8],[1282.0,595.0],[1276.5,599.0],[1271.0,603.0],[1265.5,607.0],[1260.0,611.0]],[[1102.0,656.0],[1101.0,645.3],[1098.7,632.2],[1106.1,618.7],[1119.8,613.6],[1134.4,612.5],[1148.3,614.0],[1158.3,610.7],[1166.5,610.3],[1175.9,609.8],[1186.0,611.0],[1196.5,609.8],[1207.6,606.5],[1219.5,604.8],[1233.2,604.8],[1247.3,605.7],[1260.0,611.0]]];

;

/* village-2d/river-dive.js */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.WillowmereDive=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const spot=Object.freeze({x:1301,y:574,radius:26});
  const maxBreath=5;
  const names=Object.freeze(['Just below the surface','Between the reeds','At the riverbed']);
  function at(hero,passable){
    return Math.hypot(hero.x-spot.x,hero.y-spot.y)<=spot.radius&&passable(spot);
  }
  function begin(){return {depth:0,breath:maxBreath,reachedBed:false,end:null};}
  function move(run,action){
    if(!run||run.end)return run;
    if(action==='surface')return {...run,end:'surface'};
    const next=run.depth+(action==='deeper'?1:action==='shallower'?-1:0);
    if(!['deeper','shallower'].includes(action)||next<0||next>=names.length)return run;
    const breath=run.breath-1;
    return {...run,depth:next,breath,reachedBed:run.reachedBed||next===names.length-1,end:breath===0?'air':null};
  }
  function learned(save){return save?.story?.riverDiveLearned===true;}
  function finish(save,run){
    if(!save||save.testKit||learned(save)||run?.end!=='surface'||!run.reachedBed)return false;
    save.story={...save.story,riverDiveLearned:true};
    return true;
  }
  return {spot,maxBreath,names,at,begin,move,learned,finish};
});

;
