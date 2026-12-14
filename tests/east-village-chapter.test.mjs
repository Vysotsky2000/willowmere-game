import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import campaign from '../village-campaign.js';
import memory from '../memory-trail.js';

const source=readFileSync(new URL('../east-village/chapter.js',import.meta.url),'utf8');
const rootwood=readFileSync(new URL('../east-village/rootwood.js',import.meta.url),'utf8');
const houseStories=readFileSync(new URL('../east-village/house-stories.js',import.meta.url),'utf8');

function hero(story,checkpoint={}){
  const key='slot-1', slots=new Map([[key,JSON.stringify({story,silver:7,inventory:{sluiceSeal:true},...checkpoint})]]);
  const controls={slot:key};
  const world={
    refresh(){},hush(){controls.line=null;},suspend(value){controls.paused=value;},
    showPipGrate(){controls.grate=(controls.grate||0)+1;},
    speak(text,picture,choices,title,options){controls.line={text,picture,choices,title,speaker:options?.speaker};}
  };
  const ctx=vm.createContext({
    localStorage:{getItem:k=>slots.get(k),setItem:(k,v)=>slots.set(k,v)},
    WillowmereCampaign:campaign,WillowmereMemoryTrail:memory,WillowmereProfiles:{saveKey:()=>controls.slot},
    WillowmereEastCombat:{open:b=>{controls.battle=b;return true;}},
    WillowmereCounterweight:{open:p=>{controls.puzzle=p;}},
    location:{search:''},addEventListener(){}
  });
  vm.runInContext(houseStories,ctx);
  vm.runInContext(rootwood,ctx);
  vm.runInContext(source,ctx);
  const enter=()=>ctx.WillowmereEastChapter.bind(world);
  function pick(name){
    const choice=controls.line?.choices?.find(([label])=>label===name);
    assert.ok(choice,'Expected dialogue choice: '+name);
    choice[1]();
  }
  return {enter,controls,pick,read:()=>JSON.parse(slots.get(key))};
}
test('East Village honors the original mill ending even on a sparse save',()=>{
  const early=hero({candlegrinDefeated:true,gardenRootsComplete:true});
  assert.equal(early.enter().location(),null);
  assert.equal(early.enter().setRoom('street'),false);
  assert.equal(early.enter().action('brina'),false);
  assert.equal(early.read().story.eastVisited,undefined);
  const h=hero({sluiceWardenDefeated:true});
  assert.equal(campaign.describe(h.read()).next,'eastVillage');
  assert.match(campaign.describe(h.read()).objective,/roots are carrying daylight into East Village/);
  const c=h.enter();
  assert.equal(c.location().room,'street');
  assert.equal(c.setRoom('depth'),false);
  assert.equal(c.label('echo'),null);
});
test('clues, checkpoints and rewards survive room reloads and spent callbacks',()=>{
  const h=hero({sluiceWardenDefeated:true});
  let c=h.enter();
  assert(c.setRoom('bakery'));
  assert(c.remember('bakery',240,475));
  assert.equal(c.action('oven'),false,'Brina still needs to show the growth');
  assert(c.action('brina'));
  c=h.enter();
  assert.equal(c.location().x,240);
  assert.match(c.objective('bakery'),/Oven Briar/);
  c.action('oven');
  const oven=h.controls.battle;
  assert.equal(oven.onWin({count:1}).silver,5);
  oven.onWin({count:1});
  oven.onLeave();
  assert.equal(h.read().silver,12);
  assert.match(h.controls.line.text,/village well/);
  assert.equal(h.controls.line.speaker,'brina','the baker speaks after victory, not the oven');
  assert(c.setRoom('well'));
  assert.equal(c.action('weights'),false);
  assert(c.action('bucket'));
  c.action('weights');
  assert.equal(h.controls.puzzle.onComplete(),false);
  assert(h.controls.puzzle.onProgress(1));h.controls.puzzle.onClose();
  c=h.enter();c.action('weights');
  assert.equal(h.controls.puzzle.stage,1);
  assert(h.controls.puzzle.onComplete());h.controls.puzzle.onClose();
  assert.equal(c.action('weights'),false);
  assert(c.setRoom('depth'));
  c.action('guardian');
  const guard=h.controls.battle;
  guard.onLeave();
  c=h.enter();c.action('guardian');
  assert.equal(h.controls.battle.onWin({count:1}).silver,9);
  h.controls.battle.onLeave();
  assert.equal(guard.onWin({count:1}),false);
  assert.equal(c.action('guardian'),false);
  assert.equal(h.read().silver,21);
  assert(c.action('sunrise'));
  h.pick('24 buckets');
  assert.equal(h.read().story.eastSluiceBalanced,undefined);
  h.pick('29 buckets');
  assert.equal(h.read().story.eastSluiceBalanced,true);
  assert.equal(h.read().story.eastSunriseFreed,undefined);
  c=h.enter();
  assert.match(c.objective('depth'),/Pull the sluice lever/);
  assert(c.action('sunrise'));
  assert.equal(h.read().story.eastWaterRestored,true);
  assert.match(c.objective('depth'),/upstairs/);
  assert(c.setRoom('well'));
  assert(c.action('villagers'));
  assert.match(h.controls.line.picture,/well-jugs-full/);
  assert.equal(h.read().story.eastWellThanksSeen,true);
  assert(c.setRoom('depth'));
  assert(c.action('sunrise'));
  assert.equal(campaign.describe(h.read()).next,null);
  assert.match(c.objective('depth'),/Third Arch/);
  assert.deepEqual(h.read().inventory,{sluiceSeal:true,eastRootwood:1,eastSoundingPlate:true});
  assert.equal(c.label('echo'),null);
});
test('a stale profile cannot claim a fight or write a position',()=>{
  const h=hero({sluiceWardenDefeated:true,compassMemoryTaken:true,eastSunriseFreed:true});
  const c=h.enter();
  assert(c.label('echo'));
  c.setRoom('street');
  c.step(400,'street');
  const original=h.read();
  h.controls.slot='slot-2';
  assert.equal(h.controls.battle.onWin({count:2}),false);
  assert.equal(c.remember('street',15,30),false);
  assert.deepEqual(h.read(),original);
});
test('a sparse dawn save can inspect and keep the three new clues in any witness order',()=>{
  const h=hero({eastSunriseFreed:true,compassMemoryTaken:true,girlTrail:{alchemist:true,edra:true}});
  const choices=()=>Object.fromEntries(h.controls.line.choices||[]);
  for(const [id,room,place] of [['edra','street','gate'],['oren','orenHome','oren'],['brina','bakery','brina']]){
    let chapter=h.enter();
    assert(chapter.setRoom(room));
    const inspect=()=>{
      assert(chapter.action(place));
      choices()['Ask about the girl']();
      assert.equal(h.controls.line.picture,'/investigation-art/'+id+'.svg');
    };
    inspect();
    assert.equal(memory.evidenceFound(h.read(),id),false,'looking alone never collects');
    chapter=h.enter();inspect();
    const keep=choices()['Keep the clue'];
    keep();keep();
    assert.equal(h.controls.line.speaker,null,'the new finding is a note, not another line from the witness');
    assert(memory.evidenceFound(h.read(),id));
    chapter=h.enter();inspect();
    assert.equal(choices()['Keep the clue'],undefined);
  }
  assert(memory.readyForCure(h.read()));
  assert.match(h.enter().objective('street'),/bring the clues to the Alchemist/);
  assert.equal(h.read().story.eastNera,undefined);
  assert.equal(h.read().story.eastGrateRaised,undefined);
  assert.equal(h.read().story.eastGuardianDefeated,undefined);
  assert.deepEqual(h.read().inventory,{sluiceSeal:true});
  assert.equal(h.read().silver,7);
});
test('a returning cure bearer at an old underground checkpoint takes the marked well steps once',()=>{
  const h=hero({eastSunriseFreed:true,compassMemoryTaken:true,girlTrail:{alchemist:true}},{
    inventory:{girlRemedy:true},eastVillagePosition:{room:'depth',x:300,y:400}
  });
  let chapter=h.enter();
  assert.equal(chapter.location().room,'well');
  assert.equal(memory.descended(h.read()),false);
  assert(chapter.setRoom('well'));
  assert.equal(chapter.label('guardian'),null);
  assert.equal(chapter.guidance('well').target,'down');
  assert.equal(chapter.guidance('orenHome').target,'exit');
  assert(chapter.setRoom('orenHome'));assert.equal(memory.descended(h.read()),false);
  assert(chapter.setRoom('well'));assert.equal(memory.descended(h.read()),false);
  assert.equal(chapter.label('down'),'Take the cure down the well steps');
  assert(chapter.setRoom('depth'));
  chapter=h.enter();
  assert.equal(chapter.location().room,'depth');
  assert(memory.descended(h.read()));
  assert.equal(chapter.guidance('depth').target,null);
  assert(chapter.setRoom('well'));
  assert.equal(chapter.label('down'),'Descend the well');
  assert.equal(chapter.guidance('well').goal,'You carried the cure below.');
  assert.equal(chapter.guidance('well').target,null);
  const finished=h.read();
  assert(chapter.setRoom('depth'));assert(chapter.setRoom('well'));
  assert.deepEqual(h.read(),finished);
});
test('the darkness gives every chapter beat a purpose and the gate is never a prerequisite',()=>{
  const flags={sluiceWardenDefeated:true};
  const h=hero(flags), c=h.enter();
  c.setRoom('street');
  assert.match(c.guidance('street').goal,/Bring water back/);
  assert.equal(c.guidance('street').target,'bakery');
  const before=h.read();
  assert(c.action('gate'));
  assert.match(h.controls.line.text,/I shut the gate.*Brina’s window/);
  assert.deepEqual(h.read(),before);
  for(const [stage,room,target,clue] of [
    [{eastBrinaHeard:true},'well','exit',/Brina’s bakery/],
    [{eastBakeryLit:true},'street','publicWell',/Well workroom/],
    [{eastBakeryLit:true},'well','bucket',/comes up dry/],
    [{eastBellHeard:true},'well','weights',/lift the grate/],
    [{eastGrateRaised:true},'well','down',/find the leak/],
    [{eastGrateRaised:true},'depth','guardian',/blocking the sluice/],
    [{eastGrateRaised:true,eastGuardianDefeated:true},'depth','sunrise',/Set the sluice/],
    [{eastGrateRaised:true,eastGuardianDefeated:true},'street','publicWell',/Oren’s cottage/],
    [{eastSunriseFreed:true},'street',null,/Third Arch/]
  ]){
    const g=hero({...flags,...stage}).enter().guidance(room);
    assert.equal(g.target,target);
    assert.match(g.objective,clue);
    assert.match(g.goal,stage.eastSunriseFreed?/well has water/:/Bring water back/);
  }
  const done=hero({...flags,eastSunriseFreed:true});
  assert(done.enter().action('gate'));
  assert.match(done.controls.line.text,/water back.*still take light under the gate/);
});


