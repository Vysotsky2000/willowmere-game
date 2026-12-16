import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import encounters from '../combat/legacy-encounters.js';
import {journal,apply,eligible,allowed,goal,battle,lift,rooms,other,questions,note} from '../village-2d/river-keeps/journal.js';
import {path,clear,walkable} from '../village-2d/under-river/paths.js';
import {walkers} from '../village-2d/under-river/walk.js';
import {map,objective} from '../village-2d/under-river/shore.js';
import {surface,sites} from '../village-2d/river-keeps/floor.js';
import {actors,windows,camera} from '../village-2d/river-keeps/stage.js';
import {pool,drip,throwAt,swim,landing,wet,depth} from '../village-2d/river-keeps/eels.js';
import {direct} from '../village-2d/river-keeps/cues.js';
import {source} from '../village-2d/river-keeps/paint.js';

const rescued={version:53,room:'bank',boy:'home',knocks:2,rope:true,cups:[1,4],crown:'told'};
function run(crown='told',random=()=>.33){
  let s={xp:24,hp:4,maxHp:7,silver:19,gold:11,inventory:{riverClam:2},skills:{Swim:3},
    villagePosition:{x:978,y:554},story:{riverBoy:{...rescued,crown},eastHouses:{dog:'home'},eastNera:{met:true},
      pipNight:{stage:'finished'},reedglassCave:{rope:true}}};
  const original=structuredClone(s),q=()=>journal(s);
  function act(type,value,version=q().version){
    const result=apply(s,version,{type,value,to:value},encounters.defenseQuestion,random);
    // Simulate a full storage round trip at every opportunity.
    s=JSON.parse(JSON.stringify(s));
    const check=structuredClone(s);delete check.story.riverKeeps;
    assert.deepEqual(check,original);
    const text=goal(q());
    assert(text.length>0&&text.length<60,text);
    return result;
  }
  const yes=(type,value)=>assert.ok(act(type,value),type+' '+value+' in '+q().room);
  const no=(type,value,version)=>{
    const before=structuredClone(s);assert.equal(act(type,value,version),false,type+' '+value+' in '+q().room);
    assert.deepEqual(s,before);
  };
  const go=id=>yes('go',id);
  function toMine(who='ferry'){
    no('read');no('go','bank');yes('talk');no('talk');yes('read');
    no('promise','leave');yes('promise',who==='net'?'ask':'tell');go('bank');
    no('witness',who);no('reeds');no('go','sluice');yes('prints');no('thread',who);
    yes('witness',who);no('thread',who==='ferry'?'net':'ferry');yes('thread',who);no('go','sluice');
    yes('reeds');go('sluice');no('cross','stone');no('follow');yes('hush');no('go','mine');
    yes('follow');no('go','mine');yes('cross',who==='net'?'stone':'soft');go('mine');
    no('go','gallery');
  }
  function win(){
    yes('fight');
    for(const expected of ['hit','safe','hit','safe','won']){
      const task=battle(q().fight);assert(task.options.includes(task.answer));
      assert.equal(act('answer',task.answer),expected);
    }
    assert.equal(q().route,'rails');assert.equal(q().fight,undefined);
  }
  function side(){
    no('oil');yes('pin');no('lift',63);yes('oil');
    const before=q().version;assert.equal(act('lift',56),'miss');assert.equal(q().version,before);
    assert.equal(lift(q()).answer,63);yes('lift',63);no('go','gallery');
    assert.equal(lift(q()).answer,25);assert.equal(act('lift',25),'open');
    assert.equal(q().route,'side');assert.equal(q().oil,true);no('fight');
  }
  return {get save(){return s;},q,act,yes,no,go,toMine,win,side};
}

