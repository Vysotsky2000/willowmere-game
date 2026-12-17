import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import pacing from '../village-2d/encounter-pacing.js';
import campaign from '../village-campaign.js';
import dive from '../village-2d/river-dive.js';
import thirdStep from '../village-2d/third-step-quest.js';
const village=readFileSync(new URL('../village-2d/index.html',import.meta.url),'utf8');
const combat=readFileSync(new URL('../combat/index.html',import.meta.url),'utf8');

test('Normal battles come quickly after the tutorial, while Test Kit has no surprise battles',()=>{
 const newHero={level:1,story:{}}, returned={level:1,story:{firstBattleLootClaimed:true}};
 const rescued={level:2,story:{healerRescued:true}};
 assert.deepEqual([pacing.nextDistance(newHero,()=>0),pacing.nextDistance(newHero,()=>1)],[14,14]);
 assert.deepEqual([pacing.nextDistance(returned,()=>0),pacing.nextDistance(returned,()=>1)],[54,74]);
 assert.deepEqual([pacing.nextDistance(rescued,()=>0),pacing.nextDistance(rescued,()=>1)],[86,130]);
 assert.equal(pacing.nextDistance({...newHero,testKit:true}),Infinity);
 assert.equal(pacing.openingGrace(rescued,'victory'),3500);
 assert.equal(pacing.openingGrace(returned,'defeat'),9000);
 assert.equal(pacing.openingGrace(newHero,'victory'),2100);
 assert.equal(pacing.openingGrace({...newHero,testKit:true},'victory'),0);
 assert.equal(pacing.openingGrace(newHero,''),0);
 assert.match(village,/walkEncounterWeight\(hero.x,hero.y,livedState,forestCanopy\)[\s\S]+encounter.walked>=encounter.next&&now>=encounter.readyAt[\s\S]+launchEncounter/);
 assert.match(village,/data-sheet-action="find-battles"/);
 assert.match(village,/if\(!main\|\|!free\(target.x,target.y\)\|\|!lineFree\(main.end,target\)\)continue;/);
});

test('Only a hero with no first victory, loot, or active contract gets the starter rat',()=>{
 const state={level:1,story:{},inventory:{}};
 assert.equal(pacing.starterRat(state),true);
 for(const changed of [{winCount:1},{roamWins:1},{testKit:true},{level:2},
  {story:{healerRescued:true}},{inventory:{lockpickTools:true}},{inventory:{healerCottageMap:true}},
  {story:{firstBattleLootClaimed:true}},{activeJob:0,questStage:0}])
   assert.equal(pacing.starterRat({...state,...changed}),false);
 assert.match(combat,/fight\?\.starterRat.*6 × 3.*answer:18/);
 assert.match(village,/if\(pacing\.starterRat\(save\)\)return 'rat'/);
});
test('Practice award is shown, exclusive to real normal common encounters at level one and reaches existing XP target by four victories',()=>{
 const state={level:1,story:{}};
 for(const id of ['crow','slime','rat','beetle'])assert.equal(pacing.starterVictoryBonus(state,id,'roam',true),16);
 for(const id of ['hound','rat-duke','night-witness','briar-revenant','candlegrin','moonshade'])assert.equal(pacing.starterVictoryBonus(state,id,'roam',true),0);
 assert.equal(pacing.starterVictoryBonus(state,'rat','roam',false),0);
 assert.equal(pacing.starterVictoryBonus(state,'rat','tavern',true),0);
 assert.equal(pacing.starterVictoryBonus({...state,level:2},'slime','roam',true),0);
 assert.equal(pacing.starterVictoryBonus({...state,testKit:true},'slime','roam',true),0);
 assert.equal(pacing.starterVictoryBonus({...state,story:{healerRescued:true}},'slime','roam',true),0);
 assert(4*(8+16+1)>=100);
 assert.match(combat,/firstBattleEligible&&origin\?\.\[3\]===true/);
 assert.match(combat,/var battleXP=b.enemy.xp\+starterBonus;\nM\.s\.xp\+=battleXP/);
 assert.match(combat,/Includes \+'\+starterBonus\+' XP for early practice/);
 assert.match(combat,/70\+M.s.level\*30/);
});

