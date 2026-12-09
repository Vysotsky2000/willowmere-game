import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {createCanvas,loadImage,Path2D} from '@napi-rs/canvas';

const read=path=>readFileSync(new URL('../east-village/'+path,import.meta.url),'utf8');
const env={window:{},Path2D,document:{createElement:()=>createCanvas(1,1)}};
vm.runInNewContext(read('oren-door.js'),env);
const {opening,create}=env.window.WillowmereOrenDoor;
test('the first cottage return opens once, while returning saves and reduced motion are settled',()=>{
  const saved=opening(Infinity,false);
  assert.equal(opening(0,false),0);
  assert.ok(opening(600,false)>0 && opening(1250,false)>saved);
  assert.equal(opening(4000,false),saved);
  for(const age of [0,300,1300,2800,8000])assert.equal(opening(age,true),saved);
});
test('painted-map changes stay on the cottage leaf, sill and first stone',async()=>{
  const original=await loadImage(Buffer.from(read('art/blackwater-row.svg').match(/base64,([^"]+)/)[1],'base64'));
  const renderer=create(original);
  function render(gap){
    const g=createCanvas(1536,1024).getContext('2d');
    g.drawImage(original,0,0);renderer.draw(g,1,gap);
    return g.getImageData(0,0,1536,1024).data;
  }
  const off=render(0),settled=render(opening(Infinity,false)),peak=render(opening(1300,false));
  let wood=0,stone=0,extra=0;
  for(let i=0;i<off.length;i+=4){
    const x=i/4%1536,y=Math.floor(i/4/1536);
    if(settled[i]===off[i]&&settled[i+1]===off[i+1]&&settled[i+2]===off[i+2]&&
       peak[i]===off[i]&&peak[i+1]===off[i+1]&&peak[i+2]===off[i+2])continue;
    assert.ok((x>=1076&&x<=1102&&y>=441&&y<=487)||(x>=1087&&x<=1102&&y>=487&&y<=496),[x,y]);
    if(settled[i]-off[i]>16){if(y<487)wood++;else stone++;}
    if(peak[i]>settled[i]+18)extra++;
  }
  assert.ok(wood>30 && stone>5 && extra>10,[wood,stone,extra]);
});
