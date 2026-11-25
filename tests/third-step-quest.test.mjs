import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import dive from '../village-2d/river-dive.js';
import wraith from '../village-2d/river-wraith.js';
import step from '../village-2d/third-step-quest.js';
import campaign from '../village-campaign.js';
const html=readFileSync(new URL('../village-2d/index.html',import.meta.url),'utf8');
test('Third Step unlocks in the late village, not behind letters or a fight, and rewards once',()=>{
 const s={story:{},inventory:{riverPerch:true},xp:2,gold:12};
 assert.equal(step.stage(s),'locked');
 assert.equal(step.advance(s,'accept'),false);
 s.story.gardenRootsComplete=true;
 const savedStory=structuredClone(s.story),route=campaign.describe(s).next;
 assert.equal(step.stage({...s,testKit:true}),'locked');
 assert.equal(step.stage(s),'offer');assert(step.advance(s,'accept'));
 assert.equal(step.advance(s,'return'),false);assert.equal(step.advance(s,'land'),false);
 let run=dive.begin();
 run=dive.move(dive.move(run,'deeper'),'deeper');
 const proof={level:dive.move(run,'surface'),clapper:true};
 assert.equal(step.advance(s,'land',proof),false);
 assert.equal(step.advance(s,'land',{level:{...run,end:'air'},clapper:true}),false);
 s.story.riverDiveLearned=true;
 assert.equal(step.advance(s,'land',{level:proof.level}),false);assert(step.advance(s,'land',proof));
 const reloaded=JSON.parse(JSON.stringify(s));
 assert.equal(step.stage(reloaded),'found');
 assert(step.advance(reloaded,'return'));assert.equal(reloaded.gold,16);
 assert.equal(step.advance(reloaded,'return'),false);
 assert.equal(campaign.describe(reloaded).next,route);
 assert.deepEqual(reloaded,{story:{...savedStory,riverDiveLearned:true,thirdStepRecovery:'returned'},inventory:{riverPerch:true},xp:2,gold:16});
});
test('Real marker, practice, failed dive, recovered dive and return work without touching the Wraith',()=>{
 const shade={hidden:true},button={hidden:false},hero={...dive.spot};
 let state={story:{gardenRootsComplete:true},inventory:{},gold:12,xp:3},key='slot-one',writes=0,body='';
 const scope={window:{WillowmereDive:dive,WillowmereWraith:wraith,WillowmereThirdStep:step},document:{querySelector:()=>button},
   hero,diveRun:null,wraithRun:null,stepMarkerKey:null,sheetShade:shade,profiles:{saveKey:()=>key},
   readProgress:()=>structuredClone(state),saveProgress:s=>{state=structuredClone(s);writes++;},
   searchAvailable:()=>shade.hidden,free:()=>true,lineFree:()=>true,saveVillagePosition(){},
   sheetContent:{querySelector:()=>null},
   clear(){scope.diveRun=scope.wraithRun=scope.stepMarkerKey=null;},
   openSheet(html){scope.clear();shade.hidden=false;body=html;},
   closeSheet(){scope.clear();shade.hidden=true;body='';}};
 const start=html.indexOf('    const dive=');
 vm.runInNewContext(html.slice(start,html.indexOf('    const fishing=',start)),scope);
 const marker=()=>scope.actThirdStep('marker');
 const strokes=()=>{scope.actDive('deeper');scope.actDive('deeper');};
 button.onclick();assert.match(body,/Read the ferryman’s marker/);
 scope.actThirdStep('accept');assert.equal(writes,0);
 marker();assert.match(body,/The Third Step/);
 key='slot-two';scope.actThirdStep('accept');assert.equal(writes,0);key='slot-one';
 scope.actThirdStep('accept');assert.match(body,/Learn Dive first/);
 scope.actThirdStep('dive');strokes();assert.doesNotMatch(body,/Lift the brass clapper/);
 scope.actDive('surface');assert.match(body,/Dive learned!/);scope.closeSheet();
 button.onclick();strokes();assert.match(body,/Lift the brass clapper/);scope.actDive('clapper');
 assert.match(body,/Clapper in hand/);assert.equal(step.stage(state),'looking');
 for(const action of ['shallower','deeper','shallower'])scope.actDive(action);
 assert.match(body,/clapper slips back/);assert.equal(step.stage(state),'looking');scope.closeSheet();
 button.onclick();strokes();scope.actDive('clapper');scope.closeSheet();
 state=JSON.parse(JSON.stringify(state));assert.equal(step.stage(state),'looking');
 button.onclick();strokes();scope.actDive('clapper');scope.actDive('surface');
 assert.match(body,/Hang up the clapper/);assert.equal(step.stage(state),'found');
 scope.closeSheet();state=JSON.parse(JSON.stringify(state));
 button.onclick();assert.match(body,/Return clapper to the marker/);
 assert.match(body,/Explore deep water · Optional/);marker();
 scope.actThirdStep('return');assert.match(body,/The Third Step · Complete/);assert.equal(state.gold,16);
 scope.actThirdStep('return');assert.equal(state.gold,16);assert.equal(writes,4);
 assert.equal(state.xp,3);assert.equal(scope.wraithRun,null);
});
