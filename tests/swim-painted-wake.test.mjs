import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {createCanvas} from '@napi-rs/canvas';

test('the wake is transparent dry-brush strokes, only during the water portion',()=>{
  const scope={window:{}};
  vm.runInNewContext(readFileSync(new URL('../village-2d/river-swim.js',import.meta.url),'utf8'),scope);
  const hero={x:1111,y:741,face:'right'};
  let landed=0;
  const swim=scope.window.WillowmereRiverSwim.create({hero,free:()=>true,onLand:()=>landed++});
  const canvas=createCanvas(130,130),ctx=canvas.getContext('2d');
  const render=now=>{
    ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,130,130);
    ctx.translate(65-hero.x,65-hero.y);swim.draw(ctx,now);
    return ctx.getImageData(0,0,130,130).data.filter((_,i)=>i%4===3);
  };
  assert.equal(swim.begin(3),true);
  assert.equal(render(500).some(Boolean),false,'no wake while on the starting bank');
  for(let n=0;n<16;n++)swim.tick(.08);
  assert.ok(swim.isActive());
  const first=render(500),second=render(850);
  assert.notDeepEqual(first,second,'ripples travel instead of sitting under the hero');
  for(const pixels of [first,second]){
    const drawn=pixels.filter(Boolean);
    assert.ok(drawn.length>35&&drawn.length<650,'a readable sparse wake, not a filled shape');
    assert.ok(Math.max(...drawn)<220,'never paints opaque water');
    assert.equal(pixels[56*130+65],0,'painted river texture shows through the center');
  }
  for(let n=0;n<300&&swim.isActive();n++)swim.tick(.08);
  assert.equal(landed,1);
  assert.deepEqual([hero.x,hero.y],[1030,812]);
  assert.equal(render(1500).some(Boolean),false,'no wake on dry land');
});
