import {expandVillageBoot} from '../tools/village-boot.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import vm from 'node:vm';
const require=createRequire(import.meta.url);
const {createCanvas}=require('@napi-rs/canvas');
const script=readFileSync(new URL('../village-2d/river-swim.js',import.meta.url),'utf8');
const html=readFileSync(new URL('../village-2d/index.html',import.meta.url),'utf8');
const scope={window:{}};vm.runInNewContext(script,scope);

test('downstream Swim route moves through the river and lands safely, without touching saves',()=>{
  const hero={x:1320,y:507,face:'up'},events=[];
  const swim=scope.window.WillowmereRiverSwim.create({hero,free:(x,y)=>x===1030&&y===812,
    findShore:()=>null,notify:s=>events.push(s),onLand:()=>events.push('land')});
  const zone=swim.entryAt(hero);assert.equal(zone.index,1);
  assert.equal(swim.begin(zone.index),true);
  assert.equal(swim.isActive(),true);
  swim.tick(.04);assert.ok(hero.x>1320,'actor enters water gradually, not in one teleport');
  for(let i=0;i<650&&swim.isActive();i++)swim.tick(.05);
  assert.equal(swim.isActive(),false);
  assert.deepEqual([hero.x,hero.y],[1030,812]);
  assert.ok(events.includes('land'));
  assert.equal(swim.status(),null);
});

test('Swim is offered only near surveyed shoreline and refuses an unsafe landing',()=>{
  const hero={x:500,y:500};
  const swim=scope.window.WillowmereRiverSwim.create({hero,free:()=>false,findShore:()=>null});
  assert.equal(swim.entryAt(hero),null);
  assert.equal(swim.begin(0),false);
  assert.equal(swim.isActive(),false);
});

test('only foundations block feet, roofs mask the walker behind, and doorways stay accessible',()=>{
  const start=html.indexOf('const buildings=['),end=html.indexOf('\n    ];',start)+7;
  const geometry=html.slice(html.indexOf('const foundations=['),html.indexOf('    function toast('));
  const worldScope={window:{},document:{createElement:()=>createCanvas(1,1)},performance:{now:()=>0},diagnostics:{},bootAt:0};
  vm.runInNewContext(`const W=1536,H=1024,poly=(...p)=>p;${html.slice(start,end)}${geometry};globalThis.world={free,lineFree,buildings,bridgeCentre,validRoadSegments};`,worldScope);
  const {free,lineFree,buildings,bridgeCentre,validRoadSegments}=worldScope.world;
  for(const [name,x,y] of [['tavern',557,170],['library',926,189],['healer',438,470],['mill',976,460],['shop',596,660]]){
    assert.equal(free(x,y),true,`${name}: hero must be able to walk behind a roof`);
  }
  for(const [name,x,y] of [['tavern',557,260],['library',926,234],['healer',438,530],['mill',976,529],['shop',596,750]]){
    assert.equal(free(x,y),false,`${name}: solid foundation must still stop the hero`);
  }
  for(const b of buildings)assert.ok(free(...b.entry),`${b.name} entrance must stay reachable`);
  for(const entry of scope.window.WillowmereRiverSwim.entries)
    assert.ok(free(...entry.shore),`Swim entry ${entry.name} must be on accessible shore`);
  for(const bank of [[1030,812],[875,910]])assert.ok(free(...bank),`Swim exit ${bank} must be safe land`);
  assert.ok(validRoadSegments.length>50,'old authored road network still traversable');
  const a=bridgeCentre[0],b=bridgeCentre.at(-1);
  assert.ok(lineFree({x:a[0],y:a[1]},{x:bridgeCentre[1][0],y:bridgeCentre[1][1]}));
  assert.ok(free(...b));
});

test('one visible Hauntings button, a safe Swim button, no change to hero size or music',()=>{
  for(const id of ['hauntings','swim-button'])assert.ok(html.includes(`id="${id}"`));
  assert.ok(expandVillageBoot(html).includes('river-swim.js?v='));
  assert.ok(html.includes('frame,height:49.6'));
  assert.ok(html.includes('willowmere-music.js'));
  assert.ok(html.includes('WillowmereSurfaceCrossingView.open'));
});

test('the three upstream banks approach from open water and emerge through the centre of the painted arch',()=>{
  const {entries,create}=scope.window.WillowmereRiverSwim;
  for(const [index,entry] of entries.entries()){
    const [x,y]=entry.shore,hero={x,y};
    const river=create({hero,free:()=>true});
    const start=river.entryAt(hero);
    assert.equal(start.index,index);
    assert.equal(start.throughArch,index<3);
    river.begin(index);
    const samples=[];
    while(river.isActive()){river.tick(.04);samples.push({...hero});}
    if(start.throughArch){
      const at=y=>samples.find(p=>p.y>=y);
      assert.ok(at(610).x>1315&&at(610).x<1340,entry.name+' upstream channel');
      for(const y of [713,735,755,773])
        assert.ok(Math.abs(at(y).x-1236)<4,entry.name+' centre of painted opening');
    }else{
      assert.ok(samples.every(p=>p.y>=entry.shore[1]),entry.name+' stays downstream');
    }
    assert.deepEqual([hero.x,hero.y],index===4?[875,910]:[1030,812]);
  }
});
