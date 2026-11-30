import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const source=read('assets/hero-appearance-v2.js');
test('interior footsteps use real travel and settle instantly at rest',()=>{
 class Sprite{constructor(){this.complete=true;this.naturalWidth=1448;this.naturalHeight=1086;}}
 const scope={window:{},Image:Sprite,performance:{now:()=>0},localStorage:{getItem:()=>null}};
 vm.runInNewContext(source,scope);
 const A=scope.window.WillowmereAppearance, p={x:10,y:15};
 assert.equal(A.walkFrame(p,290),1);
 assert.equal(A.walkFrame(p,290),1);
 p.x+=41;assert.equal(A.walkFrame(p,290),0);
 assert.equal(A.walkFrame(p,290),1);
 p.x+=41;assert.equal(A.walkFrame(p,290),1);
 p.x+=41;assert.equal(A.walkFrame(p,290),2);
 p.x+=500;assert.equal(A.walkFrame(p,290),1);
});
test('every shared cottage room grounds boots without the old separate oval',()=>{
 for(const path of ['alchemist-workshop','garden-roots','forest-cottage','house-books','healer','shop','tavern']){
  const html=read(path+'/index.html');
  assert.match(html,/hero-appearance-v2\.js\?v=boot-contact1/);
  const renderer=path==='alchemist-workshop'?read(path+'/search-room.js'):html;
  assert.match(renderer,/WillowmereAppearance\.walkFrame\(hero,/);
  assert.match(renderer,/WillowmereAppearance\.draw\([^\n]+grounded:true/);
  const scripts=[...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)];
  for(const s of scripts)if(s[1].trim())new vm.Script(s[1],{filename:path});
 }
 const west=read('west-cottage/room.js');assert.match(west,/walkFrame\(hero,height\)/);assert.match(west,/fallback:atlas,grounded:true/);
 assert.doesNotMatch(source,/ellipse\(0,-2/);
});