test('only a later cottage visit after the original indoor answer is eligible',()=>{
  for(const riverBoy of [undefined,{rescue:'rats'},{rescue:'safe'},...['lost','promise','thread','awake','walking','bank','inside']
      .map(boy=>({...rescued,boy})),{...rescued,rescue:'safe'}]){
    const s={story:{riverBoy}},old=structuredClone(s);
    assert(!eligible(s));assert.doesNotMatch(map(s),/What the River Keeps/);
    assert(!apply(s,0,{type:'talk'}));assert.deepEqual(s,old);
  }
  assert(!eligible({story:{riverBoy:rescued},testKit:true}));
  const t=run();
  assert(eligible(t.save));assert.match(map(t.save),/Visit Toma and Ned/);
  assert.match(map(t.save),/What the River Keeps/);assert.equal(objective(t.save),null);
  t.yes('talk');t.no('read',undefined,0);
  assert.match(map(t.save),/Return to Garden Cottage/);assert.match(objective(t.save),/Garden Cottage/);
  assert.match(map(t.save),/Walk to the red float/);
  assert.equal(note,'The girl with the black hair said to come when I heard three knocks. I heard them tonight. Please don’t follow me.');
});

test('the first account is remembered, each account stands alone, and Rill is optional',()=>{
  const t=run();t.toMine('ferry');t.no('rill','none');t.yes('rill','secret');t.no('rill','refuse');
  t.go('sluice');t.go('bank');t.yes('witness','net');
  assert.equal(t.q().first,'ferry');t.no('thread','net');
  t.go('cottage');t.no('promise','ask');t.go('bank');t.go('sluice');t.go('mine');t.win();
  const u=run('declined');u.toMine('net');u.no('rill','secret');u.side();
  assert.equal(u.q().first,'net');assert.equal(u.q().ferry,undefined);
});

test('stoneback carries the load through both carts, uses shared defence and preserves a lost fight',()=>{
  const t=run();t.toMine();t.no('retry');t.yes('fight');t.no('retry');t.no('go','sluice');t.no('pin');
  const task=battle(t.q().fight),bad=task.options.find(a=>a!==task.answer);
  t.no('answer',-999);assert.equal(t.act('answer',bad),'miss');
  assert.deepEqual(battle(t.q().fight),task);t.yes('answer',bad);
  assert.equal(t.act('answer',bad),'lost');assert.equal(t.q().fight.guard,0);
  t.no('answer',task.answer);t.yes('retry');assert.equal(t.q().fight.guard,3);
  t.yes('retreat');t.no('answer',task.answer);t.no('retreat');
  t.yes('pin');t.yes('oil');t.yes('lift',63);t.yes('fight');t.yes('retreat');
  assert.equal(lift(t.q()).answer,25);t.win();assert.equal(t.q().oil,true);
  for(let roll=0;roll<24;roll++){
    const f={roll,guard:3,...encounters.defenseQuestion(()=>roll/24)};
    const [load,guard,hook,dodge,ram]=[0,1,2,3,4].map(beat=>battle({...f,beat}));
    assert.equal(load.answer,[56,72,64][roll%3]);assert.equal(guard.answer,f.a-f.b);assert(f.a%10>=f.b);
    assert.equal(hook.answer,load.answer+27);assert.equal(ram.answer,hook.answer-18);
    assert.equal(dodge.answer,roll%2?'Right':'Left');
    for(const a of [load,guard,hook,dodge,ram]){
      assert(a.options.includes(a.answer));assert.equal(a.options.length,new Set(a.options).size);
    }
  }
});

test('both routes, all three single questions and either imitation reach the open ending exactly once',()=>{
  for(const side of [true,false])for(const i of [0,1,2])for(const voice of ['left','right']){
    const t=run(side?'none':'told',()=>voice==='left'?.03:.97);
    t.toMine(side?'net':'ferry');
    if(side)t.side();else t.win();
    t.no('fight');t.no('oil');t.go('gallery');t.no('call');t.no('chase');t.no('go','echo');t.no('ask',questions.length);
    t.yes('ask',i);t.no('ask',(i+1)%3);t.go('mine');t.go('gallery');assert.equal(t.q().asked,i);
    t.yes('call');t.no('call');t.no('go','echo');t.yes('chase');t.go('echo');
    assert.equal(t.q().voice,voice);t.no('choose',voice);t.no('mica');t.no('lure',voice);t.no('go','city');
    t.yes('tap');t.no('choose',other(voice));t.yes('pool',voice);
    assert.equal(t.act('choose',voice),'caught');t.no('go','city');assert(!t.q().revealed);
    t.go('gallery');t.go('echo');assert.equal(t.q().voice,voice);
    t.yes('pool',other(voice));t.yes('choose',other(voice));t.no('choose',voice);t.no('lure',other(voice));
    if(side){t.no('lure',voice);t.yes('mica');t.no('mica');}else t.no('mica');
    t.yes('lure',voice);t.no('watch');t.go('city');assert(!t.q().done);
    t.yes('watch');t.no('watch');assert.equal(objective(t.save),null);
    t.go('echo');t.go('city');t.no('watch');assert(t.q().done);
    assert.equal(allowed(t.q(),'cottage'),false);assert.equal(allowed(t.q(),'missing'),false);
  }
});