test('Nera cannot be encountered until Edra hears three different warnings and the player accepts',()=>{
  const ready={sluiceWardenDefeated:true,eastSunriseFreed:true,eastBakeryLit:true};
  const h=hero(ready);
  let page=h.enter();
  const {pick}=h;
  const ask=(who)=>{assert.equal(page.action(who),true);pick('Ask about the black-haired woman');};
  assert.equal(page.label('nera'),null);
  assert.equal(page.action('nera'),false);
  assert.equal(page.side('street'),null);
  ask('gate');
  assert.match(page.side('street').text,/Ask Brina/);
  ask('brina');
  assert.match(h.controls.line.text,/She put my oven out/);
  assert.match(h.controls.line.picture,/homes\/rumor-brina\.svg$/);
  pick('What happened to the fire?');
  assert.match(h.controls.line.text,/poker.*coals.*cold/i);
  pick('Tell me again');
  assert.match(h.controls.line.text,/She put my oven out/);
  page=h.enter();
  ask('brina');
  assert.equal(h.read().story.eastNera.heard,1);
  ask('oren');
  assert.match(h.controls.line.picture,/homes\/rumor-oren\.svg$/);
  assert.equal(h.controls.line.text,'She took Pip. His pawprints go toward the drains.');
  pick('Did you see her take Pip?');
  assert.equal(h.controls.line.text,'No. I saw her by the well. Then Pip was gone.');
  pick('Go on');
  assert.equal(h.controls.line.text,'You didn’t see her. The creatures changed her. Who else could it have been?');
  assert.match(h.controls.line.title,/lower/i);
  ask('gate');
  assert.match(h.controls.line.text,/Ask Sella/);
  assert.equal(page.label('nera'),null);
  ask('sella');
  assert.match(h.controls.line.picture,/homes\/rumor-sella\.svg$/);
  assert.match(h.controls.line.text,/tried to break into my workshop/);
  pick('What did you hear?');
  assert.match(h.controls.line.text,/latch.*bar.*hands/i);
  assert.equal(h.read().story.eastNera.heard,7);
  ask('gate');
  assert.equal(page.label('nera'),null);
  pick('I’ll confront her');
  page=h.enter();
  assert.equal(page.label('nera'),'Confront the woman');
  assert.equal(page.side('street').target,'nera');
  page.action('nera');
  assert.match(h.controls.line.text,/drive me out/);
  assert.match(h.controls.line.picture,/homes\/well-shadow\.svg$/);
  assert.equal(h.read().story.eastNera.met,undefined);
  pick('Lift your torch');
  assert.match(h.controls.line.text,/stole the light/);
  assert.equal(h.read().story.eastNera.met,true);
  assert.equal(page.side('street'),null);
  assert.equal(page.label('nera'),'Talk to Nera');
  assert.equal(h.read().silver,7);
  assert.deepEqual(h.read().inventory,{sluiceSeal:true});
  assert.equal(h.read().story.eastSunriseFreed,true);
  ask('gate');
  assert.match(h.controls.line.text,/I owe her an apology/);
});


