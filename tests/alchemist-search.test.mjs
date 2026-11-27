import test from 'node:test';
import assert from 'node:assert/strict';
import search from '../alchemist-workshop/alchemist-search.js';
import workshop from '../alchemist-workshop/quest.js';
import movement from '../alchemist-workshop/movement.js';
import scenes from '../alchemist-workshop/search-room-layout.js';
import campaign from '../village-campaign.js';

const open=()=>({started:true,story:{cottageComplete:true},inventory:{},gold:10,xp:11});
const solve=(state,room)=>{
 for(const task of search.roomTasks(room)){
  assert.equal(search.next(state,room).id,task.id);
  assert.equal(search.solve(state,room,task.id,[-1]),false);
  assert.equal(search.solve(state,room,task.id,task.answer),true);
  assert.equal(search.solve(state,room,task.id,task.answer),false);
 }
};
test('both wings are visitable in either order, with two different refuge conflicts and one rescue prize',()=>{
 for(const order of [['attic','cellar'],['cellar','attic']]){
  const state=open();
  assert.equal(search.roomOpen(state,'attic'),false);
  assert.equal(search.start(state),true);
  assert.equal(search.start(state),false);
  assert.equal(search.roomOpen(state,'attic'),true);
  assert.equal(search.roomOpen(state,'cellar'),true);
  assert.equal(search.roomOpen(state,'refuge'),false);
  solve(state,order[0]);
  assert.equal(search.roomOpen(state,'refuge'),false);
  assert.equal(search.solve(state,order[1],search.roomTasks(order[1])[1].id,[0,0,0]),false);
  solve(state,order[1]);
  assert.equal(search.roomOpen(state,'refuge'),true);
  assert.equal(search.rescue(state),false);
  const tasks=search.roomTasks('refuge');
  assert.notEqual(tasks[0].kind,tasks[1].kind);
  solve(state,'refuge');
  assert.equal(search.rescue(state),true);
  assert.equal(search.rescue(state),false);
  assert.equal(search.status(state).rescued,true);
  assert.deepEqual({gold:state.gold,xp:state.xp},{gold:18,xp:23});
 }
});
test('working search saves do not replace old campaign book, vial procedure, sketch or chapter flags',()=>{
 const old=open();old.story.alchemistWorkshopComplete=true;old.story.gardenRootsComplete=true;
 old.inventory={gardenSurveySketch:true,gardenRoot:true};
 assert.equal(campaign.canEnter(old,'gardenRoots'),true);
 const oldStory={...old.story},oldInv={...old.inventory};
 search.start(old);solve(old,'attic');solve(old,'cellar');solve(old,'refuge');search.rescue(old);
 assert.deepEqual(Object.fromEntries(Object.keys(oldStory).map(k=>[k,old.story[k]])),oldStory);
 assert.deepEqual(old.inventory,oldInv);
 const fresh=open();assert.equal(workshop.answer(fresh,12),'solved');
 assert.equal(campaign.canEnter(fresh,'gardenRoots'),true);
 assert.equal(search.status(fresh).started,false);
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