test('every interaction is reachable from every other site across gate, route and character changes',()=>{
  const stages={
    cottage:[{}],bank:[{}],sluice:[{},{down:true},{down:true,crossed:'stone'}],
    mine:[{},{pin:true,oil:true,route:'side'},{route:'rails'}],
    gallery:[{},{gone:true}],
    echo:[{voice:'left'},{voice:'right',tapped:true,revealed:true,oil:true},{voice:'left',tapped:true,revealed:true,oil:true}],
    city:[{}]
  };
  assert.deepEqual(Object.keys(stages),Object.keys(rooms));
  for(const [id,variants] of Object.entries(stages))for(const state of variants){
    const floor={surface:surface(id,state,true)};
    const targets=sites(id,state,true).map(({id,tx:x,ty:y})=>({id,x,y}));
    targets.push({...floor.surface.entry,id:'spawn'});
    for(const a of targets)for(const b of targets){
      const way=path(floor,a,b),label=id+' '+a.id+' to '+b.id;
      assert(way.length,label);
      for(const [i,p] of way.entries()){
        assert(walkable(floor,p.x,p.y),label);
        assert(clear(floor,i?way[i-1]:a,p),label);
      }
    }
    const walk=walkers(floor);
    for(const p of targets){
      let arrived=false;
      assert(walk.walk(p,()=>{arrived=true;}));
      for(let i=0;i<185&&!arrived;i++)walk.tick(.04,0,0);
      assert(arrived,id+' walking to '+p.id);
      assert.equal(walk.child,null);
    }
  }
  for(const [room,x,y] of [['cottage',681,990],['bank',316,837],['bank',753,1157],['sluice',512,931],
      ['mine',471,624],['mine',234,697],['gallery',409,811],['gallery',558,787],['gallery',722,824],['city',513,956]]){
    assert(!surface(room,{},true).contains(x,y),room+' solid '+x+','+y);
  }
  assert(surface('mine',{route:'rails'},true).contains(471,624));
  assert(surface('gallery',{gone:true},true).contains(409,811));
});

test('blind eels follow the splash and leave a silent player alone, even across a long pause',()=>{
  assert(wet({x:737,y:679}));assert(!landing({x:780,y:699}));
  assert.equal(depth({x:840,y:540}),0);
  assert(landing({x:857,y:634}));assert(landing({x:302,y:405}));
  for(const mode of ['splash','soft','pebble','bad throw']){
    const p=pool(),q={down:true,hush:true},walk=walkers({surface:surface('sluice',q)});
    Object.assign(walk.hero,{x:mode==='pebble'||mode==='bad throw'?228:485,y:1228});
    drip(p);
    for(let i=0;i<60;i++)assert.notEqual(swim(p,.04,walk.hero,0,false),'bite');
    assert(!throwAt(p,walk.hero,{x:121,y:1357}));
    if(mode.includes('throw')||mode==='pebble'){
      assert(throwAt(p,walk.hero,mode==='pebble'?{x:120,y:746}:{x:579,y:888}));
      for(let i=0;i<500;i++)swim(p,.04,walk.hero,0,false);
      assert.equal(p.budget,920);
    }
    let bite=false;
    assert(walk.walk({x:857,y:634}));
    for(let i=0;i<160&&!bite&&!landing(walk.hero);i++){
      const steps=walk.hero.steps;
      walk.tick(mode==='soft'?.016:.04,0,0);
      bite=swim(p,.04,walk.hero,walk.hero.steps-steps,mode==='soft')==='bite';
    }
    assert.equal(bite,mode==='splash'||mode==='bad throw',mode);
    assert.equal(landing(walk.hero),!bite,mode);
  }
});

