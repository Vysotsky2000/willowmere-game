import assert from 'node:assert/strict';
import test from 'node:test';
import torch from '../alchemist-workshop/torchlight.js';

test('torch follows the painted hand and mirrors with the hero',()=>{
 const hero={x:500,y:700};
 const right=torch.anchor(hero,290,1,1,'right'),left=torch.anchor(hero,290,1,1,'left');
 assert(right.x>550&&left.x<450);
 assert.equal(right.x+left.x,1000);
 assert.equal(left.y,right.y);
 assert(right.y<hero.y-230);
 const next=torch.anchor({x:580,y:723},290,1,1,'right');
 assert.equal(next.x-right.x,80);assert.equal(next.y-right.y,23);
});
test('mask stays on the canvas with a dark periphery and a separate low flame halo',()=>{
 const ops=[],night=[],glow=[];
 const g={save(){},restore(){},createRadialGradient(...args){
   ops.push(args);const out=ops.length===1?night:glow;return {addColorStop:(...stop)=>out.push(stop)};
 },fillRect(){}};
 torch.draw(g,{x:500,y:700},{width:1024,roomHeight:1536,height:290,row:1,frame:1,face:'left',now:0});
 assert.deepEqual(night.at(-1),[1,'rgba(5,8,15,.83)']);
 assert.equal(g.globalCompositeOperation,'screen');
 assert(ops[0][5]>3*ops[1][5]);
 assert(ops[0][1]>ops[1][1]);
});
