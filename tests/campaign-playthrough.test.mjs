import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import campaign from '../village-campaign.js';
import forge from '../shop/forge-raid.js';
import rewards from '../combat/victory-rewards.js';
import training from '../assets/hero-training.js';
import loot from '../assets/willowmere-loot.js';
import pacing from '../village-2d/encounter-pacing.js';
import workshop from '../alchemist-workshop/quest.js';
import chase from '../alchemist-workshop/chase-state.js';
import roots from '../garden-roots/quest.js';
import sluice from '../sluice-warden/model.js';

const page=p=>readFileSync(new URL('../'+p+'/index.html',import.meta.url),'utf8');
const segment=(text,a,b)=>{
 const start=text.indexOf(a),end=text.indexOf(b,start+a.length);
 assert(start>=0&&end>start,a);
 return text.slice(start,end);
};
const village=page('village-2d');
const guideScope={};
vm.runInNewContext(segment(village,'    function showStableQuestAfterMill(','    function showVillageMap(')+'\nthis.hint=mapQuestHint;',guideScope);
const guidance=s=>guideScope.hint(s,campaign.describe(s).houses.find(x=>x.current));

test('The opened healer’s map matches the cottage prompt from every resumed shade state',()=>{
 const room=page('healer');
 const scope={};
 vm.runInNewContext(segment(room,' const guideGoals=',' function healerObjective(')+'\nthis.next=nextGuide;',scope);
 for(let mask=0;mask<8;mask++){
  const story={healerDoorOpen:true,healerShades:mask};
  assert.equal(guidance({story}),scope.next(story,mask).hint);
 }
});

test('The tavern’s map matches its indoor objective before and after the Rat King',()=>{
 const room=page('tavern');
 const scope={};
 vm.runInNewContext(segment(room,'function tavernObjective(','function render(')+'\nthis.next=tavernObjective;',scope);
 const flags=['tavernRatScoutsDefeated','tavernRatsCleared','tavernClueRead','tavernShadeCleared'];
 for(let n=0;n<=flags.length;n++){
  const story={healerRescued:true,tavernDoorOpen:true,...Object.fromEntries(flags.slice(0,n).map(f=>[f,true]))};
  assert.equal(guidance({story}),scope.next(story).hint);
 }
});

test('The Bellkeeper’s map matches its indoor instruction, including resumed boss and Ilya steps',()=>{
 const room=page('forest-cottage');
 const scope={};
 vm.runInNewContext(segment(room,'function objective(','const atmosphere=')+'\nthis.next=objective;',scope);
 const flags=['cottageJournalRead','cottageClockSet','cottageMirrorHeard','cottageBellTuned','cottageShadeDefeated'];
 for(let n=0;n<=flags.length;n++){
  const story={healerRescued:true,tavernQuestComplete:true,libraryQuestComplete:true,outfitterQuestComplete:true,...Object.fromEntries(flags.slice(0,n).map(f=>[f,true]))};
  assert.equal(guidance({story}),scope.next(story)[1]);
 }
});

