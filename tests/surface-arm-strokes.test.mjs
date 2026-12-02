import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createCanvas,loadImage} from '@napi-rs/canvas';
import vm from 'node:vm';
const source=name=>readFileSync(new URL('../village-2d/'+name,import.meta.url),'utf8');

test('each painted sleeve moves independently while the hood and reduced-motion silhouette stay put',async()=>{
  const svg=source('surface-swimmer-v1.svg');
  const img=await loadImage(Buffer.from(svg.match(/base64,([^"]+)/)[1],'base64'));
  const window={},document={createElement:()=>createCanvas(1,1)};
  function Image(){
    Object.defineProperty(img,'src',{set(){img.onload();}});
    return img;
  }
  vm.runInNewContext(source('surface-strokes.js'),{window,document,Image});
  const g=createCanvas(740,420).getContext('2d');
  const pose=(t,still=false)=>{
    g.clearRect(0,0,740,420);
    assert.equal(window.WillowmereSurfaceStrokes.draw(g,60,55,620,t,{still}),true);
    return [[65,165,155,232],[270,95,160,103],[520,134,155,248]].map(rect=>Buffer.from(g.getImageData(...rect).data));
  };
  const raised=pose(365),pulled=pose(1085);
  assert.notDeepEqual(raised[0],pulled[0],'left sleeve changes pixels');
  assert.notDeepEqual(raised[2],pulled[2],'right sleeve changes pixels');
  assert.deepEqual(raised[1],pulled[1],'the hood is not rotated with the sleeves');
  assert.deepEqual(pose(100,true),pose(850,true),'reduced motion is the actual static art');
  vm.runInNewContext(source('river-swim.js'),{window});
  const hero={x:1111,y:741},river=window.WillowmereRiverSwim.create({hero,free:()=>true});
  assert.equal(river.begin(3),true);
  assert.equal(river.drawSwimmer(g,500),false,'not yet in the water');
  for(let n=0;n<16;n++)river.tick(.08);
  assert.equal(river.drawSwimmer(g,500),true,'shared painted arms used in the water');
  while(river.isActive()) river.tick(.08);
  assert.equal(river.drawSwimmer(g,500),false,'the original walking sprite returns on land');
});