const roadSource=readFileSync(new URL('../village-2d/road-centerlines-v1.js',import.meta.url),'utf8');
const survey={window:{}};
vm.runInNewContext(roadSource,survey);
const lines=survey.window.preciseRoadLines;
const points=(line)=>line.map(([x,y])=>({x,y}));
const west=points(lines.find(line=>line.some(([x,y])=>x===305.9&&y===771.3)));
const approach=points(lines.find(line=>line.some(([x,y])=>x===303&&y===578)&&line.some(([x,y])=>x===422&&y===582)));

test('Western-lane guide extends a too-short return patrol on the surveyed lane',()=>{
 const westStart=west.findIndex(p=>p.x===303&&p.y===578);
 const onReturn=west.findIndex(p=>p.y>=705);
 const south=west.findIndex(p=>p.x===305.9&&p.y===771.3);
 assert(westStart>=0&&onReturn>westStart&&south>onReturn);
 const hero=west[onReturn], home=west.slice(westStart,onReturn).reverse();
 const roadToSouth=west.slice(onReturn+1,south+1);
 const beyondJunction=approach.slice(0,approach.findIndex(p=>p.x===303&&p.y===578)).reverse();
 const routeNorth=[...home,...beyondJunction];
 const scope={hero,pacing,developerMode:false,encounter:{walked:0,next:181},riverSwim:{entryAt:()=>null},livedStory:{},
  forest:{zoneAt:()=>false,canopyAt:()=>false},free:()=>true,lineFree:()=>true,
  exactRoadRoute:(_hero,target)=>{
   const route=target.x===303?home:target.x===305.9?roadToSouth:routeNorth;
   return {points:route,end:route.at(-1)};
  }};
 const section=(start,end)=>village.slice(village.indexOf(start),village.indexOf(end));
 vm.runInNewContext(section('    function canEncounterAt(', '    function encounterFoe(')+
  section('    const westernHunt=', '    function followHuntingLane()')+
  'this.plan=planHuntingLane; this.weight=walkEncounterWeight;',scope);
 assert(pacing.patrolReach(hero,home,0,scope.weight)<181,'short return toward the junction should not be offered first');
 assert(pacing.patrolReach(hero,roadToSouth,0,scope.weight)<181,'nearby end also is too short');
 const plan=scope.plan({level:1,story:{firstBattleLootClaimed:true}});
 assert.equal(plan.at(-1).x,231);
 assert(pacing.patrolReach(hero,plan,0,scope.weight)>=185);
 assert.equal(scope.plan({story:{healerRescued:true}}),null);
 assert.equal(scope.plan({testKit:true}),null);
});

test('Starter approach reaches the normal first roll while cottage steps and paved square do not accrue distance',()=>{
 const start=approach.findIndex(p=>p.x===422&&p.y===582);
 const end=approach.findIndex(p=>p.x===303&&p.y===578);
 const route=approach.slice(end,start+1).reverse();
 assert(route.length>2);
 const weight=(x)=>x<410?1:0;
 const first=pacing.nextDistance({level:1,story:{}},()=>1);
 assert(pacing.patrolReach(route[0],route.slice(1),0,weight)>first);
 assert.equal(pacing.patrolReach({x:438,y:582},[{x:438,y:563}],0,weight),0);
 assert.equal(pacing.advanceDistance(15,10,false),0);
 assert.equal(pacing.advanceDistance(15,10,true,.48),19.8);
});

