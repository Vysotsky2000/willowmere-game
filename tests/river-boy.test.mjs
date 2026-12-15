import {test} from 'node:test';
import assert from 'node:assert/strict';
import {journal,apply,goal,allowed,still,lead,drips,rooms,calls} from '../village-2d/under-river/journal.js';
import {start,turn,answer} from '../village-2d/under-river/duel.js';
import {points} from '../village-2d/under-river/paths.js';
import {arrival,atHome,objective,map} from '../village-2d/under-river/shore.js';
import encounters from '../combat/legacy-encounters.js';
const defense=encounters.defenseQuestion;

function trip() {
  let save={xp:21,silver:17,hp:2,gold:18,inventory:{riverClam:1},skills:{Swim:0},
    story:{pipNight:{stage:'finished',hearth:{blanket:true}},thirdStepRecovery:'looking',reedglassCave:{lineTied:true}}};
  const state=()=>journal(save);
  const act=(type,params={},at=state().version)=>{
    const out=apply(save,at,{type,...params},defense);
    // Every action must survive a full reload, including unfinished fights.
    save=JSON.parse(JSON.stringify(save));
    const [target,text]=goal(state());
    assert(target&&text&&text.length<=55,'Missing or overlong objective '+text);
    return out;
  };
  const go=to=>assert.ok(act('go',{to}),state().room+' → '+to);
  const no=(type,params,at)=>{
    const copy=structuredClone(save);
    assert.equal(act(type,params,at),false,type+' must stay locked in '+state().room);
    assert.deepEqual(save,copy);
  };
  const win=()=>{
    const last=state().fight.kind==='rats'?2:4;
    for(let i=0;i<=last;i++){
      const q=turn(state().fight);
      assert(q);
      assert.equal(act('answer',{value:q.answer}),i===last?'won':q.hit?'hit':'safe');
    }
    assert(!state().fight);
  };
  function dive(){
    assert(act('challenge'));win();assert(act('accept'));no('accept');no('dive');
    assert(act('dive',{bed:true}));go('market');
  }
  return {get save(){return save;},state,act,no,go,win,dive};
}

test('Toma needs rescuing exactly once, even after a retreat, defeat, declined request or reload',()=>{
  const t=trip(),{act,no,state,win}=t,old=structuredClone(t.save);
  const door={x:978,y:554},bank={x:1301,y:574},rope={x:1313,y:508};
  assert.match(map(t.save),/Save Toma from the rats/);assert(!atHome(t.save));
  assert.match(arrival(t.save,bank),/Save Toma/);
  no('accept');no('dive',{bed:true});no('arrive');
  assert(act('challenge'));assert.equal(state().fight.kind,'rats');
  assert(act('flee'));no('accept');assert(act('challenge'));
  for(let i=0;i<3;i++){
    const q=turn(state().fight);
    assert.equal(act('answer',{value:q.options.find(n=>n!==q.answer)}),i===2?'lost':'miss');
  }
  assert.equal(state().fight.guard,0);no('accept');assert(act('retry'));
  const v=state().version;
  win();no('answer',{value:42},v);no('challenge');no('retry');no('dive',{bed:true});
  assert.equal(state().rescue,'safe');assert(atHome(t.save));
  assert.match(map(t.save),/Go to Garden Cottage/);
  assert.doesNotMatch(map(t.save),/red float|Save Toma/);
  assert.match(arrival(t.save,door),/Enter Garden Cottage/);
  assert.match(objective(t.save),/Ask Toma/);
  const {riverBoy,...story}=t.save.story;
  assert.deepEqual({...t.save,story},old);
  assert(act('accept'));no('challenge');no('accept');
  assert.match(map(t.save),/Walk to the red float/);assert.match(arrival(t.save,rope),/rope/);
  assert.deepEqual(state(),{version:state().version,room:'bank',boy:'lost',crown:'none'});
});

