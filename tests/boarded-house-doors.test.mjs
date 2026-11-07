import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';

const html=fs.readFileSync(new URL('../village-2d/index.html',import.meta.url),'utf8');
const start=html.indexOf('const boardedDoors=');
const end=html.indexOf('    function enterHealer(){',start);
assert.ok(start>0&&end>start,'boarded-door logic is present in production');
const code=html.slice(start,end);

function fixture(overrides={}){
  let state={level:2,xp:0,stats:{STR:14},skills:{'Open Lock':1},inventory:{lockpickTools:true},
    story:{healerRescued:false,tavernDoorOpen:false,shopDoorOpen:false},completed:{},...overrides};
  let panel=null,check=null,saves=0;
  const context={
    readProgress:()=>state,saveProgress:s=>{state=s;saves++;},closeSheet:()=>{},
    questPanel:(...args)=>{panel=args;},
    window:{WillowmereSkillChallenge:{open:c=>{check=c;}}},
    skillBonus:()=>3,statNumber:(n,fallback=0)=>Number.isFinite(Number(n))?Math.floor(Number(n)):fallback
  };
  vm.runInNewContext(`${code};globalThis.underTest={boardedDoors,houseChapterReady,doorIsOpen,inspectBoardedDoor,startBoardedDoorCheck,finishBoardedDoorCheck}`,context);
  return {api:context.underTest,state:()=>state,panel:()=>panel,check:()=>check,saves:()=>saves};
}

test('new heroes find both tavern and shop barricaded; neither door can be entered',()=>{
  const f=fixture();
  for(const id of ['tavern','shop']){
    assert.equal(f.api.doorIsOpen(f.state(),id),false);
    f.api.inspectBoardedDoor(id);
    assert.match(f.panel()[3][0].label,/Back away/);
    assert.equal(f.panel()[3].length,1);
    assert.match(f.panel()[2],/boarded-.*door-v1\.svg$/);
    assert.equal(f.panel()[4].door,true);
    f.api.startBoardedDoorCheck(id,'force');
    assert.equal(f.check(),null,'must not start math check before healer rescue');
  }
});

test('healer rescue unlocks only the tavern; lockpicking still uses shared math+d20 skill',()=>{
  const f=fixture({story:{healerRescued:true}});
  f.api.inspectBoardedDoor('tavern');
  assert.equal(f.panel()[3].length,3);
  assert.match(f.panel()[3][0].label,/Pick the iron lock/);
  assert.match(f.panel()[3][1].label,/Break down the planks/);
  f.api.startBoardedDoorCheck('tavern','pick');
  assert.equal(f.check().skillName,'Open Lock');
  assert.equal(f.check().dc,11);
  assert.equal(f.check().skillBonus,3);
  assert.match(f.check().description,/three maths problems/);
  const previous=f.check();
  f.api.inspectBoardedDoor('shop');
  assert.equal(f.panel()[3].length,1);
  assert.match(f.panel()[1],/Root Map/);
  f.api.startBoardedDoorCheck('shop','force');
  assert.equal(f.check(),previous,'shop challenge stays locked after just the healer');
});

test('the shop can be unlocked after the House of Books is completed',()=>{
  const f=fixture({story:{healerRescued:true,tavernQuestComplete:true,libraryQuestComplete:true}});
  f.api.inspectBoardedDoor('shop');
  assert.equal(f.panel()[3].length,3);
  f.api.startBoardedDoorCheck('shop','force');
  assert.equal(f.check().skillName,'Strength');
  assert.equal(f.check().dc,14);
  assert.equal(f.check().skillBonus,2);
});

test('each successful door challenge opens only that entrance and awards XP once',()=>{
  const f=fixture({story:{healerRescued:true}});
  f.api.finishBoardedDoorCheck('tavern','pick',{success:true});
  assert.equal(f.state().story.tavernDoorOpen,true);
  assert.equal(f.state().story.shopDoorOpen,undefined);
  assert.equal(f.api.doorIsOpen(f.state(),'shop'),false);
  assert.equal(f.state().xp,2);
  assert.match(f.panel()[3][0].action,/enter-unsealed-tavern/);
  f.api.finishBoardedDoorCheck('tavern','pick',{success:true});
  assert.equal(f.state().xp,2,'repeating a successful check must not farm XP');
  f.api.finishBoardedDoorCheck('shop','force',{success:true});
  assert.equal(f.api.doorIsOpen(f.state(),'shop'),false,'shop cannot be forced immediately after healer');
  assert.equal(f.state().xp,2);
  f.state().story.libraryQuestComplete=true;
  f.api.finishBoardedDoorCheck('shop','force',{success:true});
  assert.equal(f.state().story.shopDoorOpen,true);
  assert.equal(f.state().xp,4);
});

