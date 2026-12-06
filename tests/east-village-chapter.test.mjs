import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import campaign from '../village-campaign.js';

const source=readFileSync(new URL('../east-village/chapter.js',import.meta.url),'utf8');

function hero(story){
  const key='slot-1', slots=new Map([[key,JSON.stringify({story,silver:7,inventory:{sluiceSeal:true}})]]);
  const controls={slot:key};
  const world={
    refresh(){},suspend(value){controls.paused=value;},
    speak(text,picture,choices){controls.line={text,picture,choices};}
  };
  const ctx=vm.createContext({
    localStorage:{getItem:k=>slots.get(k),setItem:(k,v)=>slots.set(k,v)},
    WillowmereCampaign:campaign,WillowmereProfiles:{saveKey:()=>controls.slot},
    WillowmereEastCombat:{open:b=>{controls.battle=b;}},
    WillowmereCounterweight:{open:p=>{controls.puzzle=p;}},
    location:{search:''},addEventListener(){}
  });
  vm.runInContext(source,ctx);
  const enter=()=>ctx.WillowmereEastChapter.bind(world);
  return {enter,controls,read:()=>JSON.parse(slots.get(key))};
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
  assert.match(h.controls.line.text,/Oren’s well/);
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
  assert(c.action('sunrise'));
  assert.equal(campaign.describe(h.read()).next,null);
  assert.match(c.objective('depth'),/Third Arch/);
  assert.deepEqual(h.read().inventory,{sluiceSeal:true,eastSoundingPlate:true});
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
test('the darkness gives every chapter beat a purpose and the gate is never a prerequisite',()=>{
  const flags={sluiceWardenDefeated:true};
  const h=hero(flags), c=h.enter();
  c.setRoom('street');
  assert.match(c.guidance('street').goal,/roots took the dawn/);
  assert.equal(c.guidance('street').target,'bakery');
  const before=h.read();
  assert(c.action('gate'));
  assert.match(h.controls.line.text,/I shut the gate.*Brina’s window/);
  assert.deepEqual(h.read(),before);
  for(const [stage,room,target,clue] of [
    [{eastBrinaHeard:true},'well','exit',/Brina’s bakery/],
    [{eastBakeryLit:true},'street','well',/oven root/],
    [{eastBakeryLit:true},'well','bucket',/trace the root/],
    [{eastBellHeard:true},'well','weights',/lift the grate/],
    [{eastGrateRaised:true},'well','down',/roots lead down/],
    [{eastGrateRaised:true},'depth','guardian',/guard the light/],
    [{eastGrateRaised:true,eastGuardianDefeated:true},'depth','sunrise',/sunrise/],
    [{eastGrateRaised:true,eastGuardianDefeated:true},'street','well',/well house/],
    [{eastSunriseFreed:true},'street',null,/Third Arch/]
  ]){
    const g=hero({...flags,...stage}).enter().guidance(room);
    assert.equal(g.target,target);
    assert.match(g.objective,clue);
    assert.match(g.goal,stage.eastSunriseFreed?/Dawn is back/:/roots took the dawn/);
  }
  const done=hero({...flags,eastSunriseFreed:true});
  assert(done.enter().action('gate'));
  assert.match(done.controls.line.text,/The rest of the light runs under the gate/);
});


test('Nera cannot be encountered until Edra hears three different warnings and the player accepts',()=>{
  const ready={sluiceWardenDefeated:true,eastSunriseFreed:true,eastBakeryLit:true};
  const h=hero(ready);
  let page=h.enter();
  const pick=(name)=>{
    const choice=h.controls.line.choices.find(([label])=>label===name);
    assert.ok(choice,name);
    choice[1]();
  };
  const ask=(who)=>{assert.equal(page.action(who),true);pick('Ask about the black-haired woman');};
  assert.equal(page.label('nera'),null);
  assert.equal(page.action('nera'),false);
  assert.equal(page.side('street'),null);
  ask('gate');
  assert.match(page.side('street').text,/Ask Brina/);
  ask('brina');
  assert.match(h.controls.line.text,/turned her evil/);
  page=h.enter();
  ask('brina');
  assert.equal(h.read().story.eastNera.heard,1);
  ask('oren');
  ask('gate');
  assert.match(h.controls.line.text,/Ask Sella/);
  assert.equal(page.label('nera'),null);
  ask('sella');
  assert.equal(h.read().story.eastNera.heard,7);
  ask('gate');
  assert.equal(page.label('nera'),null);
  pick('I’ll confront her');
  page=h.enter();
  assert.equal(page.label('nera'),'Confront the woman');
  assert.equal(page.side('street').target,'nera');
  page.action('nera');
  assert.match(h.controls.line.text,/drive me out/);
  assert.equal(h.controls.line.picture,null);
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
