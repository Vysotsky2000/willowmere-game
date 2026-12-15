import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ways,lead} from '../village-2d/under-river/journal.js';
import {clear,distance,path,points,plan,spawn,walkable} from '../village-2d/under-river/paths.js';
import {walkers} from '../village-2d/under-river/walk.js';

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
