import {expandVillageBoot} from '../tools/village-boot.mjs';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import test from 'node:test';

const directorScope={window:{}};
vm.runInNewContext(readFileSync(new URL('../horror/horror-director.js',import.meta.url),'utf8'),directorScope);
const state=()=>({hero:{x:787,y:544,face:'up'},moved:.6,blocked:false});

test('Pilgrim preview uses a clear fixed location and higher visibility without changing normal spawns',()=>{
  const scope={window:{}};
  vm.runInNewContext(readFileSync(new URL('../horror/hollow-pilgrim.js',import.meta.url),'utf8'),scope);
  const pilgrim=scope.window.WillowmereHollowPilgrim.create({sprite:{complete:true,naturalWidth:100},
    free:()=>true,lineFree:()=>true,routeTo:()=>[],anchors:[{x:500,y:500}]});
  const preview={...state(),preview:true};
  assert.equal(pilgrim.start(preview,()=>0),true);
  assert.equal(pilgrim.status().x,787);
  assert.equal(pilgrim.status().y,544);
  pilgrim.tick(2,preview);
  assert.ok(pilgrim.status().alpha>.9);
  assert.ok(pilgrim.status().age<12,'preview remains visible despite the demonstration hero being close');
  pilgrim.cancel();
  assert.equal(pilgrim.start(state(),()=>0),true);
  assert.equal(pilgrim.status().x,500);
  pilgrim.cancel();
});

test('a visible Pilgrim omen arrives after 30 active seconds',()=>{
  const started=[],notices=[];
  const event=id=>({id,eligible:()=>true,start(s){started.push({id,intro:s.intro});return true;},tick:()=>true,cancel(){}});
  const director=directorScope.window.WillowmereHorrorDirector.create({
    events:[event('ambient'),event('windows'),event('pilgrim')],random:()=>0,
    onFirstEvent:id=>notices.push(id)
  });
  for(let i=0;i<299;i++)director.tick(.1,state());
  assert.equal(started.length,0);
  for(let i=0;i<3;i++)director.tick(.1,state());
  assert.deepEqual(started,[{id:'pilgrim',intro:true}]);
  assert.deepEqual(notices,['pilgrim']);
  assert.equal(director.status().firstPending,false);
});

test('the first omen falls back to a visual shadow outside sighting areas',()=>{
  let intro=false,notices=0;
  const director=directorScope.window.WillowmereHorrorDirector.create({events:[
    {id:'windows',eligible:()=>false,start(){throw Error('not eligible');}},
    {id:'pilgrim',eligible:()=>false,start(){throw Error('not eligible');}},
    {id:'ambient',eligible:()=>true,start(s){intro=s.intro;return true;},tick:()=>true,cancel(){}}
  ],random:()=>0,onFirstEvent:()=>notices++});
  for(let i=0;i<310;i++)director.tick(.1,state());
  assert.equal(director.status().event,'ambient');
  assert.equal(intro,true);
  assert.equal(notices,1);
});

test('follow-up sightings can occur in roughly the next minute, with no overlap',()=>{
  const starts=[];let running=0;
  const event=id=>({id,cooldown:120,eligible:()=>true,
    start(){assert.equal(running,0);running++;starts.push(id);return true;},
    tick(){return false;},cancel(){running--;}});
  const director=directorScope.window.WillowmereHorrorDirector.create({
    events:[event('windows'),event('pilgrim')],random:()=>0
  });
  for(let i=0;i<1150;i++)director.tick(.1,state());
  assert.ok(starts.length>=2);
  assert.deepEqual(starts.slice(0,2),['pilgrim','windows']);
});

test('bridge previews never write a cooldown, award penalties, or wake the hero',()=>{
  let writes=0,wakes=0;
  const elt=()=>({hidden:true,style:{},setAttribute(){},remove(){}});
  const scope={window:{},document:{createElement:elt,body:{append(){}}}};
  vm.runInNewContext(readFileSync(new URL('../horror/bridge-horror.js',import.meta.url),'utf8'),scope);
  const bridge=scope.window.WillowmereBridgeHorror.create({
    sprite:{complete:true,naturalWidth:100},audio:{sound(){},hush(){}},
    storage:{getItem(){return null;},setItem(){writes++;}},key:'preview',
    stopPlayer(){},wake(){wakes++;}
  });
  const s={hero:{x:1248,y:662},moved:0,forced:true,preview:true};
  assert.equal(bridge.start(s,()=>0),true);
  for(let i=0;i<120;i++)bridge.tick(.1,s);
  assert.equal(writes,0);
  assert.equal(wakes,0);
  assert.equal(bridge.status().nextAllowed,0);
  bridge.cancel();
});

test('the preview controls share the existing village frame and preserve saves',()=>{
  const html=expandVillageBoot(readFileSync(new URL('../village-2d/index.html',import.meta.url),'utf8'));
  for(const id of ['windows','pilgrim','ambient','scarecrow','bridge'])assert.ok(html.includes('preview-horror-'+id));
  assert.match(html,/if\(horrorPreview\|\|riverSwim\.isActive\(\)\|\|witnessTransition/);
  assert.match(html,/horrorFrameState\.hero=horrorPreview\?\.hero\|\|hero/);
  assert.match(html,/horrorDirector\.tick\(dt,horrorFrame\)/);
  assert.match(html,/horrorPreviewStop\.onclick/);
  assert.match(html,/let cameraHero=horrorPreview\?\.hero\|\|hero/);
  assert.match(html,/if\(horrorPreview\?\.id==='pilgrim'\)/);
  assert.match(html,/watchingWindows\.windows\.find\(w=>w\.id===sight\.id\)/);
  assert.match(html,/zoom=horrorPreview\.originalZoom/);
  assert.match(html,/horror\/horror-director\.js\?v=visibility2/);
  assert.match(html,/horror\/hollow-pilgrim\.js\?v=visibility4/);
  const entry=readFileSync(new URL('../index.html',import.meta.url),'utf8');
  assert.match(entry,/params\.set\('fresh',String\(Math\.floor\(Date\.now\(\)\/60000\)\)\)/);
  assert.doesNotMatch(html,/localStorage\.clear\(/);
});