test('Fresh campaign advances through real reward and room handlers, with actionable next clues',()=>{
 const fresh={level:1,xp:0,hp:4,maxHp:4,weapon:0,gold:12,winCount:0,roamWins:0,story:{},inventory:{}};
 let s=structuredClone(fresh),text='';
 const say=(_name,line)=>{text=line;};
 const next=(chapter,hint)=>{
  assert.equal(campaign.describe(s).next,chapter);
  assert.match(guidance(s),hint);
  const list=campaign.describe(s).houses;
  const i=list.findIndex(h=>h.current);
  if(i>=0)assert(list.slice(i+1).every(h=>!h.enter&&!h.ready),'no later house opens first');
 };
 const staticButton={classList:{add(){}},querySelector:()=>({focus(){}})};
 const storage=new Map(),M={};
 const combat=page('combat');
 const battleScope={M,URLSearchParams,location:{search:''},history:{replaceState(){}},sessionStorage:{
  getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)
 },window:{WillowmereVictoryRewards:{...rewards,animate(){}},WillowmereProfiles:{saveKey:()=>"disposable"},WillowmereCampaign:campaign,WillowmereEncounterPacing:pacing,WillowmereLoot:loot}};
 vm.runInNewContext(segment(combat,'M.victory=function(){','M.defeat=function(){'),battleScope);
 const run=(id,source,foeKey,foe)=>{
  Object.assign(M,{s,KEY:'disposable',battleDone:false,battle:{id,source,startXP:s.xp,enemy:{name:id,gold:2,xp:4}},
   $:()=>staticButton,clearDukeSpeech(){},animateBattle(){},save(){return true;},hud(){},battleHearts(){},gainXP(x){s.xp=(s.xp||0)+x;},esc:x=>x,open:x=>{text=x;},options:choices=>choices.map(c=>c.text).join(' | ')});
  storage.clear();battleScope.location.search='?villageEncounter='+id;
  if(source==='roam'){
   battleScope.location.search+='&adventure=disposable-run';
   storage.set('willowmere-first-battle-origin',JSON.stringify(['disposable',id,'disposable-run',true]));
  }
  if(foeKey)storage.set('willowmere-'+foeKey,foe);
  M.victory();
 };
 const scene=(file,a,b,others={})=>{
  const scope={campaign,read:()=>s,save:t=>{s=t;return true;},write:t=>{s=t;},story:t=>t.story,
    openDialog:say,say,dialogue:say,toast(){},close(){},...others};
  vm.runInNewContext(segment(page(file),a,b),scope);
  return scope;
 };

 next('healer',/Battle now/);
 run('slime','roam');
 assert.equal(s.inventory.lockpickTools,true);assert.equal(s.inventory.healerCottageMap,true);
 next('healer',/Open Lock check/);
 campaign.healerLockResult(s,false);campaign.healerLockResult(s,false);
 assert.equal(campaign.healerLockProgress(s).ambush,'pending');
 run(campaign.HEALER_AMBUSH_FOE,'healer-ambush');
 assert.equal(campaign.healerLockProgress(s).ambush,'spent');
 campaign.healerLockResult(s,true);
 assert(campaign.canEnter(s,'healer'));
 next('healer',/^Search the treatment table on the right\.$/);
 run('moonshade','healer','healer-monster','shade-bed');
 next('healer',/^Search the treatment table on the right\.$/);
 run('moonshade','healer','healer-monster','shade-table');
 next('healer',/^Search the dark corner past the table\.$/);
 run('moonshade','healer','healer-monster','shade-corner');
 next('healer',/^Speak to Moth in the middle\.$/);
 run('shadecat','healer','healer-monster','shadecat');
 next('healer',/Strength check/);
 const visits=[];
 const healer=scene('healer',' function skillCheck(which){',' function heal(){',{
  window:{WillowmereSkillChallenge:{open:o=>o.onComplete({success:true})},
   WillowmereAldenBedside:{create:()=>({directions:first=>visits.push(first?'rescue':'directions'),hub:()=>visits.push('talk')})}},
  heal(){},leave(){}
 });
 healer.skillCheck('strength');next('healer',/inner door/);
 healer.skillCheck('lock');
 const beforeRescue=s.xp;
 healer.talkHealer();healer.talkHealer();
 assert.deepEqual(visits,['rescue','talk']);
 assert.equal(s.xp,beforeRescue+12);
 next('tavern',/pick the lock/);
 s.story.tavernDoorOpen=true;
 run('cellar-rats','tavern','tavern-foe','tavern-rat-scouts');next('tavern',/bottom right/);
 run('rat-duke','tavern','tavern-foe','tavern-rat-duke');next('tavern',/cellar door at the back/);
 assert.match(text,/Rat King defeated!/);
 assert.match(text,/Next: Search the cellar door at the back of the tavern/);
 assert.match(text,/Return to the tavern/);
 assert.match(text,/Needle is in your Bag/);
 assert.doesNotMatch(text,/Continue the adventure|learning XP/);
 run('rat-duke','tavern','tavern-foe','tavern-rat-duke');
 assert.doesNotMatch(text,/vr-clue|Needle is in your Bag/);
 const tavern=scene('tavern','function mara(){','function battle(foe,origin){',{
  maraPortrait:'',window:{WillowmereSkillChallenge:{open:o=>o.onComplete({success:true})}}
 });
 tavern.cellar();assert.match(text,/silver trail.+candle on the middle table/);next('tavern',/candle on the middle table/);
 run('moonshade','tavern','tavern-foe','tavern-shade');next('tavern',/Speak to Mara/);
 tavern.mara();assert.match(text,/House of Books/);

 next('library',/open book on the left table/);
 let choices=[];
 const library=scene('house-books','function tornPage(){','function battle(enemy,foe){',{
  key:'campaign-slot',inkArt:'',shadeArt:'',faceLibrarian:'Face the Librarian',dialogue:(name,line,buttons)=>{say(name,line);choices=buttons||[];},
  stopWalking(){},books:{chronicle:()=>library.recordPage()},
  window:{WillowmereTraining:training,WillowmereProfiles:{saveKey:()=>'campaign-slot'},WillowmereSkillChallenge:{openQuick:o=>o.onComplete({success:true})}}
 });
 const beforePageXP=s.xp;
 library.chronicle();assert.equal(s.xp,beforePageXP+4);
 library.chronicle();assert.equal(s.xp,beforePageXP+4);
 next('library',/whispering shelf/);
 run('moonshade','library','library-foe','library-shade');next('library',/Open the archive cabinet/);
 s.story.libraryArchiveEchoSeen=true;library.archive();choices[0].act();next('library',/Face the Librarian/);
 run('ink-wraith','library','library-foe','library-inkbound');assert.match(text,/Torren signed the Root Map.+Worn Shield/);
 assert.equal(s.inventory.libraryRootMap,true);

 next('shop',/pick the lock/);s.story.shopDoorOpen=true;
 next('shop',/^Face the raiders\.$/);
 assert(forge.transition(s,'raid','ropes'));next('shop',/^Untie Torren’s ropes\.$/);
 assert(forge.transition(s,'ropes','free'));next('shop',/^Talk to Torren\.$/);
 const shop=scene('shop',' function acceptQuest(){',' function questHint(){');
 shop.acceptQuest();next('shop',/chipped swords on the left/);
 let bench,repairChoices;
 const repair=scene('shop',' function trial(place){',' function interactAt(point){',{
  window:{WillowmereRepairBench:{open:options=>{bench=options;}}},trade(){},leave(){},
  repairDirections:shop.repairDirections,
  say:(name,line,actions)=>{say(name,line);repairChoices=actions;}
 });
 repair.trial('racks');assert.equal(bench.place,'racks');
 bench.onComplete()();next('shop',/old armour on the right/);
 assert.equal(repairChoices[0].text,'Go to the old armour');
 repair.trial('shelf');assert.equal(bench.place,'shelf');
 bench.onComplete()();assert.match(text,/Ilya rang the village bell when the lamps went dark/);
 assert.match(repairChoices[0].text,/Bellkeeper’s Cottage/);

 next('forestCottage',/Read the journal on the workbench/);
 let clock;
 const bell=scene('forest-cottage','function skill(which,','function battle(){',{
  art:{},keys:new Set(),route:[],joystick:null,Math:Object.assign(Object.create(Math),{random:()=>.9}),save:t=>{s=t;return true;},
  window:{WillowmereLoot:loot,WillowmereInventory:{skillBonus:()=>0},
   WillowmereClockEcho:{open:options=>{clock=options;}},
   WillowmereSkillChallenge:{open:o=>o.onComplete({success:true})}},
  openDialog:(name,line,buttons)=>{say(name,line);choices=buttons||[];},battle(){},leave(){}
 });
 bell.journal();next('forestCottage',/stopped clock/);
 bell.clock();
 for(let catches=1;catches<=3;catches++)assert(clock.onProgress({catches,careful:catches-1,missed:false}));
 assert(clock.onTurnKey({mathBonus:5}).success);next('forestCottage',/mirror cloth/);
 bell.mirror();next('forestCottage',/handbell by the door/);
 bell.handbell();choices[0].act();next('forestCottage',/Ring the blue handbell again/);
 run('bellwraith','cottage','cottage-foe','bellwraith');next('forestCottage',/Talk to Ilya Thorn/);
 assert.match(text,/Ilya is free/);
 assert(!s.inventory.bellkeeperCharm);
 run('bellwraith','cottage','cottage-foe','bellwraith');
 assert.doesNotMatch(text,/vr-clue|Listening Bell/);
 bell.keeperTalk();assert.match(text,/alchemist traced roots under a dark lamp/i);
 assert.deepEqual(Array.from(choices,c=>c.label),['Find the Workshop','Ask about the forest']);

 next('alchemistWorkshop',/violet glass room/);
 assert.equal(workshop.answer(s,7),'incorrect');
 assert.equal(workshop.answer(s,12),'solved');
 next('alchemistWorkshop',/violet glass room/);
 for(const beat of ['glass','catch1','catch2','attic','cellar'])assert(chase.solve(s,beat));
 next('alchemistWorkshop',/alchemist’s trail/);
 assert(chase.advanceStep(s,'refuge',1));assert(chase.advanceStep(s,'refuge',2));
 assert(chase.solve(s,'refuge'));assert(chase.rescue(s));assert(chase.dismissSketch(s));
 next('gardenRoots',/Enter beneath the garden/);assert(campaign.canEnter(s,'gardenRoots'));
 for(let i=0;i<roots.puzzle.groups;i++)assert(roots.brush(s,i));
 assert.equal(roots.answer(s,20),'incorrect');next('gardenRoots',/carved root marks/);
 assert.equal(roots.answer(s,17),'solved');next('mill',/stairs under the waterwheel/);
 assert(sluice.canEnter(s));
 assert.equal(campaign.describe(fresh).next,'healer','source hero untouched');
});