test('The arrival note names the actual map button before the first win and the door afterward',()=>{
 const sample=village.slice(village.indexOf('    function villageArrivalHint('),village.indexOf('    function mapQuestHint('));
 const scope={pacing,campaign,thirdStep,diveHere:p=>dive.at(p,()=>true),healerDoorCheck:{entry:[438,563]},
  clapperArrivalCue:'Tap Return clapper.',clapperDiveCue:'Tap Dive to find the brass clapper.',fishingArrivalCue:'Riverbank: Fish, Swim or Dive.',fishHere:(state,position)=>!state.testKit&&position.x===1301&&position.y===574};
 const stableNear=village.slice(village.indexOf('    const stableLane='),village.indexOf('    function drawBridlePost('));
 const stableCue=village.match(/^    const stableArrivalCue=.*$/m)?.[0];
 assert(stableCue&&stableNear.includes('const atStableEntrance='));
 vm.runInNewContext(stableNear+stableCue+'\n'+sample+'this.hint=villageArrivalHint;',scope);
 assert.equal(scope.hint({story:{},inventory:{}}),'Take a few steps to start your first battle.');
 assert.equal(scope.hint({inventory:{lockpickTools:true}}),'Tap Village Map. Follow the road to the healer’s door.');
 assert.equal(scope.hint({testKit:true}),'Tap the path or drag the thumbstick to walk.');
 assert.equal(scope.hint({story:{}},{x:1301,y:574}),'Riverbank: Fish, Swim or Dive.');
 const riverSave={story:{gardenRootsComplete:true,healerRescued:true,thirdStepRecovery:'found'}};
 assert.equal(scope.hint(riverSave,dive.spot),'Tap Return clapper.');
 assert.notEqual(scope.hint(riverSave,{x:1200,y:574}),'Tap Return clapper.');
 assert.equal(scope.hint({story:{...riverSave.story,thirdStepRecovery:'returned'}},dive.spot),'Riverbank: Fish, Swim or Dive.');
 assert.equal(scope.hint({story:{healerDoorOpen:true}}),'Healer’s door is open. Use Village Map.');
 assert.equal(scope.hint({story:{healerRescued:true}}),'Next: Lantern Tavern. Open Village Map.');
 const back={inventory:{lockpickTools:true},story:{healerLockAmbush:'spent'}};
 assert.equal(scope.hint(back,{x:438,y:563}),'Tap Inspect the Healer’s Cottage door to try the lock again.');
 assert.equal(scope.hint({...back,story:{healerLockAmbush:'pending',healerLockFailures:2}},{x:438,y:563}),'Tap Inspect the Healer’s Cottage door to face the Forest Rat.');
 assert.equal(scope.hint(back,{x:787,y:544}),'Tap Village Map. Follow the road to the healer’s door.');
 assert.equal(scope.hint({...back,story:{...back.story,healerDoorOpen:true}},{x:438,y:563}),'Tap Enter.');
 const postMill={story:{...Object.fromEntries(campaign.chapters.filter(chapter=>chapter.id!=='eastVillage').map(chapter=>[chapter.complete,true])),sluiceWardenDefeated:true}};
 assert.equal(scope.hint(postMill),'Village Map → East Village.');
 assert.equal(scope.hint(postMill,{x:137.6,y:500.8}),'Tap Enter West Stable.');
 assert.equal(scope.hint(back,{x:122,y:494}),'Tap Enter West Stable.');
 assert.equal(scope.hint(postMill,{x:155,y:494}),'Village Map → East Village.');
 assert.equal(scope.hint(postMill,{x:1301,y:574}),'Village Map → East Village.');
 const nearbyClapper={story:{...postMill.story,gardenRootsComplete:true,thirdStepRecovery:'looking'}};
 assert.equal(scope.hint(nearbyClapper,dive.spot),'Tap Dive to find the brass clapper.');
 assert.equal(scope.hint(nearbyClapper,dive.spot,true),'Riverbank: Fish, Swim or Dive.');
 assert.equal(scope.hint(nearbyClapper,{x:1200,y:574}),'Village Map → East Village.');
 const foundClapper={story:{...nearbyClapper.story,thirdStepRecovery:'found'}};
 assert.equal(scope.hint(foundClapper,dive.spot),'Tap Return clapper.');
 assert.equal(scope.hint({...postMill,testKit:true}),'Tap the path or drag the thumbstick to walk.');
 const trained={...postMill,story:{...postMill.story,westHerd:{trained:true,home:['bracken','ripple','ember']}}};
 assert.equal(scope.hint(trained),'Village Map → East Village.');
 assert.match(village,/message.textContent=villageArrivalHint\(arrivalState,hero\)/);
});

