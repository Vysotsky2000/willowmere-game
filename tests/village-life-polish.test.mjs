import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';

const require=createRequire(import.meta.url);
const {createCanvas}=require('@napi-rs/canvas');
const file=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8');

test('rescued or reopened houses retain their light without changing the background',()=>{
  const scope={window:{}};vm.runInNewContext(file('village-2d/village-life.js'),scope);
  const windows=[
    {id:0,building:0,x:90,y:70,w:22,h:22},
    {id:3,building:4,x:140,y:70,w:22,h:22},
    {id:6,building:8,x:190,y:70,w:22,h:22}
  ];
  const life=scope.window.WillowmereVillageLife.create({windows});
  assert.equal(life.status().lit,0);
  life.tick(.03,{hero:{x:400,y:400},story:{healerRescued:true,tavernDoorOpen:true,shopDoorOpen:true},blocked:true});
  assert.equal(life.status().lit,3);
  const canvas=createCanvas(260,150),g=canvas.getContext('2d');
  g.fillStyle='#243231';g.fillRect(0,0,260,150);
  const before=g.getImageData(10,10,1,1).data.slice();
  life.draw(g,1000);
  assert.deepEqual([...g.getImageData(10,10,1,1).data],[...before],
    'no rectangular ground patch follows the windows');
  assert.notDeepEqual([...g.getImageData(140,70,1,1).data],[...before],
    'the rescued healer has a warm lit window');
});

test('unrescued windows can shutter for six seconds, with a long cooldown',()=>{
  const scope={window:{}};vm.runInNewContext(file('village-2d/village-life.js'),scope);
  const sounds=[];
  const life=scope.window.WillowmereVillageLife.create({
    windows:[{id:3,building:4,x:100,y:100,w:18,h:20}],
    random:()=>0,sound:(kind)=>sounds.push(kind)
  });
  life.tick(40,{blocked:true});
  life.tick(.2,{hero:{x:105,y:140},story:{healerRescued:false}});
  assert.equal(life.status().shutter,3);
  assert.deepEqual(sounds,['knock']);
  life.tick(7,{hero:{x:105,y:140},story:{healerRescued:false}});
  assert.equal(life.status().shutter,null);
  assert.ok(life.status().cooldown>50);
});

test('battle audio has its own preference, clearer unlock and stronger gain',()=>{
  const source=file('battle-music.js');
  assert.match(source,/willowmere-battle-music-enabled-v2/);
  assert.ok(source.includes("kind==='battle'&&!embedded?battleKey:ambientKey"));
  assert.match(source,/Play music/);
  assert.ok(source.includes("kind==='battle'?.88:.42"));
  assert.match(source,/document\.addEventListener\('click'/);
});

test('swim entry becomes a safe bank and can cancel a pending random battle',()=>{
  const source=file('village-2d/index.html');
  const body=source.slice(source.indexOf('function canEncounterAt('),source.indexOf('function encounterFoe('));
  const env={pacing:{starterRat:()=>false},riverSwim:{entryAt:p=>p.x>1200&&p.y>500?{index:2}:null},livedStory:{}};
  vm.runInNewContext(body+'this.canEncounterAt=canEncounterAt',env);
  assert.equal(env.canEncounterAt(1250,600),false);
  assert.equal(env.canEncounterAt(100,600),true);
  assert.equal(env.canEncounterAt(787,544),false,'central roads are safe for the first chapter');
  assert.equal(env.canEncounterAt(787,544,{story:{healerRescued:true}}),true,'central roads give later heroes arithmetic');
  assert.equal(env.canEncounterAt(1250,600,{story:{healerRescued:true}}),false,'river access stays safe after rescue');
  assert.equal(env.canEncounterAt(602,803),true,'shopyard is dangerous before rescue');
  env.livedStory.shopDoorOpen=true;
  assert.equal(env.canEncounterAt(602,803),false,'shopyard becomes safe once reclaimed');
  const cancelSource=source.slice(source.indexOf('function releasePendingEncounterForSwim('),source.indexOf('// A lightweight character sheet'));
  const removed=[];
  const scope={encounter:{pending:true,walked:400,next:450},encounterTimer:42,
    clearTimeout:n=>removed.push(n),document:{body:{classList:{remove:n=>removed.push(n)}}},
    sessionStorage:{removeItem:k=>removed.push(k)},encounterReturnKey:'return',Math};
  scope.resetEncounters=()=>{scope.encounter.walked=0;};
  vm.runInNewContext(cancelSource+'this.release=releasePendingEncounterForSwim',scope);
  assert.equal(scope.release(),true);
  assert.equal(scope.encounter.pending,false);
  assert.equal(scope.encounter.walked,0);
  assert.deepEqual(removed,[42,'encountering','return']);
});

test('mobile player UI hides QA tools while keeping 44px touch controls',()=>{
  const html=file('village-2d/index.html');
  assert.match(html,/hauntings'\)\.hidden=!developerMode/);
  assert.doesNotMatch(html,/toggle-test-kit|Testing equipment/);
  assert.match(html,/min-height:44px/);
  assert.match(html,/villageLife\.draw\(ctx,now\)/);
  for(const source of html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)){
    if(source[1].trim())new vm.Script(source[1]);
  }
});
