import test from 'node:test';
import assert from 'node:assert/strict';
import chase from '../alchemist-workshop/chase-state.js';
import bench from '../alchemist-workshop/quest.js';
import movement from '../alchemist-workshop/movement.js';
import scenes from '../alchemist-workshop/search-room-layout.js';
import campaign from '../village-campaign.js';

const fresh=()=>({started:true,story:{cottageComplete:true},inventory:{bellkeeperCharm:true},gold:10,xp:11});
test('doors open in pursuit order and a reloaded refuge resumes its last solved action',()=>{
 let save=fresh();
 assert.equal(chase.roomOpen(save,'glass'),true);
 assert.equal(chase.roomOpen(save,'attic'),false);
 assert.equal(chase.solve(save,'cellar'),false);
 for(const beat of ['glass','catch1','catch2','attic','cellar']){
  assert.equal(chase.status(save).beat,beat);
  if(['attic','cellar'].includes(beat))assert.equal(chase.roomOpen(save,beat),true);
  assert.equal(chase.solve(save,beat),true);
  assert.equal(chase.solve(save,beat),false);
  save=JSON.parse(JSON.stringify(save));
 }
 assert.equal(chase.roomOpen(save,'refuge'),true);
 assert.equal(chase.solve(save,'refuge'),false);
 assert.equal(chase.advanceStep(save,'refuge',2),false);
 assert.equal(chase.advanceStep(save,'refuge',1),true);
 save=JSON.parse(JSON.stringify(save));
 assert.deepEqual(chase.status(save),{beat:'refuge',step:1});
 assert.equal(chase.advanceStep(save,'refuge',1),false);
 assert.equal(chase.advanceStep(save,'refuge',2),true);
 assert.equal(chase.solve(save,'refuge'),true);
 assert.equal(chase.rescue(save),true);
 save=JSON.parse(JSON.stringify(save));
 assert.equal(chase.status(save).beat,'sketch');
 assert.equal(chase.rescue(save),false);
 assert.equal(chase.dismissSketch(save),true);
 assert.equal(chase.status(save).beat,'done');
 assert.equal(campaign.canEnter(save,'gardenRoots'),true);
 assert.deepEqual([save.xp,save.gold],[23,18]);
 assert.equal(bench.answer(save,12),'solved');
 assert.equal(bench.answer(save,12),'complete');
 assert.deepEqual([save.xp,save.gold],[23,18]);
});
test('existing heroes resume from clue bits and keep independently earned garden, bench and rescue',()=>{
 for(const [clues,beat,step] of [[0,'catch1',0],[2,'attic',0],[15,'cellar',0],[16,'cellar',0],[255,'refuge',0],[511,'refuge',1],[1023,'bell',0]]){
  const save=fresh();save.story.alchemistSearch={started:true,clues};
  assert.deepEqual(chase.status(save),{beat,step});
 }
 const paid=fresh();paid.story.alchemistSearch={started:true,clues:1023,rescued:true};
 assert.equal(chase.status(paid).beat,'done');
 assert.equal(chase.recoverSketch(paid),true);
 assert.equal(chase.recoverSketch(paid),false);
 assert.equal(chase.rescue(paid),false);
 assert.deepEqual([paid.xp,paid.gold],[11,10]);assert.equal(campaign.canEnter(paid,'gardenRoots'),true);
 const oldBench=fresh();oldBench.story.alchemistWorkshopComplete=true;oldBench.inventory.gardenSurveySketch=true;
 assert.equal(bench.measured(oldBench),true);assert.equal(campaign.canEnter(oldBench,'gardenRoots'),true);
 assert.equal(chase.status(oldBench).beat,'glass');
 const testHero=fresh();testHero.testKit=true;testHero.story.alchemistChase={beat:'bell',step:0};
 assert.equal(chase.rescue(testHero),true);assert.deepEqual([testHero.xp,testHero.gold],[11,10]);
});