test('Only eligible natural encounters roll a pack. A first or scripted fight never changes size',()=>{
 const hero={story:{firstBattleLootClaimed:true}};
 for(const [roll,count] of [[0,1],[.5999,1],[.6,2],[.9999,2]]){
  assert.equal(pacing.ratPackSize(hero,'rat',true,()=>roll),count);
 }
 const noRoll=()=>{throw new Error('Ineligible encounter rolled for a pack');};
 for(const [s,id,natural] of [
  [{story:{}},'rat',true],[{inventory:{lockpickTools:true}},'rat',true],
  [{...hero,testKit:true},'rat',true],[{...hero,testKit:true,activeJob:2,questStage:2},'beetle',true],
  [hero,'rat',false],[hero,'cellar-rats',true],[hero,'rat-duke',true],[hero,'ink-wraith',true]
 ])assert.equal(pacing.ratPackSize(s,id,natural,noRoll),1);
 assert.equal(pacing.ratPackSize({inventory:{healerCottageMap:true,lockpickTools:true}},'rat',true,()=>.9),2);
});

test('trios grow common with experience and four rats only roam the late hunting grounds',()=>{
 const chances=(level,zone)=>{
  const counts=[0,0,0,0],hero={level,roamWins:1};
  for(let i=0;i<100;i++)counts[pacing.ratPackSize(hero,'rat',true,()=>(i+.5)/100,zone)-1]++;
  return counts;
 };
 assert.deepEqual(chances(2,'southern-hushwood'),[60,40,0,0]);
 assert.deepEqual(chances(3,''),[27,30,43,0]);
 for(const zone of ['', 'western-thicket','north-pines'])assert.deepEqual(chances(6,zone),[17,25,58,0]);
 for(const zone of ['southern-hushwood','east-bank-trees']){
  assert.deepEqual(chances(6,zone),[10,17,30,43]);
  const late={level:5,roamWins:1,shopOwned:{shortbow:true}};
  assert.equal(pacing.trackedPackSize(late,zone,()=>.29),3);
  assert.equal(pacing.trackedPackSize(late,zone,()=>.30),4);
  assert.equal(pacing.trackedPackSize({...late,testKit:true},zone,()=>.99),1);
 }
});

test('Western tracks recognize a normal win on old saves and prioritize unfinished non-rat contracts',()=>{
 for(const s of [{story:{firstBattleLootClaimed:true}},{roamWins:1},{story:{healerRescued:true}},{inventory:{healerCottageMap:true,lockpickTools:true}}]){
  assert.equal(pacing.canTrackRatPacks(s),true);
  assert.equal(pacing.firstWesternPack(s),2);
  assert.equal(pacing.firstWesternPack({...s,shopOwned:{shortbow:true}}),0);
  assert.equal(pacing.firstWesternPack({...s,testKit:true}),0);
  for(const [stage,required] of [[0,1],[1,2],[2,1]]){
   const job={...s,activeJob:stage,questStage:stage,jobProgress:0};
   assert.equal(pacing.firstWesternPack(job),required);
   assert.equal(pacing.firstWesternPack({...job,jobProgress:1}),2);
  }
 }
 for(const s of [{},{level:4,winCount:7},{story:{healerDoorOpen:true}},{inventory:{lockpickTools:true}}]){
  assert.equal(pacing.canTrackRatPacks(s),false);
  assert.equal(pacing.firstWesternPack(s),0);
 }
});

test('Only an outward step well down the painted western road shortcuts the first-pack wait',()=>{
 const start=village.indexOf('    const westernHunt='),end=village.indexOf('    function followHuntingLane()');
 const hero={}, scope={hero,projectRoad:()=>({d:5})};
 vm.runInNewContext(village.slice(start,end)+'this.outbound=fartherDownWesternLane;',scope);
 for(const [x,y,previousX,previousY,expected] of [
  [303,578,310,578,false],[229,575,233,575,true],[229,575,224,575,false],
  [355,664,355,660,true],[355,664,355,668,false],[200,320,206,322,false]
 ]){
  Object.assign(hero,{x,y});assert.equal(scope.outbound(previousX,previousY),expected);
 }
 Object.assign(hero,{x:229,y:575});scope.projectRoad=()=>({d:35});assert.equal(scope.outbound(233,575),false);
});