test('failed checks preserve closed doors and player progress',()=>{
  const f=fixture({story:{healerRescued:true,libraryQuestComplete:true}});
  f.api.finishBoardedDoorCheck('shop','force',{success:false});
  assert.equal(f.api.doorIsOpen(f.state(),'shop'),false);
  assert.equal(f.saves(),0);
  assert.equal(f.state().xp,0);
  assert.match(f.panel()[3][0].label,/Try again/);
});

test('old saves with started tavern or outfitter quests are never re-locked',()=>{
  const f=fixture({story:{tavernVisited:true,outfitterQuest:'active',healerRescued:false}});
  assert.equal(f.api.doorIsOpen(f.state(),'tavern'),true);
  assert.equal(f.api.doorIsOpen(f.state(),'shop'),true);
});

test('each completed chapter unlocks exactly the next previously closed house',()=>{
  const f=fixture(),s=f.state(),can=id=>f.api.houseChapterReady(s,id);
  const order=['tavern','library','shop','forestCottage'];
  const flags=['healerRescued','tavernQuestComplete','libraryQuestComplete','outfitterQuestComplete'];
  for(let stage=0;stage<flags.length;stage++){
    assert.deepEqual(order.map(can),order.map((_,i)=>i<stage));
    s.story[flags[stage]]=true;
    assert.deepEqual(order.map(can),order.map((_,i)=>i<=stage));
  }
});

test('legacy library and cottage visits remain accessible without replaying earlier chapters',()=>{
  const f=fixture({story:{libraryPageRead:true,cottageJournalRead:true}});
  assert.equal(f.api.houseChapterReady(f.state(),'library'),true);
  assert.equal(f.api.houseChapterReady(f.state(),'forestCottage'),true);
  assert.equal(f.api.houseChapterReady(f.state(),'shop'),false);
});

test('the village uses inspected doors and guards both interior navigation functions',()=>{
  assert.match(html,/if\(b\.id==='tavern'\)\{inspectBoardedDoor\('tavern'\)/);
  assert.match(html,/if\(b\.id==='shop'\)\{inspectBoardedDoor\('shop'\)/);
  assert.match(html,/function enterTavern\(\)\{\s*if\(!doorIsOpen\(readProgress\(\),'tavern'\)\)/);
  assert.match(html,/function enterShop\(\)\{\s*if\(!doorIsOpen\(readProgress\(\),'shop'\)\)/);
  assert.match(html,/tavernDoorOpen:false,shopDoorOpen:false/);
});

test('direct interior URLs cannot bypass locked doors, but prior quest saves still work',()=>{
  const tavern=fs.readFileSync(new URL('../tavern/index.html',import.meta.url),'utf8');
  const shop=fs.readFileSync(new URL('../shop/index.html',import.meta.url),'utf8');
  const library=fs.readFileSync(new URL('../house-books/index.html',import.meta.url),'utf8');
  const cottage=fs.readFileSync(new URL('../forest-cottage/index.html',import.meta.url),'utf8');
  assert.match(tavern,/!entryStory\.tavernDoorOpen&&!entryStory\.tavernVisited/);
  assert.match(shop,/!entryStory\.shopDoorOpen&&!entryStory\.outfitterQuest/);
  assert.match(library,/!entry\.testKit&&!entry\.story\.tavernQuestComplete/);
  assert.match(cottage,/!entry\.testKit&&!entry\.story\.outfitterQuestComplete/);
  for(const page of [tavern,shop,library,cottage]){
    assert.match(page,/location\.replace\('\/village-2d\/'\);return;/);
    const scripts=[...page.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)]
      .map(x=>x[1]).filter(Boolean);
    for(const source of scripts)new vm.Script(source);
  }
});
