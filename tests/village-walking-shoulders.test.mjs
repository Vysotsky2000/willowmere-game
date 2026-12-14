import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {createCanvas} from '@napi-rs/canvas';

// Use the live world's raster and thumbstick substep, not the archived dist page.
const html=readFileSync(new URL('../village-2d/index.html',import.meta.url),'utf8');
function section(start,end) {
  const a=html.indexOf(start),b=html.indexOf(end,a);
  assert.ok(a>=0&&b>a,start);
  return html.slice(a,b);
}
const world={window:{},document:{createElement:()=>createCanvas(1,1)}};
vm.runInNewContext(`
  const W=1536,H=1024,poly=(...points)=>points,hero={};
  ${section('const buildings=[','// Skill checks use')}
  ${section('const foundations=[','    const dist=')}
  ${section('function contactEdges(','    let lastRendered=')}
  Object.assign(globalThis,{hero,free,move,lineFree});
`,world);

function walk(start,dx,dy,step,distance) {
  const {hero,move,free}=world;
  [hero.x,hero.y]=start;
  assert.ok(free(hero.x,hero.y),'standing save starts on dry, open ground');
  for(let traveled=0;traveled<distance;traveled+=step){
    const {x,y}=hero;
    move(dx*step,dy*step);
    assert.ok(free(hero.x,hero.y),'foot probe remained outside every solid');
    assert.ok(Math.hypot(hero.x-x,hero.y-y)<=step+1e-7,'movement stayed within stick speed');
  }
  return [hero.x,hero.y];
}
test('seven painted contact edges can be followed at small and full stick deflection',()=>{
  const passes=[
    [[1248,653],1,0,([x])=>x>1370], [[1202,652],-1,0,([x])=>x<1120],
    [[1160,681],1,0,([x])=>x>1325], [[1310,685],-1,0,([x])=>x<1160],
    [[201,483],0,1,([x,y])=>x<198&&y>566], [[355,477],0,1,([x,y])=>x>=355&&y>566],
    [[489,543],-1,0,([x,y])=>x<407&&y>543]
  ];
  for(const step of [.18,.6,1,3,6,9])for(const [start,dx,dy,cleared] of passes){
    const finish=walk(start,dx,dy,step,210);
    assert.ok(cleared(finish),`stick ${step}, from ${start}, stopped at ${finish}`);
  }
});
test('head-on stone, rail and foundation contact stays put until the stick turns away',()=>{
  const stops=[
    [[1238,664],0,-1],[[1238,664],0,1],[[254,583],0,-1],
    [[437,559],0,-1],[[174,520],1,0],[[374,520],-1,0],[[680,460],0,1]
  ];
  for(const [start,dx,dy] of stops){
    const end=walk(start,dx,dy,3,140);
    assert.ok(Math.hypot(end[0]-start[0],end[1]-start[1])<28);
    assert.deepEqual(walk(end,dx,dy,3,100),end,'pressing into the base cannot walk through it');
    const retreat=walk(end,-dx,-dy,3,12);
    assert.ok(Math.hypot(retreat[0]-end[0],retreat[1]-end[1])>=11.9);
  }
});

test('Mosswood to Alchemist cannot choose the direct shortcut through the tavern lamp',()=>{
  const {free,lineFree}=world,west={x:156,y:453},workshop={x:1215,y:354};
  const at=t=>({x:west.x+(workshop.x-west.x)*t,y:west.y+(workshop.y-west.y)*t});
  const edge=at((525-west.x)/(workshop.x-west.x));
  assert.equal(free(edge.x,edge.y),false,'the original five-point foot probe catches the lamp');
  for(const [a,b] of [[west,workshop],[workshop,west]]){
    assert.equal(lineFree(a,b),false,'frame timing must not decide whether the route crosses a solid');
  }
  assert.ok(lineFree(at(.28),at(.34)),'clear paving before the post stays open');
  assert.ok(lineFree(at(.36),at(.42)),'clear paving after the post stays open');
  assert.ok(lineFree(west,west),'standing still on the road is valid');
  assert.equal(lineFree(west,{x:NaN,y:453}),false,'invalid targets do not produce a route');
});
