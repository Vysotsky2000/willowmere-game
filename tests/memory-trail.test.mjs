import test from 'node:test';
import assert from 'node:assert/strict';
import trail from '../memory-trail.js';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
test('the first road spell is slot-bound and leaves a faceless memory, never a new item',()=>{
  const s={story:{outfitterQuestComplete:true},inventory:{oldSword:true}};
  assert(trail.eligible(s));
  assert(trail.cast(s,'road-1'));
  assert.equal(trail.cast(s,'road-2'),false);
  assert.match(trail.recall(s),/not her face/);
  assert.deepEqual(s.inventory,{oldSword:true});
  assert.equal(trail.finish(s,'road-2'),false);
  assert(trail.finish(s,'road-1'));
  assert.equal(trail.finish(s,'road-1'),false);
  assert.equal(trail.eligible(s),false);
  const storage={getItem:k=>k===trail.ticketKey?'["slot1","road-1"]':null};
  assert(trail.ticket(storage,'slot1','road-1'));
  assert.equal(trail.ticket(storage,'slot2','road-1'),false);
});
const copy=s=>JSON.parse(JSON.stringify(s));
function memorySave(extra={}){
  return {story:{compassMemoryTaken:true,healerRescued:true,alchemistWorkshopComplete:true,...extra},xp:24,inventory:{compass:true}};
}

test('either village clue leads to the workshop without revealing the girl',()=>{
  for(const id of ['alden','torren']){
    const s=memorySave();
    assert.equal(trail.destination(s),'healer');
    assert(trail.mark(s,id));
    assert(!trail.mark(s,id));
    assert.equal(trail.destination(s),'alchemistWorkshop');
    assert.match(trail.recall(s),/Alchemist/);
    assert.doesNotMatch(trail.route[id],/sister/i);
  }
  assert.notEqual(trail.route.alden,trail.route.torren);
});

test('the denial, physical proof, trust and both favor steps must be saved in order',()=>{
  let s=memorySave({alchemistErrand:3,girlTrail:{workshopHelp:true}});
  for(const [stage,action] of [
    ['ask','deny'],['find-proof','take-proof'],['show-proof','show-proof'],['diplomacy','trust'],
    ['measure','measure'],['fill','fill'],['confess','confess']
  ]){
    assert.equal(trail.workshopStage(s),stage);
    const before=copy(s);
    assert(!trail.advanceWorkshop(s,'give-cure'));
    if(stage!=='confess')assert(!trail.advanceWorkshop(s,'confess'));
    assert(!trail.recordEvidence(s,'brina'));
    assert.deepEqual(s,before);
    assert(trail.advanceWorkshop(s,action));
    assert(!trail.advanceWorkshop(s,action));
    s=copy(s);
  }
  assert.equal(trail.workshopStage(s),'east');
  assert.equal(trail.destination(s),'eastVillage');
  assert.deepEqual(s.inventory,{compass:true,girlPrescription:true});
  assert.equal(s.xp,24);
  assert(trail.asked(s,'alchemist'));
});

test('legacy confession, freed dawn and rumors survive; only new physical clues earn one cure',()=>{
  for(const order of [['brina','edra','oren'],['oren','brina','edra'],['edra','oren','brina']]){
    let s=memorySave({eastSunriseFreed:true,eastNera:{heard:7,met:true},girlTrail:{alchemist:true,edra:true,oren:true,brina:true}});
    assert.equal(trail.workshopStage(s),'east');
    assert.equal(trail.eligible(s),false);
    for(const witness of order){
      assert(!trail.advanceWorkshop(s,'give-cure'));
      assert(!trail.evidenceFound(s,witness));
      assert(trail.recordEvidence(s,witness));
      assert(!trail.recordEvidence(s,witness));
      s=copy(s);
    }
    assert.equal(trail.workshopStage(s),'return');
    assert.equal(trail.destination(s),'alchemistWorkshop');
    assert(!trail.recordDescent(s));
    assert(trail.advanceWorkshop(s,'give-cure'));
    s=copy(s);
    assert.equal(trail.recall(s),'Take the cure below and find her before she loses herself.');
    assert.equal(trail.destination(s),'eastVillage');
    assert(!trail.advanceWorkshop(s,'give-cure'));
    assert(trail.recordDescent(s));
    assert(!trail.recordDescent(s));
    assert.equal(trail.destination(copy(s)),null);
    assert.deepEqual(s.inventory,{compass:true,girlRemedy:true});
    assert.equal(s.xp,24);
    assert.deepEqual(s.story.eastNera,{heard:7,met:true});
    assert(s.story.eastSunriseFreed);
  }
});

test('investigating only grants evidence after each original East Village trust gate',()=>{
  const s=memorySave({girlTrail:{alchemist:true}});
  for(const [id,flag] of [['brina','eastBakeryLit'],['oren','eastGrateRaised'],['edra','eastSunriseFreed']]){
    assert(!trail.recordEvidence(s,id));
    s.story[flag]=true;
    assert(trail.recordEvidence(s,id));
  }
  assert(!trail.recordEvidence(s,'nera'));
  assert.equal(trail.readyForCure(s),true);
  assert(!trail.advanceWorkshop({...s,testKit:true},'give-cure'));
  assert(!trail.recordEvidence(memorySave({eastSunriseFreed:true}),'edra'));
});