test('The mill road respects the garden gate and lets previous visitors return to the shutters',()=>{
 const road=segment(village,'    function canFollowMillRoad(','    function followVillageMap(');
 const scope={campaign};
 vm.runInNewContext(road,scope);
 const state={story:{},inventory:{millRootToken:true}};
 assert.equal(scope.canFollowMillRoad(state),false);
 for(const {complete} of campaign.chapters.slice(0,campaign.chapters.findIndex(ch=>ch.id==='mill')))state.story[complete]=true;
 assert.equal(scope.canFollowMillRoad(state),true);
 delete state.inventory.millRootToken;
 assert.equal(scope.canFollowMillRoad(state),false);
 for(const history of ['candlegrinSeen','candlegrinDefeated','millBellFound']){
  const visitor={story:{[history]:true},inventory:{}};
  assert.equal(scope.canFollowMillRoad(visitor),true);
  assert.equal(sluice.canEnter(visitor),false);
  assert.equal(campaign.describe(visitor).next,'healer');
 }
 state.story.sluiceWardenDefeated=true;
 assert.equal(scope.canFollowMillRoad(state),true);
 assert.match(road,/planVillageMapRoute\('mill'\)/);
 assert.match(road,/arrivalDoorId:'mill',campaignId:millRoadId/);
 assert.match(village,/if\(action==='village-map-optional-mill'\)\{followMillRoad\(\);return;\}/);
 assert.match(village,/if\(pausedCampaignRoad===millRoadId\)\{followMillRoad\(\);return;\}/);
});