test('the stoneback guards the rails through the whole side lift ride',()=>{
  for(const reduced of [true,false]){
    const s={id:'mine',q:{route:'side',loaded:true,oil:true},hero:{x:752,y:511},
      time:10,reduced,hitAt:-Infinity,evadeAt:-Infinity,evade:0};
    for(const time of [0,.5,.8,1.38,1.7]){
      s.film={id:'hoist',time};
      const beast=actors(s).find(a=>a.key==='stone');
      assert.equal(beast.y,624);
      assert.equal(beast.alpha,1);
    }
    s.q.route='rails';s.film={id:'ram',time:1.25};
    assert.equal(actors(s).find(a=>a.key==='stone').alpha,0);
  }
});

test('the film clock supplies countable silent cues and readable reduced-motion poses',()=>{
  for(const reduced of [true,false]){
    const s={id:'sluice',q:{hush:true},hero:{x:495,y:1114},time:0,poseAt:0,pulses:[],reduced,evadeAt:-99,evade:0};
    const captions=[],ui={caption:text=>captions.push(text),notice:()=>{}};
    const play=(id,duration)=>{
      let ended=0;s.film={id,duration,time:0,done:()=>ended++};
      s.film.paused=true;direct(s,1,ui,()=>{});assert.equal(s.film.time,0);s.film.paused=false;
      for(let i=0;i<100;i++){s.time+=.04;direct(s,.04,ui,()=>{});}
      assert.equal(ended,1);assert.equal(s.film,null);
    };
    const find=key=>actors(s).find(a=>a.key===key);
    assert.equal(find('ned').id,'signal');play('knocks',2.14);
    assert.equal(captions.length,3);assert.equal(s.pulses.length,3);
    s.pose='grip';assert(find('grip'));s.pose='';
    s.film={id:'pull',time:.85};const first=find('pull');s.film.time=2.1;
    const stair=find('pull');assert(stair.y>first.y&&stair.x>first.x);
    s.id='gallery';s.q={asked:1};s.pose='fear';s.film=null;
    assert.equal(find('girl').id,'shield');assert.equal(find('ned').id,'flinch');assert.equal(find('moss').id,'crouch');
    s.film={id:'chase',time:.56};
    assert(find('moss').x>722);assert.equal(find('ned').id,'flinch');
    s.film.time=2;assert(!find('moss'));assert(find('ned').x>find('girl').x);
    s.id='echo';s.q={voice:'right'};captions.length=0;play('reply',2.65);
    assert.deepEqual(captions.map(v=>v.match(/[12]/)?.[0]),['1','2','1','2']);
    s.q.revealed=true;const ghost=find('voice');assert.equal(ghost.id,'mimic');
    s.hero.x+=170;assert(find('voice').x>ghost.x);
    s.id='city';s.q={};s.focus='street';s.film={id:'street',time:.63};const light=find('lantern'),a=camera(s);
    assert(light);s.film.time=5.95;assert(find('lantern').x>light.x);
    if(reduced)assert.deepEqual(camera(s),a);
    assert(windows.length>=8);assert(windows.every(([at],i)=>i===0||windows[i-1][0]<at));
  }
});

test('canonical people, registered paintings and alpha cutouts stay in the game tree',()=>{
  for(const name of ['cottage','ned','stride-a','stride-b','toma','crowned']){
    assert(source(name).endsWith('/under-river/art/'+name+'.svg'));
  }
  assert(source('nera').endsWith('/east-village/art/nera-standing.svg'));
  const entries=JSON.parse(fs.readFileSync(new URL('../assets/cutout-review.json',import.meta.url))).assets;
  const art=new URL('../village-2d/river-keeps/art/',import.meta.url);
  for(const name of fs.readdirSync(art)){
    const record=entries.find(a=>a.path==='village-2d/river-keeps/art/'+name);
    const key=name.split('.')[0];assert.equal(source(key),new URL(name,art).href);
    assert.equal(record.role,rooms[key]?'scene':'cutout');
    if(record.role==='cutout')assert(record.review.checkerboard&&record.review.noTerrain);
  }
});
