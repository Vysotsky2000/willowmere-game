import test from 'node:test';import assert from 'node:assert/strict';
import {GRID,project,unproject,containsPoint,distanceToSegment} from '../build/typed/engine/geometry.js';
import {damageAfterArmor,strikeCount,formatHearts} from '../build/typed/engine/combat.js';
import {inspectSave,readOldSave,LEGACY_SAVE_KEY} from '../build/typed/engine/save-compat.js';
test('projection inverses over the entire village',()=>{
 for(let u=-10;u<=35;u+=2.5)for(let v=-8;v<=36;v+=2.5){const out=unproject(project({u,v}));assert.ok(Math.abs(out.u-u)<1e-9);assert.ok(Math.abs(out.v-v)<1e-9);}
 assert.equal(GRID.tileWidth,96);
});
test('footprint boundary is solid and outside remains walkable',()=>{
 const footprint=[{x:0,y:0},{x:10,y:0},{x:10,y:10},{x:0,y:10}];
 assert.equal(containsPoint(footprint,{x:5,y:5}),true);
 assert.equal(containsPoint(footprint,{x:0,y:5}),true);
 assert.equal(containsPoint(footprint,{x:12,y:5}),false);
 assert.equal(distanceToSegment({x:5,y:5},{x:0,y:0},{x:10,y:0}),5);
});
test('fractional hearts, armor and level-gated feats match legacy rules',()=>{
 assert.equal(formatHearts(1),'¼ heart');assert.equal(formatHearts(3),'¾ heart');assert.equal(formatHearts(5),'1 ¼ hearts');
 assert.equal(damageAfterArmor(2,1),1);assert.equal(damageAfterArmor(1,2),0);
 assert.equal(strikeCount(2,[]),1);assert.equal(strikeCount(1,['combo']),1);
 assert.equal(strikeCount(2,['combo']),2);assert.equal(strikeCount(2,['combo2']),3);
});
test('legacy save inspection is read-only and preserves unknown quest fields',()=>{
 const saved={started:true,className:'Fighter',level:3,xp:22,hp:8,maxHp:12,gold:44,weapon:1,armor:0,worldX:1082,worldY:714,feats:['combo'],stats:{str:12},skills:{climb:2},quest:'found',completed:{cat:true}};
 let wrote=false;const storage={getItem(k){assert.equal(k,LEGACY_SAVE_KEY);return JSON.stringify(saved);},setItem(){wrote=true;}};
 const out=readOldSave(storage);assert.equal(out.ok,true);if(out.ok){assert.deepEqual(out.data.completed,{cat:true});assert.equal(out.data.quest,'found');}
 assert.equal(wrote,false);assert.equal(inspectSave({...saved,hp:Infinity}).ok,false);
 assert.equal(inspectSave({...saved,worldX:'NaN'}).ok,false);
});