test('Old Mill separates the shutters from the watergate and keeps the recovered light on an old save',()=>{
 const inspect=segment(village,'    const millBellPicture=','    const horrorVeil=');
 let markup='',state={story:{},inventory:{}};
 const scope={window:{WillowmereSluice:sluice},readProgress:()=>state,openSheet:html=>{markup=html;}};
 vm.runInNewContext(inspect,scope);
 scope.inspectMill();
 assert.doesNotMatch(markup,/mill-sluice-warden/);
 assert.match(markup,/class="primary" data-sheet-action="mill-listen"/);
 state.story.gardenRootsComplete=true;
 state.inventory.millRootToken=true;
 scope.inspectMill();
 assert.match(markup,/class="primary" data-sheet-action="mill-sluice-warden">Take the stairs under the waterwheel/);
 assert.ok(markup.indexOf('mill-sluice-warden')<markup.indexOf('mill-listen'));
 state.story.candlegrinDefeated=true;scope.inspectMill();
 assert.match(markup,/data-sheet-action="mill-collect-bell">Pick up the cracked bell/);
 assert.match(markup,/mill-bell-clue\.svg/);
 assert.ok(markup.indexOf('mill-sluice-warden')<markup.indexOf('mill-collect-bell'));
 assert.doesNotMatch(markup,/mill-listen/);
 state.story.millBellFound=true;scope.inspectMill();
 assert.doesNotMatch(markup,/mill-collect-bell|House of Books/);
 assert.match(markup,/class="primary" data-sheet-action="mill-sluice-warden"/);
 // The original win flag alone preserves the consequence, even on a sparse old save.
 state={story:{sluiceWardenDefeated:true},inventory:{}};
 const before=structuredClone(state);
 scope.inspectMill();
 assert.match(markup,/The roots are carrying daylight into East Village/);
 assert.match(markup,/class="primary" data-sheet-action="village-map-follow-eastVillage"/);
 assert.match(markup,/Practice the Warden duel · Optional/);
 assert.match(markup,/mill-listen/);
 assert.deepEqual(state,before);
});

test('Receipts show only positive denomination deltas and the earned level rollover',()=>{
 const old=rewards.snapshot({level:1,xp:95,gold:9,silver:3,copper:1});
 const paid=rewards.panel(old,{...old,xp:108,silver:6,copper:2});
 assert.match(paid,/\+13 XP/);assert.match(paid,/Level up!/);assert.match(paid,/8 \/ 130 XP/);
 assert.match(paid,/\+3 <small>silver/);assert.match(paid,/\+1 <small>copper/);
 assert.doesNotMatch(paid,/<small>gold/);
 assert.doesNotMatch(rewards.panel(old,{...old,xp:98}),/vr-purse|vr-coin|Level up!/);
 const battle={id:'candlegrin'},won={candlegrinDefeated:true};
 assert.match(rewards.clue({}, {story:won},battle)[1],/Old Mill door/);
 assert.equal(rewards.clue(won,{story:won},battle),null);
 assert.equal(rewards.clue({}, {story:{...won,millBellFound:true}},battle),null);
});

test('The healer victory points to the same next shade as the room and Village Map',()=>{
 const foe={id:'moonshade',source:'healer'};
 const next=(before,after)=>rewards.clue({healerShades:before},{story:{healerShades:after}},foe)?.[1];
 assert.equal(next(0,2),'Search the dark corner past the table.');
 assert.equal(next(2,6),'Search the sickbed on the left.');
 assert.equal(next(6,7),'All three shades are gone. Go back to Moth.');
 assert.equal(next(0,1),'Search the treatment table on the right.');
 assert.equal(next(2,2),undefined);
});
