import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {createCanvas} from '@napi-rs/canvas';

const html=readFileSync(new URL('../tavern/index.html',import.meta.url),'utf8');
const sandbox={};
vm.runInNewContext(html.slice(html.indexOf('function paintTorchBounce('),html.indexOf('function toast(')),sandbox);
function cast(face,now=0,calm=true){
 const g=createCanvas(540,480).getContext('2d');
 g.fillStyle='#0a1016';g.fillRect(0,0,540,480);
 sandbox.paintTorchBounce(g,{x:270,y:370,face},now,calm);
 assert.equal(g.globalCompositeOperation,'source-over');
 return (x,y)=>Array.from(g.getImageData(x,y,1,1).data);
}

test('Lantern Tavern: warm at the carried flame and boards, dark beyond them in all four poses',()=>{
 for(const [face,dx,dy] of [['up',53,252],['down',-41,246],['left',-57,240],['right',57,240]]){
  const pixel=cast(face),[r,g,b]=pixel(270+dx,370-dy);
  assert(r>g&&g>b&&r>130,face);
  assert(pixel(270-dx,370-dy)[0]<r/3,face+' leaves no second flame');
  assert(pixel(270+dx,339)[0]>25,face+' lights the floor');
  assert.deepEqual(pixel(15,295),[10,16,22,255]);
  assert.deepEqual(pixel(525,295),[10,16,22,255]);
 }
});

test('Lantern Tavern: no phantom light or extra flicker; the tables and last candle still composite above the torch',()=>{
 assert.deepEqual(cast('up',0)(323,118),cast('up',192)(323,118));
 assert.notDeepEqual(cast('up',0,false)(323,118),cast('up',192,false)(323,118));
 assert.match(html,/const carried=window\.WillowmereAppearance\.draw\([^{]*\{[^;]*\);\s*if\(carried\)paintTorchBounce\(g,hero,now,calmTorch\.matches\)/);
 const render=html.slice(html.indexOf('function render(now)'));
 assert.match(render,/paintTorchBounce\([\s\S]*foregroundEngine\.draw\([\s\S]*safeCandle[\s\S]*atmosphere\(g,now\)/);
});
