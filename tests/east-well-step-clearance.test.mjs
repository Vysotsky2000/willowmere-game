import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import geometry from '../indoor-geometry.js';

const read=file=>readFileSync(new URL('../east-village/'+file,import.meta.url),'utf8');
const env={window:{}};
runInNewContext(read('layout.js'),env);
const room='depth',layout=env.window.WillowmereEastLayout.rooms[room];
const [,w,h]=read('art/'+layout.art+'.svg').match(/width="(\d+)" height="(\d+)"/);
const width=layout.worldWidth||1000,height=width*h/w;
const point=([x,y])=>({x:x*width/100,y:y*height/100});
const floor=layout.floor.map(p=>[point(p).x,point(p).y]);
const hero={},dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const source=read('world.js');
const {walkable,pathTo,clear}=runInNewContext(source.slice(source.indexOf('  function onActorFeet('),source.indexOf('  function label('))+
  '({walkable,pathTo,clear})',{room,layout,hero,dist,width,height,floor,laneFloor:[],streetBounds:null,actor:null,inside:geometry.inside,story:{}});

test('First Sounding: steps to the far side of the notch and back stay on painted floor',()=>{
  const entry=point(layout.spawn),otherSide={x:295,y:375};
  assert.ok(walkable(entry.x,entry.y)&&walkable(otherSide.x,otherSide.y));
  // The straight shortcut clipped a two-pixel tip. It passed the long
  // segment test but a 60Hz walk stopped near (195,403).
  assert.equal(walkable(197,403),false);
  for(const [a,b] of [[entry,otherSide],[otherSide,entry]]){
    assert.equal(clear(a,b),false);
    Object.assign(hero,a);
    const route=pathTo(b);
    assert.ok(route.length>1);
    let from=a;
    for(const to of route){
      const samples=Math.ceil(dist(from,to)*8);
      for(let i=1;i<=samples;i++){
        assert.ok(walkable(from.x+(to.x-from.x)*i/samples,from.y+(to.y-from.y)*i/samples));
      }
      from=to;
    }
    assert.equal(dist(from,b),0);
  }
});