test('A matching encounter launches its pack once and leaves the original victory proof intact',()=>{
 const ticket=['hero-slot-1','rat','walk-1',true,3];
 const storage={
  value:JSON.stringify(ticket),
  getItem(key){assert.equal(key,'willowmere-first-battle-origin');return this.value;},
  setItem(key,value){assert.equal(key,'willowmere-first-battle-origin');this.value=value;}
 };
 const take=(key,foe,token,size)=>pacing.takeRatPack(storage,key,foe,token,size);
 assert.equal(take('hero-slot-2','rat','walk-1','3'),0);
 assert.equal(take('hero-slot-1','rat','stale','3'),0);
 assert.equal(take('hero-slot-1','rat','walk-1','2'),0);
 assert.equal(take('hero-slot-1','rat-duke','walk-1','3'),0);
 assert.equal(take('hero-slot-1','rat','walk-1','3'),3);
 assert.deepEqual(JSON.parse(storage.value),ticket.slice(0,4));
 assert.equal(take('hero-slot-1','rat','walk-1','3'),0);
 storage.value=JSON.stringify([...ticket.slice(0,4),4]);
 assert.equal(take('hero-slot-1','rat','walk-1','4'),4);
 assert.equal(take('hero-slot-1','rat','walk-1','4'),0);
});

test('notice-board hunts keep their contract target and leave room for experienced packs',()=>{
 for(const [stage,foe,expected] of [[0,'slime',[360,20,20]],[1,'rat',[108,120,172]],[2,'beetle',[360,20,20]]]){
  const s={level:3,story:{firstBattleLootClaimed:true},activeJob:stage,questStage:stage};
  assert.equal(pacing.jobTarget(s),foe);
  const counts=[0,0,0];
  for(let i=0;i<400;i++)counts[pacing.ratPackSize(s,foe,true,()=>(i+.5)/400)-1]++;
  assert.deepEqual(counts,expected);
  const noRoll=()=>{throw Error('unexpected pack roll');};
  assert.equal(pacing.ratPackSize({...s,story:{}},foe,true,noRoll),1);
  assert.equal(pacing.ratPackSize(s,foe,false,noRoll),1);
  assert.equal(pacing.ratPackSize({...s,testKit:true},foe,true,noRoll),1);
 }
 assert.equal(pacing.jobTarget({activeJob:0,questStage:1}),undefined);
});

test('After Ilya, the road offers a one-time late pack on the way to the Workshop',()=>{
 const door={x:1215,y:354},prior={x:1000,y:500},next={x:1006,y:494};
 const hero={level:6,story:{healerRescued:true,cottageComplete:true},activeJob:2,questStage:2};
 assert.equal(pacing.workshopRoadPack(hero,prior,next,door),4);
 for(const save of [{...hero,level:4},{...hero,testKit:true},
  {...hero,story:{healerRescued:true}},
  {...hero,story:{...hero.story,alchemistRoadPackSeen:true}},
  {...hero,story:{...hero.story,alchemistWorkshopComplete:true}}]){
   assert.equal(pacing.workshopRoadPack(save,prior,next,door),0);
 }
 assert.equal(pacing.workshopRoadPack(hero,next,prior,door),0);
 assert.equal(pacing.workshopRoadPack(hero,prior,{x:1215,y:362},door),0);
 assert.equal(pacing.workshopRoadPack(hero,{x:600,y:450},{x:650,y:450},door),0);
});

test('First six genuine completed battles precede the Witness, and speed waits for both gates',()=>{
 const s={winCount:0,lossCount:30,level:5,story:{}};
 for(let wins=0;wins<6;wins++){
  s.winCount=wins;
  assert.equal(pacing.witnessUnlocked(s),false);
  assert.equal(pacing.noteWitness(s),0);
 }
 s.winCount=6;
 assert.equal(pacing.witnessUnlocked(s),true);
 for(let visit=1;visit<=3;visit++){
  assert.equal(pacing.noteWitness(s),visit);
  assert.equal(pacing.witnessPace(s),.32);
 }
 assert.equal(pacing.noteWitness(s),4);
 assert.equal(pacing.witnessPace(s),.56);
 s.story.tavernQuestComplete=true;
 assert.equal(pacing.noteWitness(s),4);
 assert.equal(pacing.witnessPace(s),1);
 assert.equal(pacing.witnessPace({story:{nightWitnessVisits:2,tavernQuestComplete:true}}),.32);
 assert(pacing.witnessUnlocked({roamWins:6}));
 assert(pacing.witnessUnlocked({streetWins:4,questWins:2}));
 assert(pacing.witnessUnlocked(JSON.parse(JSON.stringify(s))));
 assert(pacing.witnessUnlocked({story:{nightWitnessVisits:1}}),'retain previously seen Witness on copied/older data');
 assert(!pacing.witnessUnlocked({winCount:4,roamWins:4,streetWins:4}),'do not count the same wins across counters');
});

