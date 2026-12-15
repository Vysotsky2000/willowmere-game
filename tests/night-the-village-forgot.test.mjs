import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import campaign from '../village-campaign.js';
import memory from '../memory-trail.js';

function run(name,ctx){
  vm.runInContext(readFileSync(new URL('../east-village/'+name+'.js',import.meta.url),'utf8'),ctx,{filename:name});
}
function setup(story={}){
  const selected='hero-one';
  const wallet={silver:24,xp:68,inventory:{eastSoundingPlate:true},shopEquip:{shield:'wooden-shield'}};
  const data=new Map([[selected,JSON.stringify({...wallet,story:{
    sluiceWardenDefeated:true,eastHouses:{dog:'home',bread:'fed'},
    compassMemoryTaken:true,girlTrail:{alchemist:true,evidence:{brina:true}},
    eastNera:{heard:7,sent:true,met:true},eastSunriseFreed:true,...story
  }})]]);
  const events={slot:selected,writes:0};
  const ctx=vm.createContext({
    location:{search:''},addEventListener(){},
    localStorage:{getItem:k=>data.get(k),setItem(k,v){
      if(events.full)throw new Error('Quota exceeded');
      data.set(k,v);events.writes++;
    }},
    WillowmereCampaign:campaign,WillowmereMemoryTrail:memory,
    WillowmereProfiles:{saveKey:()=>events.slot},
    WillowmereNightView:{
      scene(id,stolen,replay,options){events.scene={id,stolen,replay,options};},
      hearth(pick,keep){events.hearth={pick,keep};},
      ledger(){events.ledger=true;},
      supplies(id,work,save,finish){events.job={id,work,save,finish};}
    },
    WillowmereEastCombat:{open(battle){events.battle=battle;return true;}}
  });
  ctx.window=ctx;
  for(const name of ['layout','night-trail','night-bend','night-chapter','house-stories','chapter'])run(name,ctx);
  const world={
    refresh(){},hush(){},suspend(v){events.paused=v;},moveToRoom(r){events.room=r;},
    speak(line,picture,choices){events.line=line;events.choices=choices;}
  };
  return {read:()=>JSON.parse(data.get(selected)),enter:()=>ctx.WillowmereEastChapter.bind(world),
    events,trail:ctx.WillowmerePipNight,bend:ctx.WillowmereNightBend};
}

test('only an actual rescue receipt activates the bakery, including on an untouched old slot',()=>{
  for(const dog of [undefined,'trail','lost','crossing','return']){
    const {enter,events,trail,read}=setup({eastHouses:{dog}});
    const c=enter();
    assert.equal(trail.stage(read()),null);
    assert.equal(c.label('welcome'),null);
    assert.equal(c.setRoom('lampBend'),false);
    assert.equal(events.writes,0);
  }
  const {read,enter,trail,events}=setup();
  const guide={houses:[{id:'eastVillage',enter:true},{id:'oldMill',current:true}]};
  assert.equal(enter().guidance('street').target,'welcome');
  assert.equal(enter().guidance('orenHome').target,'exit');
  const mapped=trail.mapGuide(read(),guide);
  assert.equal(mapped.next,'eastVillage');
  assert.match(mapped.objective,/Brina’s bakery/);
  assert.equal(mapped.houses[1].current,false);
  assert.equal(guide.houses[1].current,true);
  assert.equal(trail.mapGuide(read(),{houses:[{id:'eastVillage'}]}),null);
  assert.equal(events.writes,0);
});

test('a partial search survives re-entry, and old conversations cannot advance the next stage',()=>{
  const {read,enter,trail,events}=setup();
  const before=read();
  let c=enter();
  assert(c.action('welcome'));
  assert.equal(events.scene.id,'homecoming');
  assert.equal(c.action('welcome'),false);
  c=enter();assert(c.action('oren'));
  assert.equal(events.scene.id,'forgotten');
  assert.equal(c.guidance('street').goal,'Find what stole Oren’s memory.');
  c.action('oren');assert.match(events.line,/He can stay/);
  for(const id of ['scratches','wetRope','wetRope'])enter().action(id);
  assert.equal(enter().guidance('orenHome').target,'dogBed');
  assert.equal(enter().label('thread'),null);
  enter().action('dogBed');
  assert.equal(enter().guidance('orenHome').target,'thread');
  enter().action('thread');
  assert.equal(events.scene.stolen,true);
  assert.equal(trail.stage(read()),'oil');
  const after=read();delete after.story.pipNight;
  assert.deepEqual(after,before);
});

