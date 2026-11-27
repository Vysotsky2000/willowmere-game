import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import vm from 'node:vm';

const require=createRequire(import.meta.url);
const forest=require('../village-2d/forest-exploration.js');
const html=readFileSync(new URL('../village-2d/index.html',import.meta.url),'utf8');
const battle=readFileSync(new URL('../combat/index.html',import.meta.url),'utf8');

test('deep-forest polygons, canopy and hidden relic all use world coordinates',()=>{
  assert.equal(forest.zoneAt({x:700,y:920})?.id,'southern-hushwood');
  assert.equal(forest.zoneAt({x:787,y:544}),null,'the square is not a forest');
  assert.ok(forest.canopyAt({x:665,y:906}),'trees conceal the walker');
  assert.equal(forest.canopyAt({x:787,y:544}),null);
  assert.ok(forest.nearHollow({x:709,y:943}));
  assert.equal(forest.nearHollow({x:550,y:943}),false);
  assert.equal(forest.foeForLevel(1,()=>.9),'veilmoth','new heroes encounter the weaker creature');
  assert.equal(forest.foeForLevel(2,()=>.99),'briar-revenant');
});

test('forest passages preserve the existing house and river physics',()=>{
  const {createCanvas}=require('@napi-rs/canvas');
  const start=html.indexOf('const buildings='),end=html.indexOf('\n    ];',start)+7;
  const geometry=html.slice(html.indexOf('const foundations=['),html.indexOf('    function toast('));
  const worldScope={forest,window:{},document:{createElement:()=>createCanvas(1,1)},performance:{now:()=>0},diagnostics:{},bootAt:0};
  vm.runInNewContext(`const W=1536,H=1024,poly=(...p)=>p;${html.slice(start,end)}${geometry};globalThis.world={free,lineFree,nearest,buildings};`,worldScope);
  const {free,lineFree,nearest}=worldScope.world;
  for(const [name,x,y] of [['southern hollow',709,943],['south pines',650,927],['western thicket',125,550],['north canopy',708,101]])
    assert.equal(free(x,y),true,`${name} should be accessible under forest cover`);
  assert.equal(free(600,750),false,'shop foundation is still solid');
  assert.equal(free(1370,805),false,'current in the middle of the river remains blocked');
  assert.equal(free(1533,970),false,'the edge of the world is still barred');
  assert.ok(lineFree({x:618,y:954},{x:709,y:943}),'the hollow is reachable through its trees');
  for(const [x,y] of forest.trunkFeet)assert.equal(free(x,y),false,`painted trunk at ${x},${y}`);
  for(const [x,y] of [[810,966],[746,962],[788,976],[830,952],[1399,765]]){
    assert.equal(free(x,y),false,`rock or river at ${x},${y}`);
  }
  for(const [x,y] of [[104,586],[810,966],[1488,777]]){
    const recovered=nearest({x,y},150);
    assert.ok(recovered && free(recovered.x,recovered.y),'standing saves recover to nearby dry feet');
  }
  const corridors=[
    [[187,572],[166,567],[149,557],[141,551]],
    [[671,825],[667,844],[669,861],[676,884]],
    [[141,551],[125,545],[102,549],[88,553],[86,569],[99,572]],
    [[676,884],[684,901],[695,913],[706,925],[722,930],[734,941]],
    [[700,136],[720,118],[744,114],[755,128]],
    [[1458,875],[1470,887],[1483,894],[1495,901],[1505,910],[1504,923],[1489,934],[1470,936],[1460,930]],
    [[1398,685],[1398,736],[1415,743],[1457,745]]
  ];
  for(const path of corridors){
    for(let i=1;i<path.length;i++){
      const [x,y]=path[i-1],[u,v]=path[i];
      assert.ok(lineFree({x,y},{x:u,y:v}),`clear woodland from ${x},${y} to ${u},${v}`);
    }
  }
});

test('forest discovery, encounter routing and battle assets are wired to production systems',()=>{
  assert.match(html,/forest\.canopyAt\(hero\)/);
  assert.match(html,/forest\.zoneAt\(hero\)/);
  assert.match(html,/villageBiome=forest/);
  assert.match(html,/forestHollowFound=true/);
  assert.match(html,/mothglassCharm=true/);
  assert.match(html,/data-sheet-action="forest-hollow-try"|action:'forest-hollow-try'/);
  assert.match(html,/forest-listening-stones-v1\.svg/);
  for(const foe of ['veilmoth','briar-revenant']){
    assert.ok(battle.includes(`${foe}:{name:`)||battle.includes(`'${foe}':{name:`),`${foe} has shared enemy stats`);
    assert.ok(battle.includes(`id==='${foe}'`),`${foe} has math question or rendering logic`);
    assert.ok(battle.includes(`forest-${foe}-v1.svg`),`${foe} art is loaded`);
  }
  assert.match(battle,/html\.forest-encounter \.battle:not\(\.hidden\)/);
  assert.match(battle,/forest-battle-clearing-v1\.svg/);
  assert.match(html,/frame,height:49\.6/,'overworld hero scale has not changed');
});

test('Listening Stones grant their reward once, persist the charm and turn failed rolls into forest fights',()=>{
  const start=html.indexOf('function inspectForestHollow()');
  const end=html.indexOf('function enterAlchemistWorkshop()',start);
  assert.ok(start>0&&end>start);
  const state={story:{},inventory:{},xp:3,gold:4,stats:{WIS:12},skills:{Spot:1}};
  let onComplete=null,lastPanel=null,lastEnemy=null,saves=0;
  const context={window:{WillowmereSkillChallenge:{open:c=>{onComplete=c.onComplete;}}},
    readProgress:()=>state,saveProgress:()=>saves++,statNumber:Number,
    skillBonus:()=>2,questPanel:(...args)=>{lastPanel=args;},closeSheet:()=>{},
    toast:()=>{},launchEncounter:foe=>{lastEnemy=foe;}};
  vm.runInNewContext(html.slice(start,end)+';globalThis.hollow={inspectForestHollow,attemptForestHollow};',context);
  context.hollow.inspectForestHollow();
  assert.match(lastPanel[0],/secret/);
  context.hollow.attemptForestHollow();onComplete({success:false});
  assert.equal(lastEnemy,'veilmoth');
  assert.equal(state.xp,3,'failing the puzzle never grants the relic');
  context.hollow.attemptForestHollow();onComplete({success:true});
  assert.equal(state.story.forestHollowFound,true);
  assert.equal(state.inventory.mothglassCharm,true);
  assert.equal(state.xp,11);
  assert.equal(state.gold,9);
  assert.equal(saves,1);
  context.hollow.inspectForestHollow();
  assert.match(lastPanel[0],/Listening Stones/);
  assert.equal(lastPanel[3].some(v=>v.action==='forest-hollow-try'),false,'the quest cannot be repeated');
});