test('The road follower does not bank pre-unlock movement and saves each appearance before showing it',()=>{
 const source=readFileSync(new URL('../road-follower.js',import.meta.url),'utf8');
 const node=()=>({dataset:{},style:{},hidden:false,append(){},remove(){},setAttribute(){}});
 const rng=Object.create(Math);
 let r=0;
 rng.random=()=>((++r*13)%57)/57;
 const scope={Math:rng,document:{createElement:node,body:{append(){}}},window:{}};
 vm.runInNewContext(source,scope);
 let s={winCount:5,story:{}}, calls=0;
 const hero={x:780,y:540};
 const follower=scope.window.WillowmereRoadFollower.create({
  hero,quiet:()=>false,available:()=>pacing.witnessUnlocked(s),intro:()=>pacing.witnessVisits(s)===0,
  onStart(){calls++;pacing.noteWitness(s);return pacing.witnessPace(s);}
 });
 follower.tick(15,600,false);
 assert.equal(follower.introDistance(),0);
 assert.equal(calls,0);
 s={...s,winCount:6};
 follower.tick(15,200,false);
 assert.equal(follower.introDistance(),200);
 assert.equal(calls,0);
 follower.tick(.04,41,false);
 assert.equal(calls,1);
 assert(follower.isActive());
 assert.equal(s.story.nightWitnessVisits,1);
 assert.equal(follower.introDistance(),0);
});

test('The starter corridor is bounded to surveyed pavement and ends at six',()=>{
 assert.match(village,/Math\.hypot\(x-787,y-544\)>36&&\s*pacing\.openingPractice\(state\)&&projectRoad\(\{x,y\}\)\?\.d<=15/);
 assert.equal(pacing.openingPractice({winCount:5,story:{}}),true);
 assert.equal(pacing.openingPractice({winCount:6,story:{}}),false);
 assert.equal(pacing.openingPractice({winCount:2,story:{healerRescued:true}}),false);
 assert.equal(pacing.openingPractice({testKit:true,story:{}}),false);
});

test('Briar Toads favour three wet approaches without replacing the dry-road mix',()=>{
 const samples=(level,point)=>Array.from({length:360},(_,i)=>pacing.ordinaryFoe({level},point,()=>(i+.5)/360));
 for(const point of [{x:1003,y:570},{x:1186,y:593},{x:1425,y:675}]){
  assert.equal(pacing.briarToadGround(point.x,point.y),true);
  assert.equal(samples(1,point).filter(foe=>foe==='slime').length,180);
  assert.equal(samples(2,point).filter(foe=>foe==='slime').length,160);
  assert.equal(new Set(samples(2,point)).size,5,'other ordinary species remain available');
 }
 for(const point of [{x:787,y:544},{x:303,y:578},{x:1249,y:661},{x:1200,y:408}]){
  assert.equal(pacing.briarToadGround(point.x,point.y),false);
  assert.equal(samples(1,point).filter(foe=>foe==='slime').length,72);
  assert.equal(samples(2,point).filter(foe=>foe==='slime').length,60);
 }
 assert.match(village,/if\(pacing\.starterRat\(save\)\)return 'rat'[\s\S]+pacing\.ordinaryFoe\(save,hero\)[\s\S]+if\(target\)foe=target[\s\S]+if\(woods\)foe=/);
 assert.match(village,/if\(x>1060&&x<1400&&y>610&&y<754\)return false;[\s\S]+if\(riverSwim\.entryAt\(\{x,y\},82\)\)return false;/);
});