test('a completed hero can resume a private replay at each of the five fights and earn no second reward',()=>{
 const real=fresh();
 Object.assign(real.story,{alchemistChase:{beat:'done',step:0},alchemistSearch:{started:true,clues:1023,rescued:true},
  alchemistWorkshopComplete:true,alchemistBenchMeasured:true,gardenRootsComplete:true,sisterCompass:true});
 Object.assign(real.inventory,{gardenSurveySketch:true,millRootToken:true});
 real.shopEquip={shield:'wooden-shield'};
 real.alchemistWorkshopPosition={x:323,y:612,face:'right'};
 const original=JSON.stringify(real);
 let draft=chase.createReplay(real);
 assert.equal(draft.alchemistWorkshopPosition,undefined);
 assert.deepEqual(draft.shopEquip,real.shopEquip);
 assert.notEqual(draft.shopEquip,real.shopEquip);assert.notEqual(draft.inventory,real.inventory);
 assert(chase.solve(draft,'glass'));
 for(const beat of ['catch1','catch2','attic','cellar','refuge']){
  const parked=JSON.stringify(draft);
  draft=JSON.parse(parked);
  assert(chase.canResumeReplay(real,draft));assert.deepEqual(chase.status(draft),{beat,step:0});
  if(beat==='refuge'){
   assert(chase.advanceStep(draft,beat,1));draft=JSON.parse(JSON.stringify(draft));
   assert(!chase.solve(draft,beat));assert(chase.advanceStep(draft,beat,2));
  }
  assert(chase.solve(draft,beat));assert(!chase.solve(draft,beat));
 }
 assert(chase.rescue(draft));draft=JSON.parse(JSON.stringify(draft));
 assert(chase.canResumeReplay(real,draft));assert.equal(chase.status(draft).beat,'sketch');
 assert(!chase.rescue(draft));assert(chase.dismissSketch(draft));assert(!chase.canResumeReplay(real,draft));
 assert.deepEqual([draft.xp,draft.gold],[real.xp,real.gold]);
 assert.equal(JSON.stringify(real),original);
});
test('replay eligibility preserves old bench and rescued profiles and ignores missing or invalid drafts',()=>{
 const young=fresh(),benchOnly=fresh(),oldRescue=fresh();
 benchOnly.story.alchemistWorkshopComplete=true;oldRescue.story.alchemistSearch={rescued:true};
 assert.equal(chase.createReplay(young),null);
 for(const owner of [benchOnly,oldRescue]){
  const draft=chase.createReplay(owner);assert(chase.canResumeReplay(owner,draft));
  assert.equal(chase.status(draft).beat,'glass');assert(!chase.canResumeReplay(young,draft));
  for(const stale of [null,owner,{}, {testKit:true,story:{alchemistChase:{beat:'missing'}}}])
   assert(!chase.canResumeReplay(owner,stale));
 }
 assert.equal(chase.status(benchOnly).beat,'glass');assert.equal(chase.status(oldRescue).beat,'done');
});

test('door and walk points match clear floor in all workshop layouts',()=>{
 for(const room of Object.values(scenes)){
  const nav=movement.create(room.layout);
  assert.ok(nav.walkable(room.spawn.x,room.spawn.y));
  assert.ok(nav.walkable(room.bottom.x,room.bottom.y));
  assert.ok(!nav.walkable(15,room.spawn.y));
  assert.ok(!nav.walkable(room.spawn.x,300));
  for(const target of [...room.points,room.rest]){
   assert.ok(nav.walkable(target.x,target.y));
   assert.ok(nav.findPath(room.spawn,target,true)?.length);
  }
 }
});

test('compact painted rooms keep the stairs and all action stations connected without walking over furniture',()=>{
 const wallAndFurniture={
  glass:[[260,858],[822,919],[810,1160],[73,1353]],
  attic:[[254,901],[722,773],[796,1056],[520,1344]],
  cellar:[[244,772],[790,682],[819,877],[190,1116]],
  refuge:[[626,694],[332,1087],[711,1138],[210,728]]
 };
 let previousRefugeArea;
 for(const [id,room] of Object.entries(scenes)){
  const nav=movement.create(room.layout);
  const points=[room.spawn,room.bottom,room.rest,...room.points];
  const area=Math.abs(room.floor.reduce((sum,a,index)=>{
   const b=room.floor[(index+1)%room.floor.length];
   return sum+a[0]*b[1]-a[1]*b[0];
  },0))/2;
  assert.ok(area<(id==='glass'?365_000:300_000),id+' still has an oversized room');
  if(id==='refuge')assert.ok(area<previousRefugeArea*.66,'the hideaway should be smaller than the cellar');
  if(id==='cellar')previousRefugeArea=area;
  for(const [x,y] of wallAndFurniture[id])assert.equal(nav.walkable(x,y),false,id+' allows entering a painted solid');
  for(const a of points)for(const b of points){
   if(a===b)continue;
   const steps=nav.findPath(a,b);
   assert.ok(steps?.length,id+' has unreachable points');
   let from=a;
   for(const to of steps){
    assert.ok(nav.segmentOpen(from.x,from.y,to.x,to.y),'a path crosses a painted solid');
    from=to;
   }
   assert.deepEqual({x:from.x,y:from.y},{x:b.x,y:b.y});
  }
 }
 const refuge=movement.create(scenes.refuge.layout);
 assert.equal(refuge.segmentOpen(scenes.refuge.spawn.x,scenes.refuge.spawn.y,444,551),false,'refuge should bend around the winch wall');
});
