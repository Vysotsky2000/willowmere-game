import test from 'node:test';
import assert from 'node:assert/strict';
import trail from '../memory-trail.js';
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