test('supply work, passage, interrupted fights and the retreat are checkpointed without paying twice',()=>{
  const {enter,events,trail,bend,read}=setup({pipNight:{stage:'oil'}});
  const before=read();
  let c=enter();
  assert(c.setRoom('lampBend'));assert(!c.setRoom('lampHouse'));
  assert(bend.blocked(read().story,569));assert(!bend.blocked(read().story,600));
  c.action('oil');const oil=events.job;
  assert(oil.save([2,6]));
  enter().action('oil');assert.deepEqual([...events.job.work.used],[2,6]);
  assert(events.job.finish());
  assert(!oil.save([2]));assert(!oil.finish());
  enter().action('boards');assert(events.job.finish());
  assert(!read().story.pipNight.work);
  assert(bend.blocked(read().story,509));assert(!bend.blocked(read().story,535));
  c=enter();c.action('toad');const old=events.battle;
  old.onLeave();assert.equal(old.onWin(),false);
  assert.equal(events.paused,false);assert(!c.setRoom('lampHouse'));
  c.action('toad');assert(events.battle.onWin());events.battle.onLeave();
  assert(!bend.blocked(read().story,253));
  assert(c.setRoom('lampHouse'));
  for(const id of ['ledger','tools','ledger','drawer'])enter().action(id);
  assert(events.ledger);
  assert.equal(trail.stage(read()),'thief');
  enter().action('shuttersLight');
  assert(events.battle.onWin().memory);assert(events.battle.onWin().memory);
  events.battle.onLeave();events.battle.onLeave();
  assert.equal(events.scene.id,'released');
  assert(trail.forgotten(read()));assert.equal(trail.stage(read()),'return');
  assert.equal(enter().guidance('lampHouse').target,'exit');
  enter().action('oren');assert.equal(events.scene.id,'remembered');
  assert(!trail.forgotten(read()));
  enter().action('oren');assert.match(events.line,/Pip!/);
  assert.equal(enter().guidance('street').target,'sella');
  enter().action('sella');
  for(const [room,target] of [['street','publicWell'],['well','down'],['depth','sunrise']]){
    assert.equal(enter().guidance(room).target,target);
  }
  enter().action('sunrise');
  assert.equal(trail.stage(read()),'finished');
  assert.match(trail.notes(read()).join(' '),/14 Frostfall.*Third Arch/);
  const after=read();delete after.eastVillagePosition;delete after.story.eastVisited;
  delete after.story.pipNight;delete before.story.pipNight;assert.deepEqual(after,before);
});

test('the fork never opens the well, pays the sluice reward or supplies a missing clue',()=>{
  const {enter,read,trail}=setup({eastSunriseFreed:false,pipNight:{stage:'sounding'}});
  assert.equal(enter().guidance('street').target,'bakery');
  assert.equal(enter().setRoom('depth'),false);
  assert.equal(enter().label('sunrise'),null);
  assert.equal(trail.stage(read()),'sounding');
  assert.equal(trail.mapGuide(read(),{houses:[{id:'eastVillage',enter:true}]}),null);
});

test('failed storage and changed profiles never play the next scene or grant a victory',()=>{
  const a=setup();
  a.events.full=true;
  a.enter().action('welcome');
  assert(!a.events.scene);assert.equal(a.trail.stage(a.read()),'bakery');
  assert.match(a.events.line,/could not be saved/);
  const b=setup({pipNight:{stage:'thief'}});
  b.enter().action('shuttersLight');
  b.events.slot='another';
  assert.equal(b.events.battle.onWin(),false);
  b.events.battle.onLeave();
  assert.equal(b.events.writes,0);assert.equal(b.trail.stage(b.read()),'thief');
});


test('the optional fireside choice preserves the quest and saves once on the selected hero',()=>{
  const {read,enter,trail,events}=setup({pipNight:{stage:'return'}});
  const old=read();
  assert.equal(enter().guidance('orenHome').target,'oren');
  assert(enter().action('oren'));
  assert.equal(trail.stage(read()),'sella');
  assert.equal(events.scene.id,'remembered');
  events.scene.options.onHearth();
  const first=events.hearth;
  assert.equal(first.pick,null);
  assert.equal(first.keep('other'),false);
  events.slot='another-hero';
  assert.equal(first.keep('blanket'),false);
  events.slot='hero-one';
  assert(first.keep('blanket'));
  assert.equal(first.keep('hand'),false);
  assert.equal(read().story.pipNight.hearth,'blanket');
  const local=read();
  assert.equal(local.silver,old.silver);assert.equal(local.xp,old.xp);
  assert.deepEqual(local.inventory,old.inventory);
  const chapter=enter();
  chapter.action('oren');
  events.choices.find(([label])=>label==='Sit with Pip')[1]();
  assert.equal(events.hearth.pick,'blanket');
  assert.equal(chapter.guidance('street').target,'sella');
  assert(chapter.action('sella'));
  assert.match(events.line,/brass compass/);
  assert.equal(trail.stage(read()),'sounding');
});

test('completed and skipped saves do not have to replay the memory fight',()=>{
  for(const phase of ['sella','sounding','finished']){
    const {read,enter,trail,events}=setup({pipNight:{stage:phase},eastVillagePosition:{room:'orenHome'}});
    const old=read();
    enter().action('oren');
    events.choices.find(([label])=>label==='Sit with Pip')[1]();
    assert.equal(events.hearth.pick,null);
    assert.deepEqual(read(),old);
    assert(events.hearth.keep('hand'));
    assert.equal(trail.stage(read()),phase);
  }
});
