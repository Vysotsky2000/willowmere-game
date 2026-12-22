import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import campaign from '../village-campaign.js';
import memory from '../memory-trail.js';
import pacing from '../village-2d/encounter-pacing.js';
import fishing from '../assets/river-fishing.js';
const html=readFileSync(new URL('../village-2d/index.html',import.meta.url),'utf8');
const files={healer:'healer',tavern:'tavern',library:'house-books',shop:'shop',forestCottage:'forest-cottage',alchemistWorkshop:'alchemist-workshop',gardenRoots:'garden-roots'};
const ids=[...Object.keys(files),'mill','eastVillage'];
const beforeMill=campaign.chapters.slice(0,campaign.chapters.findIndex(c=>c.id==='mill'));
const values=(story,inventory={})=>campaign.describe({story,inventory}).houses.map(h=>h.status);
test('The nine chapters advance one real objective at a time, with physical barricades still closed',()=>{
 const story={};
 assert.deepEqual(values(story),['Next','Locked','Locked','Locked','Locked','Locked','Locked','Locked','Locked']);
 story.healerDoorOpen=true;assert.deepEqual(values(story),['Open','Locked','Locked','Locked','Locked','Locked','Locked','Locked','Locked']);
 story.healerRescued=true;assert.deepEqual(values(story),['Completed','Next','Locked','Locked','Locked','Locked','Locked','Locked','Locked']);
 story.tavernDoorOpen=true;story.tavernShadeCleared=true;
 assert.deepEqual(values(story),['Completed','Open','Locked','Locked','Locked','Locked','Locked','Locked','Locked']);
 story.tavernQuestComplete=true;assert.deepEqual(values(story),['Completed','Completed','Open','Locked','Locked','Locked','Locked','Locked','Locked']);
 story.libraryQuestComplete=true;assert.deepEqual(values(story),['Completed','Completed','Completed','Next','Locked','Locked','Locked','Locked','Locked']);
 story.shopDoorOpen=true;assert.deepEqual(values(story),['Completed','Completed','Completed','Open','Locked','Locked','Locked','Locked','Locked']);
 story.outfitterQuestComplete=true;assert.deepEqual(values(story),['Completed','Completed','Completed','Completed','Open','Locked','Locked','Locked','Locked']);
 story.cottageComplete=true;
 assert.deepEqual(values(story),['Completed','Completed','Completed','Completed','Completed','Open','Locked','Locked','Locked']);
 story.alchemistWorkshopComplete=true;
 assert.deepEqual(values(story),['Completed','Completed','Completed','Completed','Completed','Completed','Locked','Locked','Locked']);
 assert.deepEqual(values(story,{gardenSurveySketch:true}),['Completed','Completed','Completed','Completed','Completed','Completed','Open','Locked','Locked']);
 story.gardenRootsComplete=true;
 assert.equal(campaign.describe({story}).next,'gardenRoots','collect a missing rubbing without repeating the puzzle');
 const inventory={millRootToken:true};
 assert.equal(campaign.describe({story,inventory}).next,'mill');
 assert.deepEqual(values(story,inventory).slice(-2),['Open','Locked']);
 story.sluiceWardenDefeated=true;
 assert.equal(campaign.describe({story}).next,'eastVillage');
 assert.deepEqual(values(story).slice(-2),['Completed','Open']);
 story.eastSunriseFreed=true;
 assert.deepEqual(values(story),ids.map(()=> 'Completed'));
 assert.equal(campaign.describe({story}).next,null);
 assert(ids.every(id=>campaign.canEnter({story},id)));
});
test('Grandfathered revisits remain; the retired flag bypasses no chapter',()=>{
 const save={story:{libraryVisited:true,outfitterQuest:'active',cottageJournalRead:true}};
 assert.deepEqual(values(save.story),['Next','Locked','Open','Open','Open','Locked','Locked','Locked','Locked']);
 assert.equal(campaign.describe(save).next,'healer');
 assert.deepEqual(values({libraryQuestComplete:true}),['Next','Locked','Completed','Barred','Locked','Locked','Locked','Locked','Locked']);
 assert.deepEqual(campaign.describe({...save,testKit:true}).houses.map(h=>h.status),values(save.story));
 assert.deepEqual(campaign.describe(save).houses.map(h=>h.completed),ids.map(()=>false));
 assert.equal(campaign.healerLock({level:1,skills:{'Open Lock':3},inventory:{lockpickTools:true}}),'check');
 assert.match(campaign.describe({level:1,skills:{'Open Lock':3},inventory:{lockpickTools:true}}).houses[0].detail,/No training required/);
 assert.equal(campaign.healerLock({level:2,skills:{'Open Lock':1},inventory:{lockpickTools:true}}),'check');
});
test('Map opens once the handler is ready, pins share real door coordinates, selected routes respect shared gates',()=>{
 const start=html.indexOf('    const campaignBuilding=');
 const end=html.indexOf('    function within(',start);
 const placements=Object.fromEntries(ids.filter(id=>id!=='mill').map(id=>[id,html.match(new RegExp(`id:'${id==='alchemistWorkshop'?'alchemist':id==='gardenRoots'?'gardener':id}',name:[^\\n]+?entry:\\[(\\d+),(\\d+)\\]`)).slice(1).map(Number)]));
 placements.mill=html.match(/millEntry\s*=\s*\[(\d+),\s*(\d+)\]/).slice(1).map(Number);
 assert.deepEqual(placements,{healer:[438,563],tavern:[557,308],library:[923,296],shop:[602,803],forestCottage:[397,970],alchemistWorkshop:[1215,354],gardenRoots:[926,721],mill:[1472,646],eastVillage:[1512,653]});
 let state={story:{}}, rendered='', focusSelector='', clearedRoad=0;
 const fishingArt=[];
 class Image {set src(value){fishingArt.push([value,this.fetchPriority]);}}
 const context={Image,escapeText:value=>String(value),countryGates:{},window:{},sketchRoadId:'garrick-cottage',fishingRoadId:'fishing-bank',pausedCampaignRoad:null,pausedFishingBattleSpent:false,resumeStableButton:{hidden:false},clearPausedCampaignRoad(){clearedRoad++;},canRide:false,mounted:false,forestLight:'torchlit',hero:{x:787,y:544},W:1536,H:1024,campaign,pacing,fishing,developerMode:false,closeSheet(){},fishHere:()=>false,toast(){},
  villagePlaces:Object.entries(placements).map(([id,entry])=>({id:id==='alchemistWorkshop'?'alchemist':id==='gardenRoots'?'gardener':id,entry})),
  mapSource:'./willowmere-overworld-lamps-v2.png',readProgress:()=>state,free:()=>true,lineFree:()=>true,
  exactRoadRoute:()=>null,sheetContent:{querySelector:s=>{focusSelector=s;return null;}},openSheet:h=>{rendered=h;},message:{},route:[],destination:null};
 const millPaint=html.match(/const millPaint=\{[^}]+\};/)[0];
 vm.runInNewContext(millPaint+'\n'+html.slice(start,end),context);
 assert.match(html,/<button id="village-map" type="button" disabled>Map loading…<\/button>/);
 assert.match(html,/villageMapButton\.onclick=[^\n]+\n\s*villageMapButton\.textContent=.+;\n\s*villageMapButton\.disabled=false;/);
 context.showVillageMap();
 assert.match(rendered,/Free Alden and Moth at the Healer’s Cottage/);
 assert.match(rendered,/data-sheet-action="find-battles"/);
 const firstObjective=rendered.match(/<section class="campaign-objective"[\s\S]*?<\/section>/)[0];
 assert.match(firstObjective,/Tap Battle now.*data-sheet-action="battle-now">Battle now/);
 assert.doesNotMatch(firstObjective,/find-battles/);
 assert.equal((rendered.match(/data-sheet-action="battle-now"/g)||[]).length,1);
 assert.doesNotMatch(rendered,/track-rat-packs/);
 assert.match(rendered,/data-sheet-action="village-map-follow-healer"/);
 assert.match(rendered,/data-fishing-pin transform="translate\(1301 574\)"/);
 assert.match(rendered,/data-sheet-action="village-map-fishing">Find fishing spot/);
 assert.deepEqual(fishingArt,[],'Opening the map alone must not download fishing art');
 context.followFishingMap();
 assert.deepEqual(fishingArt,[['./fishing-willow-bank.svg','low']]);
 context.warmFishingBank();
 assert.equal(fishingArt.length,1,'Do not start a second request in the same visit');
 assert.equal(JSON.stringify(context.destination),'{"x":1301,"y":574,"fishingStop":true,"campaignId":"fishing-bank","optionalFishing":true,"battleSpent":false}');
 assert.equal(clearedRoad,1);
 assert.equal(context.resumeStableButton.hidden,true);
 state.inventory={riverPerch:true};context.showVillageMap();
 assert.match(rendered,/village-map-fishing/);
 state.inventory={};context.showVillageMap();context.destination=null;
 assert.match(rendered,/data-campaign-pin="healer" transform="translate\(438 563\)"/);
 assert.match(rendered,/data-map-marker="healer"[^>]+aria-label="Current quest: Healer’s Cottage"/);
 for(const id of ids.slice(1))assert.ok(!rendered.includes(`data-campaign-pin="${id}"`));
 assert.match(rendered,/8 more locations unlock/);
 assert.doesNotMatch(rendered,/Lantern Tavern|House of Books|Worn Shield|Bellkeeper/);
 context.showVillageMap('shop');assert.doesNotMatch(rendered,/village-map-follow-shop/);
 context.followVillageMap('shop');assert.equal(context.destination,null);
 context.followVillageMap('healer');assert.equal(JSON.stringify(context.destination),'{"x":438,"y":563,"campaignId":"healer"}');
 state={story:{healerRescued:true},inventory:{healerCottageMap:true}};
 context.showHealerMap();assert.match(rendered,/Save the last candle at Lantern Tavern/);
 assert.match(rendered,/data-sheet-action="track-rat-packs">Track rat packs/);
 assert.match(rendered,/village-map-select-healer" aria-pressed="true"/);
 assert.match(rendered,/use a Strength check on the planks, or return with lockpicks/);
 assert.doesNotMatch(rendered,/House of Books|Worn Shield|Bellkeeper/);
 state.inventory.lockpickTools=true;context.showVillageMap('tavern',true,true);
 assert.match(rendered,/pick the lock or use a Strength check/);
 assert.match(rendered,/Follow road to Lantern Tavern/);
 assert.equal(focusSelector,'[data-map-marker][aria-pressed=true]');
 assert.equal(JSON.stringify(state),JSON.stringify({story:{healerRescued:true},inventory:{healerCottageMap:true,lockpickTools:true}}));
 state={story:{libraryVisited:true}};context.showVillageMap('library');
 assert.match(rendered,/House of Books/);assert.doesNotMatch(rendered,/Lantern Tavern|Worn Shield/);
 state={story:{libraryQuestComplete:true}};context.destination=null;
 context.followVillageMap('shop');assert.equal(context.destination,null);
 state={story:{healerDoorOpen:true,healerShades:7,healerCatFreed:true,healerBarricadeRemoved:true,healerInnerLockOpened:false}};
 context.showVillageMap();assert.match(rendered,/Use your lockpicks on Alden’s inner door/);
 // The forest route may need a short, collision-checked spur after the main graph.
 context.lineFree=(a,b)=>a!==context.hero;
 context.exactRoadRoute=(start,end,approach)=>end.x===483.3&&approach?{end:{x:484,y:949},points:[{x:484,y:949}]}:null;
 assert.equal(JSON.stringify(context.planVillageMapRoute('forestCottage').at(-1)),'{"x":397,"y":970}');
 context.lineFree=(a,b)=>a!==context.hero&&b.x!==422.1;
 assert.equal(context.planVillageMapRoute('forestCottage'),null);
 state={testKit:true};context.showVillageMap('forestCottage');
 assert.doesNotMatch(rendered,/track-rat-packs/);
 assert.doesNotMatch(rendered,/data-sheet-action="battle-now"/);
 assert.match(rendered,/data-campaign-pin="healer"/);
 assert.doesNotMatch(rendered,/data-campaign-pin="forestCottage"|Test Kit is on/);
 assert.doesNotMatch(rendered,/village-map-follow-forestCottage/);

 state={story:{cottageComplete:true},inventory:{}};context.destination=null;
 assert.equal(context.followVillageMap('garrick-cottage'),false);assert.equal(context.destination,null);
 for(const finished of [false,true]){
  state={story:{alchemistWorkshopComplete:true,gardenRootsComplete:finished},inventory:{gardenSurveySketch:true}};
  context.lineFree=()=>true;
  assert(context.followVillageMap('garrick-cottage'));
  assert.deepEqual(JSON.parse(JSON.stringify(context.destination)),{x:926,y:721,campaignId:'garrick-cottage',arrivalDoorId:'gardenRoots'});
 }
 state={story:{sluiceWardenDefeated:true},inventory:{}};
 const original=structuredClone(state);
 context.showVillageMap();
 assert.match(rendered,/The roots are carrying daylight into East Village/);
 assert.match(rendered,/Follow road to East Village/);
 assert.match(rendered,/Current quest: East Village/);
 assert.match(rendered,/The missing horses · Optional/);
 assert.doesNotMatch(rendered.match(/<section class="campaign-objective"[\s\S]*?<\/section>/)[0],/West Stable/);
 assert.equal((rendered.match(/id="west-stable-road-status"/g)||[]).length,1);
 assert.doesNotMatch(rendered,/village-map-follow-healer/);
 assert(context.followVillageMap('eastVillage'));
 assert.deepEqual(JSON.parse(JSON.stringify(context.destination)),{x:1512,y:653,campaignId:'eastVillage',arrivalDoorId:'eastVillage'});
 assert(context.followVillageMap('garrick-cottage'));
 assert.deepEqual(JSON.parse(JSON.stringify(context.destination)),{x:926,y:721,campaignId:'garrick-cottage',arrivalDoorId:'gardenRoots'});
 assert.deepEqual(state,original,'showing the ending preserves legacy progression');
 for(const file of Object.values(files)){
  const page=readFileSync(new URL('../'+file+'/index.html',import.meta.url),'utf8');
  assert.match(page,/\/village-campaign\.js\?v=[\w-]+/);
  const gate=file==='alchemist-workshop'?readFileSync(new URL('../alchemist-workshop/search-room.js',import.meta.url),'utf8'):page;
  assert.match(gate,/(?:WillowmereCampaign|campaign)\.canEnter\(/);
 }
});

test('Hero gives the same short current step as Village Map before the collections and stats',()=>{
 const start=html.indexOf('    function showCharacter(){');
 const end=html.indexOf('\n    }',start)+6;
 const hint=html.indexOf('    function showStableQuestAfterMill(');
 const hintEnd=html.indexOf('    function showVillageMap(',hint);
 let view='',state={story:{},inventory:{},skills:{}};
 const context={campaign,dailyPanel:()=>'<div>Daily hunt</div>',window:{},profiles:{activeSlot:()=>1,displayName:()=>'Scout'},escapeText:x=>String(x),
  readProgress:()=>state,xpTarget:()=>100,statNumber:(x,d=0)=>Number(x)||d,skillAbility:{},levelReady:()=>false,
  houseChapterReady:(s,id)=>campaign.chapterReady(s,id),doorIsOpen:(s,id)=>campaign.canEnter(s,id),
  developerMode:false,heroButton:{setAttribute(){}},openSheet:markup=>view=markup};
 vm.runInNewContext(html.slice(html.indexOf('    function refreshHeroButton('),end)+'\n'+html.slice(hint,hintEnd),context);
 const show=()=>{context.showCharacter();return view.match(/<section class="campaign-objective hero-objective"[^>]*>.*?<\/section>/)?.[0];};
 const opening=show();
 assert.match(opening,/Healer’s Cottage/);
 assert.match(opening,/Tap Battle now to find Alden’s letter and map/);
 assert.ok(view.indexOf(opening)<view.indexOf('Badge Book'));
 assert.match(opening,/data-sheet-action="show-village-map"/);
 state.story={healerRescued:true,tavernQuestComplete:true,libraryPageRead:true};
 assert.match(show(),/House of Books.*Listen at the whispering shelf past the tables\./);
 state.story.libraryShadeDefeated=true;
 assert.match(show(),/House of Books.*Open the archive cabinet at the back right\./);
 state.story.libraryQuestComplete=true;
 assert.match(show(),/Worn Shield.*use a Strength check on the planks/);
 state.story.shopDoorOpen=true;
 assert.match(show(),/Worn Shield.*Face the raiders/);
 state.story.forgeRescue='ropes';
 assert.match(show(),/Worn Shield.*Untie Torren’s ropes/);
 state.story.forgeRescue='free';
 state.story.forgeVoices=7;
 assert.match(show(),/Worn Shield.*Talk to Torren/);
 state.story.outfitterQuest='active';
 assert.match(show(),/Worn Shield.*Inspect the chipped swords on the left/);
 assert.match(view,/The Missing Buckles: Inspect the chipped swords on the left/);
 state.story.outfitterStage=1;
 assert.match(show(),/Worn Shield.*Inspect the old armour on the right/);
 assert.match(view,/The Missing Buckles: Inspect the old armour on the right/);
 assert.doesNotMatch(view,/Count missing chain rings/);
 for(const {complete} of beforeMill)state.story[complete]=true;
 assert.match(show(),/Collect the Old Mill rubbing at Garrick’s Cottage/);
 state.inventory.millRootToken=true;
 assert.match(show(),/Go beneath the Old Mill.*Take the stairs under the waterwheel/);
 state.story.sluiceWardenDefeated=true;
 const ending=show();
 assert.match(ending,/The roots are carrying daylight into East Village/);
 assert.match(ending,/Cross the stone bridge and follow the lane past the Old Mill/);
 assert.ok(view.indexOf(ending)<view.indexOf('Daily hunt'));
 state.story.westHerd={started:true,home:['ripple','bracken','ember'],trained:true};
 assert.equal(show(),ending,'optional rewards do not replace the main outcome');
 state.story.eastSunriseFreed=true;
 assert.match(show(),/Chapter complete.*Third Arch/);
});

test('The missing girl has one reachable road destination and returns the map to its chapter after descent',()=>{
 const start=html.indexOf('    function torrenRescueHint(');
 const end=html.indexOf('    function showVillageMap(',start);
 const context={campaign,window:{WillowmereMemoryTrail:memory},escapeText:String};
 vm.runInNewContext(html.slice(start,end),context);
 const save={story:{compassMemoryTaken:true},inventory:{}};
 function current(){
  const guide=context.villageGuide(save);
  const marked=guide.houses.filter(h=>h.current);
  assert.equal(marked.length,guide.next?1:0);
  if(guide.investigation){
   assert(marked[0].enter,'the marked door must be open');
   assert.equal(marked[0].id,guide.next);
   assert.equal(guide.objective,memory.recall(save));
   assert(context.storyGuidance(save,guide,marked[0]).includes(guide.objective));
  }
  return guide.next;
 }
 assert.equal(current(),'healer','the first road cannot bypass the cottage rescue');
 save.story.healerRescued=true;
 assert.equal(current(),'healer','a rescued Alden can be asked');
 assert(memory.mark(save,'alden'));
 assert.equal(current(),'tavern','the workshop is still locked');
 Object.assign(save.story,{cottageComplete:true,alchemistWorkshopComplete:true});
 assert.equal(current(),'alchemistWorkshop');
 save.story.girlTrail.alchemist=true;
 save.story.eastSunriseFreed=true;
 assert.equal(current(),'eastVillage','an old dawn save reopens the existing entrance');
 for(const id of ['edra','brina','oren'])assert(memory.recordEvidence(save,id));
 assert.equal(current(),'alchemistWorkshop');
 assert(memory.advanceWorkshop(save,'give-cure'));
 assert.equal(current(),'eastVillage');
 assert(memory.recordDescent(save));
 assert.equal(current(),campaign.describe(save).next);
 assert.equal(context.villageGuide(save).investigation,undefined);
});
