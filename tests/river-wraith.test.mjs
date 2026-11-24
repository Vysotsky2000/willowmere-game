import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import dive from '../village-2d/river-dive.js';
import wraith from '../village-2d/river-wraith.js';
const file=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const html=file('village-2d/index.html');
test('Two correct underwater dodges beat the wraith; mistakes and retreat can only end on shore',()=>{
 const start=wraith.begin(); assert.equal(wraith.act(start,42),start);
 for(const q of wraith.questions){
   const [a,b]=q.prompt.split(' × ').map(Number);
   assert.equal(q.answer,a*b);assert.equal(q.choices.length,3);assert(q.choices.includes(q.answer));
 }
 assert.deepEqual(wraith.act(start,'surface'),{...start,end:'retreat'});
 assert.deepEqual(wraith.act(start,9),{...start,breath:2});
 const one=wraith.act(start,12);
 assert.deepEqual(one,{round:1,breath:3,end:null});assert.equal(wraith.act(one,20).end,'won');
 let air=start;for(let i=0;i<3;i++)air=wraith.act(air,9);
 assert.deepEqual(air,{round:0,breath:0,end:'air'});assert.equal(wraith.act(air,12),air);
});
test('Actual village flow keeps the wraith out of practice, requires opt-in, and changes no save rewards',()=>{
 const shade={hidden:true},button={hidden:false},hero={...dive.spot};
 let state={story:{},inventory:{riverPerch:true},gold:12,xp:4,hp:8},key='hero',writes=0,body='';
 const scope={window:{WillowmereDive:dive,WillowmereWraith:wraith},document:{querySelector:()=>button},
   hero,diveRun:null,wraithRun:null,sheetShade:shade,profiles:{saveKey:()=>key},
   readProgress:()=>structuredClone(state),saveProgress:s=>{state=structuredClone(s);writes++;},
   searchAvailable:()=>shade.hidden,free:()=>true,lineFree:()=>true,saveVillagePosition(){},
   sheetContent:{querySelector:()=>null},
   openSheet(html){scope.diveRun=scope.wraithRun=null;shade.hidden=false;body=html;},
   closeSheet(){scope.diveRun=scope.wraithRun=null;shade.hidden=true;body='';}};
 const start=html.indexOf('    const dive=');
 vm.runInNewContext(html.slice(start,html.indexOf('    const fishing=',start)),scope);
 button.onclick();assert.doesNotMatch(body,/Explore deep water/);
 scope.actDive('deep-water');assert.doesNotMatch(body,/wraith/);
 scope.actDive('deeper');scope.actDive('deeper');scope.actDive('surface');
 assert.equal(writes,1);assert.match(body,/Dive learned/);scope.closeSheet();
 const unchanged=structuredClone(state);
 button.onclick();assert.match(body,/Explore deep water · Optional/);
 scope.actDive('deeper');scope.actDive('deeper');assert.match(body,/At the riverbed/);assert.doesNotMatch(body,/river-wraith/);
 scope.actDive('surface');scope.closeSheet();
 button.onclick();scope.actDive('deep-water');
 assert.match(body,/Face the river wraith/);assert.match(body,/Surface now/);assert.match(body,/river-wraith\.svg/);
 scope.actWraith('12');assert.match(body,/Beyond the reeds/);scope.actWraith('surface');assert.match(body,/leave the wraith/);scope.closeSheet();
 button.onclick();scope.actDive('deep-water');scope.actWraith('fight');
 assert.match(body,/4 × 3/);assert.match(body,/Breath: 3 \/ 3/);
 scope.actWraith('9');assert.match(body,/Breath: 2 \/ 3/);
 scope.actWraith('9');scope.actWraith('9');assert.match(body,/float back/);scope.closeSheet();
 button.onclick();scope.actDive('deep-water');scope.actWraith('fight');scope.actWraith('12');assert.match(body,/5 × 4/);
 scope.actWraith('20');assert.match(body,/The wraith retreats/);assert.match(body,/same bank/);
 assert.deepEqual(state,unchanged);assert.equal(writes,1);assert.deepEqual(hero,dive.spot);
});
