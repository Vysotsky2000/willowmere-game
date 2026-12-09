import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {createHash} from 'node:crypto';
import {createCanvas,loadImage} from '@napi-rs/canvas';

const script=readFileSync('assets/outdoor-lamps.js','utf8');
const area=bank=>bank==='east'?'east-village':'village-2d';
function rows(bank){
  const context={window:{}};
  vm.runInNewContext(readFileSync(area(bank)+'/outdoor-lamps.js','utf8'),context);
  return context.window.WillowmereOutdoorLampRows;
}
for(const bank of ['east','west']){
  test(bank+' fixtures have individually registered glass and bounded receivers',async()=>{
    const list=rows(bank),svg=readFileSync(area(bank)+'/lamp-receivers.svg','utf8');
    assert.ok(Buffer.byteLength(svg)<400*1024);
    const atlas=await loadImage(Buffer.from(svg.match(/png;base64,([^"]+)/)[1],'base64'));
    const canvas=createCanvas(atlas.width,atlas.height),ctx=canvas.getContext('2d');
    ctx.drawImage(atlas,0,0);
    const digest=createHash('sha256').update(ctx.getImageData(0,0,atlas.width,atlas.height).data).digest('hex');
    assert.equal(digest,bank==='west'?'22b4757e502e268e23d03b6b18e7084c20066f05e45c99b353c820cbcd96cb96':
      'd8d3b570c15770903f34c1fb9d808b4410ed60d7eb19333efecac17cb7e688ff');
    assert.equal(new Set(list.map(l=>l[0])).size,bank==='west'?27:5);
    for(const [id,x,y,foot,left,top,w,h,u,v] of list){
      assert.ok(foot>y&&u+w<=atlas.width&&v+h<=atlas.height,id);
      const {data}=ctx.getImageData(u,v,w,h);
      const a=(dx,dy)=>data[((dy+y-top)*w+dx+x-left)*4+3];
      assert.ok(a(0,0)>32,id+' measured glass');
      assert.ok([0,w-1,(h-1)*w,w*h-1].every(i=>data[4*i+3]===0),id+' clear surrounding scene');
      let spill=0;
      for(let j=y-top+9;j<h;j++)for(let i=0;i<w;i++)if(data[(j*w+i)*4+3]>9)spill++;
      assert.ok(spill>0,id+' receiving surface below the pane');
    }
  });
}
function stage(initial={}){
  let resolveImage,stored={...initial},allowWrite=true,opaque=true;
  const frames=[],node={dataset:{}};
  class Image {
    set src(path){if(path.endsWith('lamp-receivers.svg'))this.onload?.();}
    decode(){return new Promise(r=>{resolveImage=()=>{this.naturalWidth=325;r();};});}
  }
  const g={clearRect(){},save(){},restore(){},setTransform(){},drawImage(){frames.push(1);},
    getImageData(){return {data:new Uint8ClampedArray(2000).fill(opaque?255:0)};}};
  const scope={window:{},Image,performance:{now:()=>0},document:{createElement:()=>({getContext:()=>g})}};
  vm.runInNewContext(script,scope);
  const list=[['a',100,80,115,70,65,60,72,0,0],['b',240,80,115,210,65,60,72,60,0]];
  const lamps=scope.window.WillowmereOutdoorLamps.create({bank:'west',node,rows:list,depth:{erase(){},overlap:()=>[]},
    read:()=>stored,write:(id,state)=>{if(!allowWrite)return false;stored={...stored,[id]:state};return true;}});
  const view={left:0,top:0,right:450,bottom:250};
  function run(x,n,visible=true,draw=true,allowShade=visible){
    for(let j=0;j<n;j++){
      const p=lamps.tick({x,y:118},2,.05,view,visible,allowShade);
      if(p&&draw)lamps.drawShade(g,p);
    }
  }
  return {lamps,node,run,state:()=>({...stored}),decode:async()=>{resolveImage();await Promise.resolve();await Promise.resolve();},
    setWriting:value=>{allowWrite=value;},setVisiblePixels:value=>{opaque=value;}};
}
test('only a composited, visible Shade can spend a wick; restore is local and persistent',async()=>{
  const s=stage();s.run(110,100);assert.deepEqual(s.state(),{});
  await s.decode();s.run(110,80,true,false);assert.deepEqual(s.state(),{});
  s.run(110,5,false);s.setVisiblePixels(false);s.run(110,60);assert.deepEqual(s.state(),{});
  s.setVisiblePixels(true);s.run(110,200);
  assert.deepEqual(s.state(),{'west-a':'out'});
  assert.equal(s.lamps.relight({x:400,y:118},{x:100,y:80}),false);
  s.setWriting(false);s.lamps.relight({x:110,y:118},{x:100,y:80});assert.equal(s.state()['west-a'],'out');
  s.setWriting(true);s.lamps.relight({x:110,y:118},{x:100,y:80});
  s.lamps.reload();s.run(110,210);s.run(248,210);
  assert.deepEqual(s.state(),{'west-a':'relit','west-b':'out'});
});

test('west pacing suppresses new passes while a saved wick remains within torch reach',async()=>{
  const page=readFileSync('village-2d/index.html','utf8');
  assert.match(page,/const witnessUnlocked=pacing\.witnessUnlocked\(livedState\)/);
  assert.match(page,/westLamps\.tick\(hero,moved,dt,visibleWorld,lampTravelClear,witnessUnlocked&&!horrorQuiet\)/);
  const stageWithDarkLamp=stage({'west-a':'out'});
  await stageWithDarkLamp.decode();
  stageWithDarkLamp.run(248,180,true,true,false);
  assert.deepEqual(stageWithDarkLamp.state(),{'west-a':'out'});
  stageWithDarkLamp.run(110,1,true,true,false);
  assert.equal(stageWithDarkLamp.lamps.relight({x:110,y:118}),true);
  assert.deepEqual(stageWithDarkLamp.state(),{'west-a':'relit'});
});
