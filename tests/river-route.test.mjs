import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ways,lead} from '../village-2d/under-river/journal.js';
import {clear,distance,inCottage,path,points,plan,spawn,walkable} from '../village-2d/under-river/paths.js';
import {walkers} from '../village-2d/under-river/walk.js';
import {lane,laneWalk,followNed} from '../village-2d/under-river/shore.js';

function locations(q){
  return points(q).map(p=>({x:p.tx,y:p.ty,name:p.id}));
}

test('Every cave has a reverse door and a clear continuous route between its interactions',()=>{
  for(const [room,neighbors] of Object.entries(ways)){
    const q={room,boy:'lost',crown:'agreed'};
    const doors=Object.keys(plan[room].exits);
    assert.deepEqual(doors.filter(d=>d!=='up').sort(),neighbors.slice().sort());
    for(const next of neighbors)assert(Object.hasOwn(plan[next].exits,room));
    for(const from of doors){
      const here=spawn({...q,from});
      assert(walkable(q,here.x,here.y),room+' from '+from);
    }
    for(const a of locations(q))for(const b of locations(q)){
      const route=path(q,a,b),label=room+' / '+a.name+' → '+b.name;
      assert(route.length>0,label);assert.equal(distance(route.at(-1),b),0);
      route.forEach((p,i)=>assert(clear(q,i?route[i-1]:a,p),label));
    }
    for(const [x,y,w,h] of plan[room].bases||[]){
      for(const [dx,dy] of [[0,0],[.91,0],[-.91,0],[0,.91],[0,-.91]])
        assert(!walkable(q,x+dx*w,y+dy*h),room+' inside actor footprint');
      for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
        const start={x:x+dx*(w+6),y:y+dy*(h+6)};
        if(!walkable(q,start.x,start.y))continue;
        const actor=walkers(q);Object.assign(actor.hero,start);
        actor.tick(.064,-dx,-dy);
        assert(walkable(q,actor.hero.x,actor.hero.y),room+' step crossed a base');
        assert.equal(distance(start,actor.hero),0);
      }
    }
  }
});

test('Ned follows actual footsteps around Salt Cut and the market, even on a slow frame',()=>{
  for(const [room,from,exit] of [['nest','cut','cut'],['cut','nest','market'],['market','cut','ledge'],['ledge','market','up']]){
    const q={room,from,boy:'walking',crown:'told'};
    const actors=walkers(q),destination=locations(q).find(p=>p.name===exit);
    if(room==='nest'){
      Object.assign(actors.hero,{x:461,y:789});actors.follow({x:690,y:698});
    }
    assert(lead(q));
    let reached=0;
    assert(actors.walk(destination,()=>reached++));
    for(let i=0;i<115;i++){
      for(const actor of [actors.hero,actors.child])assert(walkable(q,actor.x,actor.y),room+' on the floor');
      const previous={...actors.child};
      actors.tick(i%11===0 ? .07 : 1/30,0,0);
      assert(distance(actors.child,previous)<44,room+' no follower teleport');
      assert(clear(q,previous,actors.child),room+' no cut across water');
    }
    assert.equal(reached,1);assert(distance(actors.hero,destination)<.1);
    assert(distance(actors.hero,actors.child)>90);assert(distance(actors.hero,actors.child)<170);
  }
});

test('Manual movement stops a pending interaction before contact',()=>{
  const q={room:'market',from:'ledge',boy:'lost',crown:'none'},pair=walkers(q);
  let visits=0;
  pair.walk(locations(q).find(p=>p.name==='rill'),()=>visits++);
  pair.tick(.04,0,0);pair.tick(.06,-1,0);
  for(let i=0;i<80;i++)pair.tick(.04,0,0);
  assert.equal(visits,0);assert(!pair.hero.moving);
});

test('Toma’s lane rejoins after a paused walk in either direction and Ned follows each bend',()=>{
  for(const [start,goal,end] of [[0,'Garden Cottage',lane.length-1],[lane.length-1,'the red float',0],[5,'Toma',1]]){
    const hero={...lane[start]},free=()=>true,follow=followNed(hero,free);
    const route=laneWalk(hero,goal,free);
    assert.deepEqual(route.at(-1),lane[end]);
    let previous={...follow()};
    for(const point of route){
      const from={...hero},steps=Math.ceil(distance(from,point)/4);
      for(let i=1;i<=steps;i++){
        hero.x=from.x+(point.x-from.x)*i/steps;
        hero.y=from.y+(point.y-from.y)*i/steps;
        const resumed=laneWalk({x:Math.round(hero.x),y:Math.round(hero.y)},goal,free);
        assert.deepEqual(resumed.at(-1),lane[end]);
        const child=follow();
        assert(distance(child,previous)<=4.01);
        assert(distance(child,hero)<=22.01);
        previous={...child};
      }
    }
    assert(!follow().moving);
  }
  assert.equal(laneWalk(lane[3],'Garden Cottage',()=>false),null);
  assert.equal(laneWalk({x:400,y:853},'the red float',()=>true),null);
});

test('The cottage floor admits both walkers and keeps unfinished cave visits separate',()=>{
  for(const boy of ['lost','walking','bank','inside','home']){
    const saved=Object.freeze({room:boy==='lost'?'court':boy==='walking'?'cut':'bank',boy,
      ...(boy==='lost'?{fight:{kind:'king',beat:1}}:{})});
    const q=inCottage(saved),pair=walkers(q),stops=locations(q);
    assert.equal(!!pair.child,boy==='bank');
    assert.deepEqual(stops.map(p=>p.name),['outside','toma']);
    assert(!walkable(q,307,914));
    for(const stop of stops.slice().reverse()){
      let visits=0;assert(pair.walk(stop,()=>visits++));
      for(let i=0;i<56;i++){
        pair.tick(.05,0,0);
        for(const actor of [pair.hero,pair.child].filter(Boolean))assert(walkable(q,actor.x,actor.y));
      }
      assert.equal(visits,1);assert(distance(pair.hero,stop)<.1);
    }
  }
});
