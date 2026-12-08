import {expandVillageBoot} from '../tools/village-boot.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';

const file=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');

function village(){
  const source=file('village-2d/index.html');
  const start=source.indexOf("    let musicZone=''");
  const end=source.indexOf('    function startRiverSwim()',start);
  assert(start>=0&&end>start);
  const calls=[];
  const scope={window:{
    WillowmereBattleMusic:{scene:id=>calls.push(['scene',id])},
    WillowmereMusic:{scene:id=>calls.push(['village',id])}
  },sheetContent:{firstElementChild:null},wraithRun:null,divePlaying:false,
    fishingCheck:null,swimChecking:false,riverSwim:{isActive:()=>false}};
  vm.createContext(scope);
  vm.runInContext(source.slice(start,end),scope);
  return {scope,calls,tick:(now,forest=false)=>scope.updateMusicZone(now,forest),
    cave(phase){scope.sheetContent.firstElementChild={classList:{contains:id=>id==='rg-room'},dataset:{phase}};},
    surface(){scope.sheetContent.firstElementChild=null;}};
}

test('Reedglass discovery and mechanisms switch immediately and Surface restores the village',()=>{
  const f=village();
  f.cave(undefined);f.tick(0);
  assert.deepEqual(f.calls,[['scene','mystery'],['village','mystery']]);
  for(const phase of ['arrival','rest','complete']){f.cave(phase);f.tick(1);}
  assert.equal(f.calls.length,2,'reading and resting do not restart the cue');
  for(const phase of ['drift','drift-result','load','bell-result']){f.cave(phase);f.tick(2);}
  assert.deepEqual(f.calls.slice(-2),[['scene','puzzle'],['village','puzzle']]);
  assert.equal(f.calls.length,4,'mechanism results continue the same puzzle track');
  f.cave('rest');f.tick(3);
  assert.deepEqual(f.calls.slice(-2),[['scene','mystery'],['village','mystery']]);
  f.cave('load');f.tick(4);
  assert.deepEqual(f.calls.slice(-2),[['scene','puzzle'],['village','puzzle']]);
  f.surface();f.tick(5);
  assert.deepEqual(f.calls.slice(-2),[['scene',''],['village','']]);
});

test('cave music yields to an existing activity and returns to forest without boundary delay',()=>{
  const f=village();
  f.tick(0,true);f.tick(649,true);
  assert.equal(f.calls.length,0,'ordinary forest boundaries still debounce');
  f.tick(651,true);
  assert.deepEqual(f.calls.slice(-2),[['scene','forest'],['village','forest']]);
  f.cave('arrival');f.tick(652,true);
  assert.deepEqual(f.calls.slice(-2),[['scene','mystery'],['village','mystery']]);
  f.scope.wraithRun={stage:'fight'};f.tick(653,true);
  assert.deepEqual(f.calls.slice(-2),[['scene','river-wraith'],['village','river-wraith']]);
  f.scope.wraithRun=null;f.cave('load');f.tick(654,true);
  assert.deepEqual(f.calls.slice(-2),[['scene','puzzle'],['village','puzzle']]);
  f.surface();f.tick(655,true);
  assert.deepEqual(f.calls.slice(-2),[['scene','forest'],['village','forest']]);
});

test('optional Alchemist repairs use puzzle music, restore on exit, and leave potion fights on the workshop theme',()=>{
  const source=file('alchemist-workshop/search-room.js');
  const start=source.indexOf("  let musicScene=''");
  const end=source.indexOf('  function cancelRoute()',start);
  assert(start>=0&&end>start);
  const calls=[];
  const scope={puzzles:{active:false},window:{WillowmereBattleMusic:{start:id=>calls.push(id)}}};
  vm.createContext(scope);
  vm.runInContext(source.slice(start,end),scope);
  const tick=combat=>scope.updateMusicScene(combat);
  tick(null);tick(null);
  assert.deepEqual(calls,['alchemist-workshop'],'one standalone cue keeps its own music control');
  scope.puzzles.active=true;tick(null);tick(null);
  assert.deepEqual(calls,['alchemist-workshop','puzzle']);
  scope.puzzles.active=false;tick(null);
  assert.deepEqual(calls,['alchemist-workshop','puzzle','alchemist-workshop']);
  scope.puzzles.active=true;tick({beat:'refuge'});
  assert.equal(calls.length,3,'a potion fight is not a calm repair puzzle');
  scope.puzzles.active=false;tick(null);
  assert.equal(calls.length,3);
});

test('the live soundtrack entry points load the recorded player before the score engine',()=>{
  for(const page of ['village-2d','alchemist-workshop','combat']){
    const html=expandVillageBoot(file(page+'/index.html'));
    const tags=[...html.matchAll(/<script\b([^>]*)src="\/(recorded-music|battle-music)\.js\?v=uploaded[0-9]+"[^>]*><\/script>/g)];
    assert.deepEqual(tags.map(match=>match[2]),['recorded-music','battle-music'],page);
    assert.equal(tags.every(match=>/\bdefer\b/.test(match[1])),page==='alchemist-workshop',page);
  }
});