test('fresh saves get rising odds and cannot miss the last checkpoint, even before the shield',()=>{
  assert.deepEqual(trail.odds,[...trail.odds].sort((a,b)=>a-b));
  assert.equal(trail.odds.at(-1),1);
  const a={},b={};
  trail.advance(a,12000,()=>.04);
  trail.advance(b,12000,()=>.9999);
  assert.equal(trail.due(a),false);
  assert.equal(trail.due(b),false);
  assert.equal(a.story.memoryRoadPace.after,24000);
  assert.equal(b.story.memoryRoadPace.after,trail.limit);
  const reload=JSON.parse(JSON.stringify(b));
  trail.advance(a,12000,()=>.9999);
  trail.advance(reload,trail.limit-12001,()=>0);
  assert.equal(trail.due(a),true);
  assert.equal(trail.due(reload),false);
  trail.advance(reload,1,()=>{throw new Error('Already rolled');});
  assert.equal(trail.due(reload),true);
  assert.equal(trail.cast(reload,'unavoidable'),true);
  assert.equal(reload.story.memoryRoadPace,undefined);
  assert.equal(trail.advance(reload,trail.limit,()=>0),false);
  assert.equal(trail.advance({testKit:true},trail.limit,()=>0),false);
});

test('older saves receive a head start without losing progress or taking the memory twice',()=>{
  const existing={story:{sluiceWardenDefeated:true,eastSunriseFreed:true},xp:139,inventory:{eastSoundingPlate:true}};
  trail.advance(existing,2000,()=>.999);
  assert.equal(existing.story.memoryRoadPace.walked,26000);
  assert.equal(existing.story.eastSunriseFreed,true);
  assert.equal(existing.xp,139);
  assert.deepEqual(existing.inventory,{eastSoundingPlate:true});
  assert.equal(trail.advance({story:{compassMemoryTaken:true}},trail.limit,()=>0),false);
});

test('only active frame deltas count and a failed checkpoint can retry',()=>{
  let allow=false,total=0;
  const walk=trail.tracker(n=>{if(!allow)return false;total+=n;return true;});
  walk.walk(60);walk.walk(-.1);walk.walk(0);
  for(let i=0;i<42;i++)walk.walk(.05);
  assert.equal(total,0);
  allow=true;walk.flush();
  assert.equal(total,2100);
  walk.flush();
  assert.equal(total,2100);
});

test('an East Village return ticket cannot drift between slots',()=>{
  const map=new Map();
  const storage={setItem:(k,v)=>map.set(k,v),getItem:k=>map.get(k),removeItem:k=>map.delete(k)};
  const url=trail.openRoad(storage,'east-save',true);
  const token=new URL(url,'http://local.invalid').searchParams.get('memoryRoad');
  assert.equal(trail.fromEast(storage,'east-save',token),true);
  assert.equal(trail.fromEast(storage,'west-save',token),false);
  assert.equal(trail.fromEast(storage,'east-save','other'),false);
});


const battleScript=readFileSync(new URL('../combat/memory-thief-battle.js',import.meta.url),'utf8');

function roadBattle(save,legacyTicket=false){
  const scene={preload(){},close(){},play(_M,phase,next){this.phase=phase;this.next=next;}};
  const storage={getItem:()=>legacyTicket?'["slot","old","east"]':null};
  const window={WillowmereMemoryTrail:trail,WillowmereThiefScene:scene,WillowmereInventory:{weaponDamage:()=>6}};
  runInNewContext(battleScript,{window,history:{state:{},replaceState(){}},sessionStorage:storage});
  const engine=window.WillowmereMemoryBattle;
  const element={classList:{add(){},remove(){}},dataset:{},replaceChildren(){}};
  const M={s:copy(save),KEY:'slot',battle:{startXP:save.xp,enemy:{}},$(){return element;},
    battleHearts(){},animateBattle(){},combatQuestion(){},enemyStrike(){},save(){return true;},
    victory(){this.won=trail.finish(this.s,this.battle.memoryToken);}};
  return {scene,storage,engine,M};
}

