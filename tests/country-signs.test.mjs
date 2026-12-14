import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {gates,nearestRoad} from '../country/terrain.js';
const source=readFileSync(new URL('../country/walk.js',import.meta.url),'utf8');
const read=(start,end)=>source.slice(source.indexOf(start),source.indexOf(end,source.indexOf(start)));
const sandbox={gates,storageKey:'one',sessionStorage:{getItem:key=>key==='one-origin'?sandbox.from:null}};
vm.runInNewContext(read('function gateDestination(','enter.onclick=')+read('const roadSigns=','function frame('),sandbox);
function badge(position,from){
 sandbox.from=from;
 const result={};
 const ctx={save(){},restore(){},beginPath(){},fill(){},stroke(){},roundRect(x,y,w,h){result.rect={x,y,w,h};},fillText(name){result.name=name;}};
 sandbox.drawGateSigns(ctx,position,position.x-62.5,position.y-126,125,252);
 return result;
}

test('Each country sign agrees with its return button for all three origins',()=>{
 assert.equal(badge(gates.east,'east').name,'East Village');
 assert.equal(badge(gates.west,'forest').name,'West Forest');
 for(const gate of Object.values(gates))assert.equal(badge(gate,null).name,'Willowmere');
});

test('Country signs stay clear of a full hero frame across each legal gate approach',()=>{
 for(const g of Object.values(gates)){
  let sampled=0;
  for(let dx=-40;dx<=40;dx++)for(let dy=-40;dy<=40;dy++){
   const p={x:g.x+dx,y:g.y+dy};
   if(nearestRoad(p).distance>9)continue;
   sampled++;
   const {x,y,w,h}=badge(p,null).rect;
   assert(x>=p.x-62.5&&x+w<=p.x+62.5);
   assert(x>p.x+6.2||x+w<p.x-6.2||y>p.y+1||y+h<p.y-12.4,JSON.stringify(p));
  }
  assert(sampled>1000);
 }
});