test('released saves keep their cave, interrupted boat taps and one reunion reward',()=>{
  const existing={version:41,room:'bank',boy:'bank',crown:'told',rope:true,notes:1,called:true,fed:true};
  for(const knocks of [0,1,2]){
    const save={xp:4,silver:1,story:{riverBoy:{...existing,knocks}}};
    const q=()=>journal(save),act=type=>apply(save,q().version,{type},defense);
    assert(atHome(save));assert.match(map(save),/Go to Garden Cottage/);
    assert.doesNotMatch(map(save),/Save Toma|red float/);
    assert(!act('challenge')&&!act('knock')&&!act('reply')&&!act('dive'));
    assert(act('arrive'));assert.equal(q().knocks,knocks);
    assert(!act('arrive')&&!act('dive'));
    for(let i=knocks;i<2;i++)assert(act('knock'));
    assert(act('reply'));assert.equal(save.xp,12);assert.equal(save.silver,4);
    assert.match(map(save),/Visit Toma and Ned/);
    const done=structuredClone(save);
    assert(!act('arrive')&&!act('challenge')&&!act('knock')&&!act('reply'));
    assert.deepEqual(save,done);
  }
  const cave={story:{riverBoy:{...existing,room:'nest',from:'cut',boy:'thread'}}};
  const before=structuredClone(cave);
  assert.match(objective(cave),/red float/);assert.match(map(cave),/Go to Garden Cottage/);
  assert(!apply(cave,41,{type:'arrive'},defense));
  assert.deepEqual(cave,before);
});

test('The Boy Beneath the River · a declined bargain never traps Ned or opens the king or the well',()=>{
  const t=trip(),{state,act,no,go,dive}=t;
  assert(!t.save.story.riverBoy);
  no('reply');no('go',{to:'market'});dive();
  assert(act('decline'));
  no('go',{to:'court'});no('crown');
  assert.equal(goal(state())[0],'cut');
  go('cut');no('go',{to:'well'});go('nest');
  no('restore');no('escort');no('help');
  assert(act('find'));no('escort');
  assert.equal(goal(state())[0],'ned');
  assert(act('help'));no('restore');no('escort');
  go('cut');no('go',{to:'well'});
  go('market');assert.equal(goal(state())[0],'rill');
  go('ledge');assert(act('swimUp'));assert.equal(state().room,'bank');
  assert(act('dive'));go('market');assert(act('agree'));
  go('court');no('go',{to:'nest'});no('swimUp');go('market');
  assert.equal(goal(state())[0],'court');
});

test('the bank rats, King Rusk and the thief have distinct tactics, high tables and fair defense',()=>{
  for(const kind of ['rats','king','thief'])for(let roll=0;roll<24;roll++){
    const f=start(kind,false,defense,()=>roll/24);
    const product=[],last=kind==='rats'?2:4;
    for(let i=0;i<=last;i++){
      const q=turn(f);
      assert(q.options.includes(q.answer));assert.equal(new Set(q.options).size,q.options.length);
      assert.deepEqual(turn(JSON.parse(JSON.stringify(f))),q);
      const [a,op,b]=q.text.split(' ');
      if(q.defense){
        assert.equal(op,'−');assert(+a>=10&&+b<10&&+a%10>=+b);
        assert.equal(q.answer,+a-+b);
      }
      if(op==='×'){
        assert(kind==='thief'?+a>=8:+a===6);
        assert(+b>=6&&+b<=9);product.push(+b);
      }
      assert.equal(answer(f,'bogus'),null);
      assert.equal(answer(f,q.answer),i===last?'won':q.hit?'hit':'safe');
    }
    assert.equal(new Set(product).size,kind==='king'?3:2);
    assert.equal(turn(f),null);
  }
});

test('retreat, defeat, retry, a silent boy, reflection, escort and one cottage reward',()=>{
  const t=trip(),{state,act,no,go,win,dive}=t;
  const prior=structuredClone(t.save);
  dive();
  assert(act('agree'));go('court');
  assert(act('challenge'));no('go',{to:'market'});no('challenge');
  assert(act('flee'));no('answer',{value:1});assert.equal(state().crown,'agreed');
  go('market');no('crown');go('court');
  function lose(){
    assert(act('challenge'));
    for(let i=0;i<3;i++){
      const prompt=turn(state().fight);
      assert.equal(act('answer',{value:prompt.options.find(o=>o!==prompt.answer)}),i===2?'lost':'miss');
    }
    assert.equal(state().fight.guard,0);no('answer',{value:1});
    assert.equal(t.save.hp,prior.hp);assert(act('retry'));assert.equal(state().fight.guard,3);
  }
  lose();win();no('challenge');no('crown');
  go('market');assert(act('crown'));no('crown');go('cut');
  no('go',{to:'well'});go('nest');act('find');no('escort');
  act('help');no('escort');go('cut');go('well');
  no('challenge');no('cup',{slot:2});assert(act('cup',{slot:drips[0]}));no('cup',{slot:drips[0]});
  no('challenge');go('cut');go('nest');no('escort');go('cut');go('well');
  assert(act('cup',{slot:drips[1]}));assert(still(state()));lose();win();
  assert.equal(state().boy,'thread');no('challenge');no('restore');no('escort');
  go('cut');go('nest');no('escort');
  assert(act('restore'));no('restore');assert(!lead(state()));
  assert(act('escort'));assert(lead(state()));go('cut');no('go',{to:'well'});
  go('market');go('ledge');assert(act('swimUp'));assert.equal(state().boy,'bank');
  no('dive');no('reply');no('knock');assert(act('arrive'));no('arrive');no('dive');assert(act('knock'));no('reply');assert(act('knock'));no('knock');
  const before=state().version;assert(act('reply'));no('reply',{},before);no('reply');
  assert.equal(state().boy,'home');
  const {riverBoy,...story}=t.save.story;
  assert.deepEqual({...t.save,story},{...prior,xp:29,silver:20});
  assert(act('dive'));go('market');no('decline');go('ledge');assert(act('swimUp'));
  no('reply');assert.equal(t.save.xp,29);
});

