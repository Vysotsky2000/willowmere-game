import test from 'node:test';
import assert from 'node:assert/strict';
import effects from '../alchemist-workshop/chase-effects.js';
import movement from '../alchemist-workshop/movement.js';
import rooms from '../alchemist-workshop/search-room-layout.js';
import inventory from '../assets/willowmere-inventory.js';

test('three numbered dodge routes fit on connected painted floor in the narrow combat rooms',()=>{
  const foes={attic:{x:517,y:657},cellar:{x:478,y:502},refuge:{x:515,y:886}};
  for(const [id,foe] of Object.entries(foes)){
    const nav=movement.create(rooms[id].layout);
    for(const [dx,dy] of [[-100,10],[100,10],[-78,53],[78,53],[0,97]]){
      const feet={x:foe.x+dx,y:foe.y+dy};
      if(!nav.walkable(feet.x,feet.y))continue;
      for(const width of [320,393]){
        const zoom=width/440,lane=effects.floorLanes(nav,feet,foe,zoom);
        for(let i=0;i<3;i++){
          const dest=lane.points[i];assert(nav.walkable(dest.x,dest.y));
          if(i)assert((dest.x-lane.points[i-1].x)*zoom>=44);
          assert.deepEqual(lane.paths[i].at(-1),dest);
          lane.paths[i].slice(1).forEach((p,j)=>{
            const a=lane.paths[i][j];assert(nav.segmentOpen(a.x,a.y,p.x,p.y));
          });
        }
      }
    }
  }
});

test('the raised guard uses the equipped Pack item; an owned or stale shield cannot render',()=>{
  const priorImage=globalThis.Image;
  try{
    globalThis.Image=class {complete=true; naturalWidth=128;};
    const hero={x:435,y:670},foe={x:550,y:680};
    const save={shopOwned:{'wooden-shield':true}};
    const view={hero,face:'right',row:1,height:200,zoom:.8,camera:hero,w:393,h:852,save};
    const fx=effects.create(movement.create(rooms.attic.layout));
    const combat={beat:'catch1',step:0,pattern:'venom',phase:'blocked',elapsed:237,shield:true};
    const actor={position:foe,releaseHand:{x:520,y:560}};
    let image=null,top=Infinity;
    const g={save(){},restore(){},translate(x,y){top=y;},rotate(){},drawImage(img){image=img.src;}};
    fx.tick(combat,actor,view);fx.guard(g);assert.equal(image,null);
    assert(inventory.equip(save,'wooden-shield'));
    fx.tick(combat,actor,view);fx.guard(g);
    assert.equal(image,'/assets/wooden-shield-v1.svg');const raised=top;
    fx.tick({...combat,phase:'incoming'},actor,view);fx.guard(g);assert(top>raised+20);
    inventory.unequip(save,'shield');image=null;
    fx.tick(combat,actor,view);fx.guard(g);assert.equal(image,null);
  }finally{if(priorImage)globalThis.Image=priorImage;else delete globalThis.Image;}
});