test('house inspections and declined favors preserve the missing-girl and Nera checkpoints',()=>{
  const h=hero({eastSunriseFreed:true,compassMemoryTaken:true,girlTrail:{alchemist:true},eastNera:{heard:4}});
  const page=h.enter();
  const choose=name=>Object.fromEntries(h.controls.line.choices)[name]();
  for(const [room,resident,places,opening,followUp] of [
    ['bakery','brina',['ovenMouth','breadOrder','deliveryCrate'],'Who needs bread?','Who needs supper?'],
    ['orenHome','oren',['dogBed','scratches','wetRope','orenBed','supper'],'Find Pip']
  ]){
    page.setRoom(room);
    const before=h.read();
    for(const place of places){
      assert.ok(page.action(place));
      assert.match(h.controls.line.picture,/east-village\/art\/homes\//);
    }
    page.action(resident);
    choose(opening);
    if(followUp){choose(followUp);choose('Not now');}
    if(room==='orenHome')before.story.eastSearchFocus='dog';
    assert.deepEqual(h.read(),before);
    assert.equal(h.enter().houseSides(room).filter(x=>x.quest!=='compass').length,0);
  }
});

test('the picture of a delivered basket is narrated even when reached through Brina',()=>{
  const h=hero({sluiceWardenDefeated:true,eastHouses:{bread:'fed'}});
  const page=h.enter();
  assert(page.action('brina'));
  h.pick('Ask about the bread');
  assert.equal(h.controls.line.speaker,null);
  h.pick('Look inside');
  assert.equal(h.controls.line.speaker,null);
});

test('either way of hearing Oren starts one pawprint trail and counts one witness in any order',()=>{
  const flags={brina:1,oren:2,sella:4};
  const girlTrail={alchemist:true,evidence:{oren:true}};
  const orders=[
    ['oren','brina','sella'],['oren','sella','brina'],['brina','oren','sella'],
    ['brina','sella','oren'],['sella','brina','oren'],['sella','oren','brina']
  ];
  for(const order of orders){
    const h=hero({eastSunriseFreed:true,compassMemoryTaken:true,girlTrail});
    let heard=0;
    for(const id of order){
      const chapter=h.enter();
      assert(chapter.action(id));
      if(id==='oren'&&order[0]==='oren'){
        h.pick('Find Pip');
        h.pick('What happened?');
      }else h.pick('Ask about the black-haired woman');
      heard|=flags[id];
      assert.equal(h.read().story.eastNera.heard,heard);
      const resumed=h.enter();
      assert.equal(resumed.label('nera'),null);
      if(heard&flags.oren){
        assert.equal(h.read().story.eastHouses.dog,'trail');
        assert.match(resumed.houseSides('orenHome')[0].text,/pawprints/i);
        assert.equal(resumed.houseSides('orenHome')[0].target,'exit');
        assert.equal(resumed.houseSides('street')[0].target,'pipTracks');
      }
    }
    const chapter=h.enter();
    assert.equal(chapter.side('street').target,'gate');
    chapter.action('oren');
    h.pick('Ask about the black-haired woman');
    assert.equal(h.read().story.eastNera.heard,7);
    assert.equal(chapter.houseSides('street').filter(x=>x.quest!=='compass').length,1);
    assert.deepEqual(h.read().story.girlTrail,girlTrail);
    assert.equal(h.read().silver,7);
  }
});

test('older rescue checkpoints retain their next action when Oren tells his story again',()=>{
  for(const [dog,next] of [
    ['trail','pipTracks'],['sluice','pipWheel'],['cast','drain'],
    ['crossing','pipPlank'],['return','dogBed'],['home',null]
  ]){
    const h=hero({eastSunriseFreed:true,eastHouses:{dog},eastNera:{heard:4}});
    const chapter=h.enter();
    chapter.action('oren');h.pick('Ask about the black-haired woman');
    const resumed=h.enter();
    assert.equal(h.read().story.eastNera.heard,6);
    assert.equal(h.read().story.eastHouses.dog,dog);
    assert.deepEqual(Array.from(resumed.houseSides(dog==='return'?'orenHome':'street'),s=>s.target),next?[next]:[]);
    assert.equal(h.read().silver,7);
  }
  for(const homes of [{},{eastHouses:{dog:'home',bread:'fed'}}]){
    const h=hero({eastSunriseFreed:true,eastNera:{heard:7,sent:true,met:true},...homes});
    const old=h.read();
    const chapter=h.enter();
    chapter.action('oren');h.pick('Ask about the black-haired woman');h.pick('What did you remember?');
    assert.equal(chapter.label('nera'),'Talk to Nera');
    assert.equal(chapter.houseSides('street').length,0);
    assert.deepEqual(h.read(),old);
  }
});

test('finding Pip at the drain leaves the throw ready after closing and reloading',()=>{
  const h=hero({eastSunriseFreed:true,eastNera:{heard:2},eastHouses:{dog:'cast',pipShadow:'won'}});
  const old=h.read();
  for(let visit=0;visit<2;visit++){
    const chapter=h.enter();
    assert(chapter.action('drain'));
    assert.match(h.controls.line.picture,/homes\/pip-found\.svg$/);
    assert.match(h.controls.line.text,/alive.*behind the drain stones/i);
    assert(h.controls.line.choices.some(([label])=>label==='Throw Pip’s lead'));
    assert.equal(chapter.houseSides('street')[0].target,'drain');
    assert.deepEqual(h.read(),old);
  }
});

test('Pip’s shadow defeat persists and the original lead is gated to victory',()=>{
  const h=hero({eastSunriseFreed:true,eastHouses:{dog:'cast'}});
  const chapter=h.enter();
  assert(chapter.action('drain'));
  assert.match(h.controls.line.picture,/homes\/pip-shadow\.svg$/);
  assert(!h.controls.line.choices.some(([label])=>label==='Throw Pip’s lead'));
  h.pick('Fight the shadow');
  const first=h.controls.battle;
  assert.equal(first.kind,'pip');
  assert.equal(h.controls.paused,true);
  assert.equal(first.onPipResult(false),true);
  assert.equal(first.onPipResult(true),false);
  first.onLeave({pipOutcome:false});
  assert.equal(h.controls.line.title,'Pip has forgotten Oren');
  const returning=h.enter();
  assert.equal(returning.label('drain'),null);
  assert.equal(returning.houseSides('street')[0].target,'pipTracks');
  assert.equal(h.read().story.eastHouses.dog,'lost');
  assert.equal(h.read().silver,7);
});

test('house payoffs survive simultaneous tabs, selected-hero changes, and returning with the cure',()=>{
  const girlTrail={alchemist:true,evidence:{brina:true,oren:true,edra:true}};
  const original={eastSunriseFreed:true,compassMemoryTaken:true,girlTrail,eastNera:{heard:7,met:true}};
  const h=hero({...original,eastHouses:{dog:'return',bread:'deliver'}},{inventory:{girlRemedy:true}});
  const page=h.enter(),other=h.enter();
  assert.equal(page.houseSides('street').filter(x=>x.quest!=='compass').length,2);
  assert.equal(page.guidance('street').target,'publicWell');
  const delivery=chapter=>{
    chapter.action('shutters');
    return Object.fromEntries(h.controls.line.choices)['Pass the basket'];
  };
  const first=delivery(page),duplicate=delivery(other);
  h.controls.slot='slot-2';first();
  assert.equal(h.read().story.eastHouses.bread,'deliver');
  assert.equal(h.read().silver,7);
  h.controls.slot='slot-1';duplicate();first();
  assert.equal(h.read().story.eastHouses.bread,'fed');
  assert.equal(h.read().silver,11);
  assert.ok(page.action('dogBed'));
  assert.ok(other.action('dogBed'));
  const replay=h.enter();
  replay.action('dogBed');replay.action('shutters');
  assert.equal(replay.houseSides('well').filter(x=>x.quest!=='compass').length,0);
  assert.equal(replay.guidance('well').target,'down');
  assert.equal(h.read().silver,15);
  assert.deepEqual(h.read().story,{...original,eastHouses:{dog:'home',bread:'fed'}});
  assert.deepEqual(h.read().inventory,{girlRemedy:true});
});


test('legacy well checkpoints retain the shaft, while domestic favors point back to the cottage',()=>{
  const story={eastVisited:true,sluiceWardenDefeated:true,eastBakeryLit:true,eastNera:{heard:1},
    eastHouses:{dog:'return',woodwork:{started:true,platform:true}}};
  const inventory={eastRootwood:3};
  const h=hero(story,{inventory,eastVillagePosition:{room:'well',x:512,y:448}});
  let c=h.enter();
  assert.deepEqual({...c.location()},{room:'well',x:512,y:448});
  for(const [room,chapterTarget,dogTarget,carpentryTarget,rumorTarget] of [
    ['street','publicWell','well','well','well'],
    ['orenHome','exit','dogBed','oren','oren'],
    ['well','bucket','exit','exit','exit']
  ]){
    assert.equal(c.guidance(room).target,chapterTarget);
    assert.deepEqual(Array.from(c.houseSides(room),clue=>clue.target),[dogTarget,carpentryTarget]);
    assert.equal(c.side(room).target,rumorTarget);
  }
  assert.match(c.guidance('orenHome').objective,/Well workroom.*next to/);
  assert(c.setRoom('orenHome'));assert(c.remember('orenHome',234,401));
  c=h.enter();
  assert.deepEqual({...c.location()},{room:'orenHome',x:234,y:401});
  for(const [object,picture] of [['orenBed','oren-bedtime'],['supper','oren-supper']]){
    assert(c.action(object));
    assert.equal(h.controls.line.picture,`/east-village/art/homes/${picture}.svg`);
  }
  assert(c.setRoom('well'));
  assert.deepEqual(h.read().story,story);
  assert.deepEqual(h.read().inventory,inventory);
  assert.equal(h.read().silver,7);
});

test('raising the grate reveals a lead to Oren next door without collecting the straps from the workroom',()=>{
  const h=hero({sluiceWardenDefeated:true,eastBakeryLit:true,eastBellHeard:true,compassMemoryTaken:true,
    girlTrail:{alchemist:true,evidence:{brina:true}}});
  const c=h.enter();
  assert(c.setRoom('well'));assert(c.action('weights'));
  assert(h.controls.puzzle.onProgress(1));assert(h.controls.puzzle.onComplete());h.controls.puzzle.onClose();
  assert.match(h.controls.line.text,/Ask Oren next door/);
  assert.equal(h.controls.line.choices,undefined);
  assert.equal(memory.evidenceFound(h.read(),'oren'),false);
  assert.equal(c.guidance('well').target,'exit');
  assert.equal(c.guidance('street').target,'well');
  assert(c.setRoom('orenHome'));assert.equal(c.guidance('orenHome').target,'oren');
  assert(c.action('oren'));
  Object.fromEntries(h.controls.line.choices)['Ask about the girl']();
  Object.fromEntries(h.controls.line.choices)['Keep the clue']();
  assert(memory.evidenceFound(h.read(),'oren'));
});

test('Pip’s grate is optional after reunion in either well order and keeps the current investigation',()=>{
  for(const wellDone of [false,true]){
    const facts={sluiceWardenDefeated:true,eastBakeryLit:true,eastHouses:{dog:'return',bread:'fed'},
      eastSearchFocus:'compass',eastNera:{met:true},outdoorLamps:{'east-bridge-ne':'relit'}};
    if(wellDone)Object.assign(facts,{eastSunriseFreed:true,eastWaterRestored:true,eastWellThanksSeen:true});
    const h=hero(facts,{inventory:{eastSoundingPlate:wellDone}});
    const c=h.enter();
    assert.equal(c.label('drain'),null);
    c.action('dogBed');
    assert.equal(h.controls.grate,undefined);
    assert.match(h.controls.line.text,/Pip leaps/);
    assert.equal(h.read().silver,11);
    const before=h.read(),guide=c.guidance('street');
    assert.equal(c.label('drain'),'Look through the grate');
    assert.equal(h.controls.grate,undefined);
    c.action('drain');c.action('drain');
    assert.equal(h.controls.grate,2);
    assert.deepEqual(h.read(),{...before,story:{...before.story,eastHouses:{...before.story.eastHouses,pipGrateSeen:true}}});
    assert.deepEqual(c.guidance('street'),guide);
    const again=h.enter();
    assert.equal(h.controls.grate,2);
    again.action('dogBed');h.pick('What did Pip find?');
    assert.match(h.controls.line.text,/daylight run down a root/);
    assert.deepEqual(again.guidance('street'),guide);
  }
});
test('the grate clue cannot be taken during the lost branch or from an inactive slot',()=>{
  for(const dog of [undefined,'trail','lost','crossing','return']){
    const h=hero({sluiceWardenDefeated:true,eastHouses:{dog}});
    const c=h.enter(),before=h.read();
    assert.equal(c.action('drain'),false);
    assert.deepEqual(h.read(),before);
  }
  const h=hero({sluiceWardenDefeated:true,eastHouses:{dog:'home'}});
  const c=h.enter(),before=h.read();h.controls.slot='slot-2';
  assert.equal(c.action('drain'),false);
  assert.deepEqual(h.read(),before);
});
