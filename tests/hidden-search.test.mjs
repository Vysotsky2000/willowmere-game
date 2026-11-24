import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import search from '../village-2d/hidden-search.js';
const html=readFileSync(new URL('../village-2d/index.html',import.meta.url),'utf8');
test('Search depends on a clear nearby spot and only a successful roll grants one find per slot',()=>{
 const a={xp:6,gold:4,story:{healerDoorOpen:true}},b=structuredClone(a);
 for(const [i,p] of search.sites.entries()){
  assert.equal(search.at(p,a),p);assert.equal(search.at({x:p.x+p.r+1,y:p.y},a),null);
  assert.equal(search.at(p,a,()=>false),null);assert.equal(search.at(p,{testKit:true}),null);
  const old=structuredClone(a);
  assert.equal(search.award(a,p.id,false),null);assert.deepEqual(a,old);
  assert.deepEqual(search.award(a,p.id,true),{site:p,xp:2,gold:2+i});
  assert.equal(search.at(p,a),null);assert.equal(search.award(a,p.id,true),null);
  assert.equal(search.at(p,b),p);
 }
 assert.deepEqual(a.story,b.story);
 assert.equal(a.xp,12);assert.equal(a.gold,13);assert.equal(b.gold,4);
});
test('Actual Search handler opens one Spot roll; failure and cancel retry, duplicate/stale calls cannot collect',()=>{
 const from=html.indexOf('    function currentSearchSite('),to=html.indexOf('    function updateNearby(',from);
 const p=search.sites[2];
 const s={xp:10,gold:8,skills:{Spot:2},inventory:{bellkeeperCharm:true}};
 const notes=[],calls=[],searchButton={setAttribute(){}};
 let saved=0,currentKey='slot1';
 const guard={hidden:true};
 const movement={isActive:()=>false,isChecking:()=>false,locked:()=>false,checking:()=>false,actor:()=>null};
 const ctx={
  window:{WillowmereHiddenSearch:search,WillowmereSkillChallenge:{openQuick:q=>calls.push(q)}},
  hero:{x:p.x,y:p.y},ready:true,document:{hidden:false,querySelector:()=>null},searchButton,
  readProgress:()=>structuredClone(s),saveProgress:a=>{Object.assign(s,a);saved++;},
  free:()=>true,lineFree:()=>true,searchCheck:null,swimChecking:false,riverSwim:movement,roadFollower:movement,pilgrim:movement,pilgrimHide:movement,bridgeHorror:movement,
  profiles:{saveKey:()=>currentKey},witnessTransition:false,encounter:{pending:false},changingCharacter:false,
  horrorPreview:null,sheetShade:guard,horrorVeil:guard,witnessVeil:guard,route:[],destination:null,
  joystick:{reset(){}},pressed:new Set(),keyDirs:new Set(),toast:s=>notes.push(s),skillBonus:()=>4
 };
 vm.runInNewContext(html.slice(from,to),ctx);
 ctx.refreshSearchButton();assert.equal(searchButton.hidden,false);
 ctx.startSearch();ctx.startSearch();assert.equal(calls.length,1);
 assert.equal(calls[0].skillName,'Spot');assert.equal(calls[0].skillBonus,4);assert.equal(calls[0].dc,11);
 calls[0].onComplete({success:false});assert.equal(saved,0);assert.match(notes[0],/again/);
 ctx.startSearch();calls[1].onCancel();calls[1].onComplete({success:true});assert.equal(saved,0);
 ctx.startSearch();currentKey='slot2';calls[2].onComplete({success:true});assert.equal(saved,0);
 ctx.startSearch();calls[3].onComplete({success:true});calls[3].onComplete({success:true});
 assert.equal(saved,1);assert.equal(s.gold,12);assert.equal(s.xp,12);assert.equal(searchButton.hidden,true);
 ctx.startSearch();assert.equal(calls.length,4);
});
