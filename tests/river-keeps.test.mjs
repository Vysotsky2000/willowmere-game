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
    city:[{},{done:true}],quay:[{done:true},{done:true,bridge:true},{done:true,bridge:true,trail:true}]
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

import {weights,load,liftLevel,lightStreet} from '../village-2d/river-keeps/quay.js';

function overlook(){
  const t=run('none',()=>.1);
  t.toMine('net');t.side();t.go('gallery');t.yes('ask',1);t.yes('call');t.yes('chase');
  t.go('echo');t.yes('tap');t.yes('pool','right');t.yes('choose','right');
  t.yes('mica');t.yes('lure','left');t.go('city');
  t.no('go','quay');t.no('weight',24);t.yes('watch');t.no('watch');t.go('quay');
  return t;
}

test('the old overlook stays replayable and only the two exact sets lock the deck',()=>{
  const solved=[];
  for(let mask=0;mask<16;mask++){
    const t=overlook(),old={...t.q()};
    const chosen=weights.filter((_,i)=>mask&(1<<i));
    t.no('trail');t.no('pull');t.no('weight','24');t.no('weight',42);t.no('unhook');
    for(const n of chosen)t.yes('weight',n);
    assert.equal(load(t.q()),chosen.reduce((a,b)=>a+b,0));
    if(!mask)continue;
    t.no('pull',null,t.q().version-1);
    t.yes('pull');t.no('pull');
    t.go('city');t.no('watch');t.no('weight',6);t.go('quay');
    for(const key of Object.keys(old))if(key!=='version')assert.deepEqual(t.q()[key],old[key]);
    assert.deepEqual(t.q().weights,chosen);
    if(load(t.q())===42){
      solved.push(chosen);assert.equal(liftLevel(t.q()),1);
      t.no('weight',24);t.no('unhook');t.yes('trail');t.no('trail');
      t.go('city');t.go('quay');t.no('trail');
      assert(t.q().bridge&&t.q().trail&&t.q().done);
    }else{
      t.no('trail');assert(!t.q().bridge);
      if(load(t.q())<42)assert(liftLevel(t.q())>0&&liftLevel(t.q())<1);
      else assert.equal(liftLevel(t.q()),0);
      t.yes('weight',chosen[0]);assert.equal(liftLevel(t.q()),0);
      t.yes('weight',chosen[0]);assert.equal(load(t.q()),chosen.reduce((a,b)=>a+b,0));
      t.yes('unhook');assert.equal(load(t.q()),0);
      t.yes('weight',18);t.yes('weight',24);t.yes('pull');assert(t.q().bridge);
    }
  }
  assert.deepEqual(solved,[[24,18],[24,12,6]]);
});

test('both walking controls stay on the one deck and out of the wheel and canal',()=>{
  const t=overlook(),make=()=>({surface:surface('quay',t.q())});
  const walk=walkers(make()),to={x:610,y:493};
  const move=(dx,dy,n=60)=>{for(let i=0;i<n;i++)walk.tick(.033,dx,dy);};
  Object.assign(walk.hero,{x:610,y:994});
  move(0,-1);assert(walk.hero.y>=775);
  t.yes('weight',24);t.yes('pull');walk.update(make());
  assert(!walk.walk(to));move(0,-1);assert(walk.hero.y>=775);
  assert(!walkable(make(),354,806));assert(!walkable(make(),145,1100));
  t.yes('weight',18);t.yes('pull');walk.update(make());
  move(0,-1,9);assert(walk.hero.y<700);
  move(-1,0);assert(walk.hero.x>=545);
  move(1,0);assert(walk.hero.x<=675);
  move(0,-1);assert(walk.hero.y<=508&&walk.hero.y>=488);
  t.yes('trail');walk.update(make());
  assert(walk.walk({x:873,y:323}));move(0,0);assert.equal(walk.hero.x,873);
  assert(walk.walk({x:501,y:1371}));move(0,0,120);assert.equal(walk.hero.y,1371);
  for(const x of [198,379,520,707,800])assert(!walkable(make(),x,618));
});

test('lamps lead the walker once each, then the girl pulls Ned clear before the eel strikes',()=>{
  for(const reduced of [true,false]){
    const s={id:'quay',q:{bridge:true},lit:0,hero:{x:610,y:1430},time:0,reduced,pulses:[],evadeAt:-99,evade:0};
    const headings=[],captions=[],lines=[],ui={heading:v=>headings.push(v),caption:v=>captions.push(v),notice:()=>{},line:(_,key)=>lines.push(key)};
    for(const y of [1430,1380,1360,1420,1210,1040,890,1360,493]){
      s.hero.y=y;lightStreet(s,()=>{},ui);
    }
    assert.deepEqual(captions,[1,2,3,4].map(n=>'Lamp '+n+' of 4 lights up.'));
    s.film={id:'undertow',duration:8.8,time:0,done:()=>{}};
    const at=time=>{while(s.film.time<time)direct(s,.04,ui,()=>{});return actors(s)};
    const find=(time,key)=>at(time).find(a=>a.key===key);
    const start=camera(s);
    const ned=find(.5,'ned'),grip=find(1.55,'grip'),safe=find(2.6,'grip');
    assert(safe.x>grip.x+90&&safe.y<grip.y-70&&safe.flip);
    const eel=at(2.7).find(a=>['eel','fin'].includes(a.id));
    assert(Math.abs(eel.x-ned.x)<15&&Math.abs(eel.y-43-ned.y)<45);
    for(const key of ['girl','ned','moss'])assert(find(3.22,key));
    const later=at(6.6);
    assert(later.find(a=>a.key==='girl').x>later.find(a=>a.key==='ned').x);
    assert(later.find(a=>a.key==='moss').x>450);
    if(reduced)assert.deepEqual(camera(s),start);
    assert.deepEqual(lines,['girl',null,'ned',null]);
    assert.deepEqual(headings,['The eel slips away.','Where is she taking them?']);
    assert.deepEqual(at(8.7).map(a=>a.key).sort(),['brass','hero']);
  }
});
