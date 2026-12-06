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
test('existing memory saves pick up the route without replay; asked clues stay independent',()=>{
  const s={story:{compassMemoryTaken:true,healerRescued:true,alchemistWorkshopComplete:true}};
  assert.equal(trail.eligible(s),false);
  assert(trail.mark(s,'alden'));
  assert.match(trail.recall(s),/East Gate/);
  assert.equal(trail.mark(s,'edra'),false);
  assert.equal(trail.mark(s,'brina'),false);
  s.story.eastBakeryLit=true;
  assert(trail.mark(s,'brina'));
  assert.match(trail.recall(s),/Get the dawn back/);
  s.story.eastSunriseFreed=true;
  assert(trail.mark(s,'edra'));
  assert.match(trail.recall(s),/alchemist/);
  assert(trail.mark(s,'alchemist'));
  assert.match(trail.recall(s),/turned her away/);
  assert.doesNotMatch(Object.values(trail.route).join(' '),/sister/i);
});
test('samples and workshop repairs are independent evidence of trust; test saves are excluded',()=>{
  assert.equal(trail.helped({story:{alchemistErrand:1}}),false);
  assert(trail.helped({story:{alchemistErrand:3}}));
  assert(trail.helped({story:{girlTrail:{workshopHelp:true}}}));
  assert.equal(trail.eligible({testKit:true,story:{outfitterQuestComplete:true}}),false);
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
