import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {createCanvas,loadImage,Path2D} from '@napi-rs/canvas';

const read=name=>readFileSync(new URL('../east-village/'+name,import.meta.url),'utf8');
const street={};
const env={window:{WillowmereEastLayout:{rooms:{street}}},Path2D,document:{createElement:()=>createCanvas(1,1)}};
vm.runInNewContext(read('blackwater-layout.js'),env);
vm.runInNewContext(read('bakery-door.js'),env);
const {stages,create}=env.window.WillowmereBakeryDoor;
test('only a rescued bakery has light, and only the first street return opens the door',()=>{
  for(const quiet of [true,false]){
    for(const at of [0,630,1550,2900,7800,Infinity]){
      assert.deepEqual({...stages(false,at,quiet)},{lower:0,upper:0,door:0});
    }
    assert.deepEqual({...stages(true,Infinity,quiet)},{lower:1,upper:1,door:0});
    assert.deepEqual({...stages(true,7800,quiet)},{lower:1,upper:1,door:0});
  }
  assert.deepEqual({...stages(true,630,false)},{lower:1,upper:0,door:0});
  assert.deepEqual({...stages(true,1550,false)},{lower:1,upper:1,door:0});
  assert.deepEqual({...stages(true,2900,false)},{lower:1,upper:1,door:1});
  for(let t=0;t<10000;t+=41){
    const state=stages(true,t,true);
    assert.equal(state.lower*state.upper,1);
    assert.ok(state.door===0||state.door===1);
  }
});
async function art(name){
  const data=read('art/'+name+'.svg').match(/base64,([^"]+)/)[1];
  const img=await loadImage(Buffer.from(data,'base64'));
  return img;
}
test('the real art keeps its pixels outside the bakery and resolves to the identical settled paint',async()=>{
  const [streetArt,interior,brina]=await Promise.all(['blackwater-row','bakery','brina-standing'].map(art));
  const house=create(streetArt,street.receiverLights.bakery);
  function render(state){
    const g=createCanvas(1536,1024).getContext('2d');
    g.drawImage(streetArt,0,0);house.draw(g,1,state,interior,brina);
    return g.getImageData(0,0,1536,1024).data;
  }
  const dark=render(stages(false,Infinity,false)),settled=render(stages(true,Infinity,false));
  assert.deepEqual(render(stages(true,7800,false)),settled);
  const door=render(stages(true,2900,false));
  let changed=0,figure=0,water=0;
  for(let i=0;i<dark.length;i+=4){
    const x=i/4%1536,y=Math.floor(i/4/1536);
    const differs=(a,b)=>a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2];
    if(differs(dark,settled)){
      assert.ok(x>=447&&x<=601&&y>=478&&y<=635);
      changed++;
    }
    if(differs(door,settled)){
      assert.ok(x>=548&&x<=597&&y>=511&&y<=613);
      if(y<560)figure++;
      if(y>=595)water++;
    }
  }
  assert.ok(changed>1700&&figure>400&&water>14,[changed,figure,water]);
});