test('three full opening exchanges precede the theft, even with late-game combinations',async()=>{
  const save={feats:['combo2'],xp:115,inventory:{compass:true},story:{eastNera:{heard:7}}};
  let {engine,M,scene}=roadBattle(save);
  await engine.begin(M,'first');
  let record=M.s.story.memoryThief;
  for(let turn=1;turn<=4;turn++){
    M.battle.hp=engine.hit(M,M.battle,6,true);
    if(turn<4){
      M.battle.hp=engine.hit(M,M.battle,6,false);
      assert.equal(record.phase,'opening');
      assert.equal(record.counter,true);
      record.counter=false;
    }
  }
  assert.equal(M.s.xp,119);
  assert.equal(record.phase,'opening');
  assert.equal(record.counter,true);
  assert(engine.isTheftCounter(M));
  await engine.breakGuard(M);
  assert.equal(record.phase,'still');
  assert.equal(record.counter,false);
  assert.equal(trail.active(M.s),false);
  assert.equal(M.s.story.compassMemoryTaken,undefined);
  await engine.show(M);
  for(const phase of ['still','reach','strands','sister']){
    assert.equal(scene.phase,phase);
    assert.equal(M.s.story.compassMemoryTaken,undefined);
    await scene.next();
  }
  assert.equal(scene.phase,'dissolve');
  assert.equal(M.s.story.compassMemoryTaken,true);
  assert.equal(M.s.story.girlTrail.roadSpell,'first');
  assert.equal(trail.cast(M.s,'first'),false);
  assert.equal(trail.active(M.s),false);
  assert(!trail.finish(M.s,'first'));

  // Reopening during absorption resumes with the first unread loss message.
  ({engine,M,scene}=roadBattle(M.s));
  await engine.begin(M,'first');
  for(const phase of ['face','purpose','empowered']){
    assert.equal(scene.phase,phase);
    await scene.next();
  }
  record=M.s.story.memoryThief;
  assert.equal(record.phase,'fight');
  assert.equal(M.battle.memoryEmpowered,true);
  assert.equal(M.battle.enemy.attack,2);
  assert.ok(M.battle.hp>0);
  M.battle.hp=engine.hit(M,M.battle,M.battle.hp,true);
  await engine.show(M);
  assert.equal(scene.phase,'compass');
  await scene.next();
  assert.equal(scene.phase,'reason');
  await scene.next();
  assert.equal(M.won,true);
  assert.equal(M.s.story.memoryThief,undefined);
  assert.equal(M.s.story.girlTrail.roadSpell,undefined);
  assert.equal(trail.active(M.s),true);
  assert.equal(trail.finish(M.s,'first'),false);
  assert.equal(trail.resumeRoad(M.s),'');
  assert.deepEqual(M.s.inventory,save.inventory);
  assert.deepEqual(M.s.story.eastNera,save.story.eastNera);
});

test('legacy cast, closed tabs and retreats preserve the one-off ticket without blocking old investigations',async()=>{
  const save={feats:[],xp:6,story:{compassMemoryTaken:true,girlTrail:{roadSpell:'old',evidence:{edra:true}}}};
  const {engine,storage,M}=roadBattle(save,true);
  assert(!trail.resumeRoad(save));
  assert(trail.active(save));
  assert(engine.canEnter(save,storage,'slot','old'));
  assert(!engine.canEnter(save,storage,'other','old'));
  await engine.begin(M,'old');
  assert.equal(M.s.story.memoryThief.phase,'fight');
  assert.equal(M.s.story.memoryThief.east,true);
  const reopened=roadBattle(M.s);
  assert(reopened.engine.canEnter(reopened.M.s,reopened.storage,'slot','old'));
  assert(!reopened.engine.canEnter(reopened.M.s,reopened.storage,'slot','copied'));
  assert.match(trail.resumeRoad(reopened.M.s),/memory-thief&memoryRoad=old$/);
  engine.retreat(M);
  assert(!trail.resumeRoad(M.s));
  assert(trail.due(M.s));
  assert.match(trail.resumeRoad(M.s,true),/memoryRoad=old$/);
  assert.deepEqual(M.s.story.girlTrail.evidence,{edra:true});
});

test('the compass identifies a reachable witness and preserves any more advanced investigation objective',()=>{
  const s=memorySave({healerRescued:false});
  assert.match(trail.handoff(s),/Find Alden at the Healer’s Cottage/);
  s.story.healerRescued=true;
  assert.match(trail.handoff(s),/Ask Alden at the Healer’s Cottage/);
  s.story.forgeRescue='free';
  assert.match(trail.handoff(s),/Alden or Torren/);
  trail.mark(s,'alden');
  assert.equal(trail.handoff(s),trail.recall(s));
});


test('memory replay is available only after the one-time encounter is fully settled',()=>{
  assert.equal(trail.canReplay({story:{}}),false);
  assert.equal(trail.canReplay({story:{compassMemoryTaken:true,memoryThief:{phase:'face'}}}),false);
  assert.equal(trail.canReplay({story:{compassMemoryTaken:true,girlTrail:{roadSpell:'unfinished'}}}),false);
  assert.equal(trail.canReplay({story:{compassMemoryTaken:true,girlTrail:{alden:true}}}),true);
});

test('Edra’s shared journal clue works on either map and asks for water, not dawn',()=>{
  const save=memorySave({eastSunriseFreed:true,girlTrail:{alchemist:true,evidence:{brina:true,oren:true}}});
  assert.match(trail.recall(save),/Find Edra on the east bank/);
  assert.match(trail.blocked.edra,/water to the public well/);
  assert.doesNotMatch(trail.recall(save)+' '+trail.blocked.edra,/east gate|dawn|sunrise/i);
});
