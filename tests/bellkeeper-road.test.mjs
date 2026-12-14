import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {createCanvas} from '@napi-rs/canvas';
import forest from '../village-2d/forest-exploration.js';
import fishing from '../assets/river-fishing.js';

const read=file=>readFileSync(new URL('../village-2d/'+file,import.meta.url),'utf8');
const html=read('index.html');
function section(start,end){
  const a=html.indexOf(start),b=html.indexOf(end,a);
  assert.ok(a>=0&&b>a,start);
  return html.slice(a,b);
}
function graph(surveyed){
  const window={};
  if(surveyed)vm.runInNewContext(read('road-centerlines-v1.js'),{window});
  // Use the live collision mask, including trunks, garden fences and the river.
  const scope={forest,window,document:{createElement:()=>createCanvas(1,1)},
    performance:{now:()=>0},diagnostics:{},bootAt:0};
  return vm.runInNewContext(`
    const W=1536,H=1024,poly=(...p)=>p;
    ${section('const buildings=[','// Skill checks use')}
    ${section('const foundations=[','    function toast(')}
    ${section('const stableLane=','    function drawBridlePost(')}
    const [x,y]=buildings.find(b=>b.id==='forestCottage').entry;
    ({free,lineFree,exactRoadRoute,stableLane,door:{x,y},invalidRoadSegments});
  `,scope);
}
for(const surveyed of [true,false]){
  test('Bellkeeper’s lane joins West Stable and fishing in both directions · '+(surveyed?'survey':'fallback'),()=>{
    const {free,lineFree,exactRoadRoute,stableLane,door,invalidRoadSegments}=graph(surveyed);
    assert.equal(free(458,955),false,'the garden fence is still solid');
    assert.equal(free(397,917),false,'the cottage foundation is still solid');
    for(const to of [stableLane,fishing.spot,{x:787,y:544},{x:1215,y:354}]){
      for(const [a,b] of [[door,to],[to,door]]){
        const path=exactRoadRoute(a,b,true);
        assert.ok(path?.points.length,'no direct road graph connection: '+JSON.stringify([a,b]));
        let previous=a;
        for(const next of [...path.points,b]){
          assert.ok(lineFree(previous,next));
          const n=Math.max(1,Math.ceil(Math.hypot(next.x-previous.x,next.y-previous.y)*4));
          for(let i=0;i<=n;i++){
            const t=i/n;
            assert.ok(free(previous.x+(next.x-previous.x)*t,previous.y+(next.y-previous.y)*t),
              'feet must clear the whole segment at varied frame rates');
          }
          previous=next;
        }
      }
    }
    assert.equal(invalidRoadSegments.filter(s=>s.x1<500&&s.y1>920).length,0);
  });
}