test('favors stay optional, give useful clues, and belong to a single save',()=>{
  const t=trip(),{state,act,no,go,dive}=t;
  const other=trip();dive();
  no('feed',{total:55});const v=state().version;
  assert(act('feed',{total:56}));no('feed',{total:56});no('agree',{},v);
  assert(act('agree'));go('court');assert(act('challenge'));assert.equal(state().fight.guard,4);
  assert(act('flee'));go('market');go('cut');
  assert.equal(act('call',{note:'High'}),'miss');assert.equal(state().notes,0);
  calls.forEach((note,i)=>assert.equal(act('call',{note}),i===3?'called':'note'));
  no('call',{note:'Low'});assert(!other.save.story.riverBoy);
  assert.equal(apply({testKit:true},0,{type:'accept'}),false);
  assert.equal(Object.keys(rooms).length,6);
  assert(!allowed(state(),'ledge'));
});

test('After any detour, following the visible objective still reaches the reunion without favors',t=>{
  // Ignore the version counter and where the hero entered. The route tests
  // independently walk each room from every door and around every footprint.
  const signature=q=>JSON.stringify([q.room,q.rescue,q.boy,q.crown,!!q.rope,q.knocks,q.cups,q.fight?.beat,q.fight?.guard]);
  const step=(q,event)=>{
    const s={story:{riverBoy:q}};
    return apply(s,q.version,event,defense,()=>.42)?journal(s):null;
  };
  function instruction(q){
    if(q.fight)return q.fight.guard?{type:'answer',value:turn(q.fight).answer}:{type:'retry'};
    if(q.room==='bank'){
      if(q.rescue)return {type:q.rescue==='rats'?'challenge':'accept'};
      if(q.boy==='bank')return {type:'arrive'};
      if(q.boy==='inside')return {type:q.knocks===2?'reply':'knock'};
      return {type:'dive',bed:true};
    }
    const [id,line]=goal(q);
    const site=points(q).find(p=>p.id===id);
    assert(site&&line,signature(q)+' has no visible target for '+id);
    if(site.gate)return id==='up'?{type:'swimUp'}:{type:'go',to:id};
    if(id==='rill')return {type:q.crown==='won'?'crown':'agree'};
    if(id==='king'||id==='thief')return {type:'challenge'};
    if(id==='pool')return {type:'cup',slot:drips.find(n=>!q.cups?.includes(n))};
    if(id==='ned')return {type:({lost:'find',waiting:'help',thread:'restore',awake:'escort'})[q.boy]};
    assert.fail('Unexpected mandatory stop at '+id);
  }
  const {state}=trip();
  const queue=[state()],seen=new Set();
  for(let i=0;i<queue.length;i++){
    const q=queue[i],id=signature(q);
    if(seen.has(id)||q.boy==='home')continue;
    seen.add(id);
    const branches=[instruction(q),{type:'swimUp'},{type:'flee'},{type:'decline'},
      ...Object.keys(rooms).map(to=>({type:'go',to})),...drips.map(slot=>({type:'cup',slot}))];
    if(q.fight?.guard){
      const prompt=turn(q.fight);
      branches.push({type:'answer',value:prompt.options.find(n=>n!==prompt.answer)});
    }
    for(const branch of branches){
      const next=step(q,branch);
      if(next&&!seen.has(signature(next)))queue.push(next);
    }
    const path=new Set();
    for(let next=q;next.boy!=='home';){
      const key=signature(next);
      assert(!path.has(key),'Loop in the suggested route at '+key);path.add(key);
      next=step(next,instruction(next));
      assert(next,'Suggested action is locked at '+key);
    }
  }
  t.diagnostic('Checked '+seen.size+' rescue states');
  assert(seen.size>100);
});
