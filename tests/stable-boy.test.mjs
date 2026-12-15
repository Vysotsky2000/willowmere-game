import test from 'node:test';
import assert from 'node:assert/strict';
import {rowanStage,advanceRowan,horseLead,rowanXP} from '../west-forest/stable-boy.mjs';
import {guardRounds,HayGuard,staging,incoming,stand} from '../west-forest/rowan-flight.mjs';
import {progress} from '../west-forest/herd.mjs';

test('Search is still required, trust is atomic and no repeat pays',()=>{
  const s={xp:7,gold:14,hp:3,story:{westHerd:{home:['bracken']}}};
  assert.equal(rowanStage(s),'hidden');
  assert.equal(advanceRowan(s,'hidden','trusted'),false);
  assert.equal(advanceRowan(s,'hidden','found'),true);
  assert.equal(rowanStage(s),'found');
  assert.equal(s.xp,7);
  assert.equal(advanceRowan(s,'found','trusted'),true);
  assert.equal(advanceRowan(s,'found','trusted'),false);
  assert.equal(advanceRowan(s,'trusted','hidden'),false);
  assert.deepEqual(s,{xp:7+rowanXP,gold:14,hp:3,story:{westHerd:{home:['bracken']},
    stableBoy:'trusted',stableRaftersV1:true}});
});
test('Old victories replay the loft once without undoing legacy trust or paying again',()=>{
  const s={xp:55,gold:21,hp:6,shopOwned:{buckler:true},equipment:{shield:'buckler'},
    inventory:{millRootToken:true},story:{stableBoy:'trusted',westRideDelivery:'packed',
      westHerd:{started:true,home:['bracken','ripple','ember'],following:[],trained:true}}};
  const old=structuredClone(s);
  assert.equal(rowanStage(s),'found');
  assert.equal(advanceRowan(s,'hidden','found'),false);
  assert.deepEqual(s,old);
  assert.equal(advanceRowan(s,'found','trusted'),true);
  assert.deepEqual(s,{...old,story:{...old.story,stableRaftersV1:true}});
  const reloaded=JSON.parse(JSON.stringify(s));
  assert.equal(rowanStage(reloaded),'trusted');
  assert.equal(advanceRowan(reloaded,'found','trusted'),false);
  assert.deepEqual(reloaded,s);
});
test('Each set makes three different two-digit plus one-digit sums and one surprise',()=>{
  let seed=311;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
  const positions=new Set();
  for(let i=0;i<5000;i++) {
    const rounds=guardRounds(i===0?()=>0:i===1?()=>.999999:random);
    assert.equal(rounds.length,3);
    assert.equal(new Set(rounds.map(q=>q.a)).size,3);
    assert.equal(rounds.filter(q=>q.kind==='dung').length,1);
    assert.equal(rounds[0].kind,'hay');
    assert.ok(rounds[0].a<30&&rounds[0].a%10+rounds[0].b<10);
    assert.ok(rounds[2].a%10+rounds[2].b>=10);
    for(const {a,b,options,sum,seconds} of rounds) {
      assert.ok(Number.isInteger(a)&&a>=10&&a<=99);
      assert.ok(Number.isInteger(b)&&b>=1&&b<=9);
      assert.equal(sum,a+b);
      assert.equal(options.length,3);
      assert.equal(new Set(options).size,3);
      assert.equal(options.filter(n=>n===sum).length,1);
      assert.ok(seconds>=10);
      positions.add(options.indexOf(sum));
    }
  }
  assert.equal(positions.size,3);
});
function until(game,condition,max=16) {
  let ticks=0;
  while(!condition() && ticks<max*60){game.tick(1/60);ticks++;}
  assert.ok(condition(),game.phase+' after '+ticks+' frames');
  return ticks/60;
}
test('A quick answer preserves the toss, shield BEFORE contact and return on foot',()=>{
  const cues=[],phases=[];
  const game=new HayGuard({cue:c=>cues.push(c),change:p=>phases.push(p)});
  game.start();
  const origin={x:617,y:255};
  let minX=Infinity,minY=Infinity,previous=staging(game,origin,false).boy;
  const frames=new Set();
  while(game.phase!=='aim'){
    game.tick(1/60);
    const {boy}=staging(game,origin,false);
    assert.ok(Math.hypot(boy.x-previous.x,boy.y-previous.y)<5);
    frames.add(boy.frame);previous=boy;minX=Math.min(minX,boy.x);minY=Math.min(minY,boy.y);
  }
  assert.equal(minX,523);
  assert.equal(minY,111);
  assert.ok([0,1,2,3,4,5,6,7].every(n=>frames.has(n)));
  for(let i=0;i<3;i++) {
    const round=game.round;
    game.answer(-1);
    assert.equal(game.guard,0);
    game.answer(round.options.find(n=>n!==round.sum));
    assert.equal(game.wrong.size,1);
    assert.equal(game.round,round);
    game.answer(round.sum);
    game.answer(round.sum);
    assert.equal(game.canAnswer,false);
    until(game,()=>game.phase==='fall');
    const duration=until(game,()=>game.phase==='bounce');
    assert.ok(duration>=1.5);
    assert.equal(game.guard,1);
    until(game,()=>game.phase==='aim'||game.phase==='done');
  }
  assert.equal(game.phase,'done');
  assert.equal(staging(game,origin,false).boy.x,658);
  assert.equal(cues.filter(c=>c==='dung').length,1);
  for(const beat of ['raise','block']) assert.equal(cues.filter(c=>c===beat).length,3);
  assert.ok(phases.includes('descend')&&phases.includes('home'));
});
test('Late taps still raise in time, timeout keeps progress and the same problem',()=>{
  const game=new HayGuard({random:()=>.1});
  game.start();
  until(game,()=>game.phase==='fall'&&game.time>11.95);
  game.answer(game.round.sum);
  until(game,()=>game.guard===1);
  assert.ok(game.phase==='fall'&&game.progress<1);
  until(game,()=>game.index===1&&game.phase==='aim');
  const problem=game.round;
  assert.equal(game.kind,'dung');
  until(game,()=>game.phase==='retry');
  game.answer(problem.sum);
  assert.equal(game.index,1);
  assert.equal(game.phase,'retry');
  game.retry();
  assert.equal(game.kind,'hay');
  assert.equal(game.round,problem);
  for(let i=0;i<1800;i++)game.tick(1/60);
  assert.equal(game.phase,'fall');
  assert.ok(game.canAnswer&&game.progress>.5);
  game.untimed=false;
  assert.equal(game.round,problem);
  game.answer(problem.sum);
  until(game,()=>game.index===2);
});
test('Motion preferences share impact, flight time and a visible approach',()=>{
  const game=new HayGuard();
  game.start();
  until(game,()=>game.phase==='fall');
  for (const reduced of [false,true]) {
    const path=[0,.35,.55,.7,.9,1].map(p=>incoming(p,reduced));
    assert.ok(path.every(pt=>pt.size>=20 && pt.y>30 && pt.x>550 && pt.x<680));
    assert.ok(path[2].y<path[3].y&&path[3].y<path[4].y);
    assert.equal(path.at(-1).y,stand.y-62);
    if(reduced)assert.equal(new Set(path.map(p=>p.angle)).size,1);
  }
  until(game,()=>game.time >= 3);
  for (const reduced of [false,true]) {
    const early=incoming(game.progress,reduced);
    assert.ok(early.y>120&&early.y<stand.y-115);
  }
  const half=until(game,()=>game.time>=8);
  assert.ok(half>4.9);
  assert.ok(incoming(game.progress).y>150);
  assert.ok(until(game,()=>game.phase==='land')>4);
});
test('Rowan routes to existing horse actions without changing the herd',()=>{
  const lead=(herd,lesson=false,delivery='locked')=>horseLead(progress({story:{westHerd:herd}}),lesson,delivery);
  assert.equal(lead().target,'innerStalls');
  assert.match(lead({started:true}).clue,/split oak/);
  assert.match(lead({started:true,home:['bracken']}).clue,/slate pool/);
  assert.match(lead({started:true,home:['bracken','ripple']}).clue,/glade/);
  assert.equal(lead({started:true,following:['bracken']}).target,'innerStalls');
  const all={started:true,home:['bracken','ripple','ember']};
  assert.match(lead(all).clue,/lesson/);
  assert.match(lead(all,true).clue,/practice/);
  assert.match(lead({...all,trained:true},false,'ready').clue,/feed/);
  assert.equal(lead({...all,trained:true},false,'packed').target,'roomExit');
});
