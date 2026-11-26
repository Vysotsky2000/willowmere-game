import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import search from '../village-2d/hidden-search.js';
import inventory from '../assets/willowmere-inventory.js';
import letters from '../village-2d/letters.js';
const html=readFileSync(new URL('../village-2d/index.html',import.meta.url),'utf8');
test('Search depends on a clear nearby spot and only a successful roll grants one find per slot',()=>{
 const a={xp:6,gold:4,story:{healerDoorOpen:true}},b=structuredClone(a);
 for(const [i,p] of search.sites.filter(site=>!site.item).entries()){
  assert.equal(search.at(p,a),p);assert.equal(search.at({x:p.x+p.r+1,y:p.y},a),null);
  assert.equal(search.at(p,a,()=>false),null);assert.equal(search.at(p,{testKit:true}),null);
  const old=structuredClone(a);
  assert.equal(search.award(a,p.id,false),null);assert.deepEqual(a,old);
  assert.deepEqual(search.award(a,p.id,true,()=>0),{site:p,xp:2,gold:2+i,itemId:p.extras[0]});
  assert.equal(search.at(p,a),null);assert.equal(search.award(a,p.id,true),null);
  assert.equal(search.at(p,b),p);
  const trinket={inventory:{lockpickTools:true}};
  assert.equal(search.award(trinket,p.id,true,()=>.5).itemId,p.extras[1]);
  assert.deepEqual(inventory.keepsakes(trinket).map(item=>item.id),['lockpickTools',p.extras[1]]);
  const oldSave={gold:10,xp:2,searchFinds:{[p.id]:true}};
  assert.equal(search.at(p,oldSave),null);
  assert.equal(search.award(oldSave,p.id,true,()=>assert.fail('claimed sites must not reroll')),null);
  assert.equal(oldSave.inventory,undefined);
 }
 assert.deepEqual(a.story,b.story);
 assert.equal(a.xp,12);assert.equal(a.gold,13);assert.equal(b.gold,4);
});
test('Actual Search handler opens one Spot roll; failure and cancel retry, duplicate/stale calls cannot collect',()=>{
 const from=html.indexOf('    function currentSearchSite('),to=html.indexOf('    function updateNearby(',from);
 const p=search.sites[2];
 const s={xp:10,gold:8,skills:{Spot:2},inventory:{bellkeeperCharm:true}};
 const notes=[],calls=[],results=[],searchButton={setAttribute(){}};
 let saved=0,currentKey='slot1',writeFails=false;
 const guard={hidden:true};
 const movement={isActive:()=>false,isChecking:()=>false,locked:()=>false,checking:()=>false,actor:()=>null};
 const ctx={
  window:{WillowmereHiddenSearch:{...search,award:(s,id,ok)=>search.award(s,id,ok,()=>0)},WillowmereLetters:letters,WillowmereInventory:inventory,WillowmereSkillChallenge:{openQuick:q=>calls.push(q)}},
  hero:{x:p.x,y:p.y},ready:true,document:{hidden:false,querySelector:()=>null},searchButton,
  readProgress:()=>structuredClone(s),saveProgress:a=>{if(writeFails)return false;Object.assign(s,a);saved++;return true;},
  free:()=>true,lineFree:()=>true,searchCheck:null,healerLockCheck:null,swimChecking:false,riverSwim:movement,roadFollower:movement,pilgrim:movement,pilgrimHide:movement,bridgeHorror:movement,
  profiles:{saveKey:()=>currentKey},witnessTransition:false,encounter:{pending:false},changingCharacter:false,
  horrorPreview:null,sheetShade:guard,horrorVeil:guard,witnessVeil:guard,route:[],destination:null,
  joystick:{reset(){}},pressed:new Set(),keyDirs:new Set(),toast:s=>notes.push(s),openSheet:s=>results.push(s),escapeText:String,skillBonus:()=>4
 };
 vm.runInNewContext(html.slice(html.indexOf('    function letterScroll('),html.indexOf('    function showLetters('))+html.slice(from,to),ctx);
 ctx.refreshSearchButton();assert.equal(searchButton.hidden,false);
 ctx.startSearch();ctx.startSearch();assert.equal(calls.length,1);
 assert.equal(calls[0].skillName,'Spot');assert.equal(calls[0].skillBonus,4);assert.equal(calls[0].dc,11);
 calls[0].onComplete({success:false});assert.equal(saved,0);assert.match(notes[0],/again/);
 ctx.startSearch();calls[1].onCancel();calls[1].onComplete({success:true});assert.equal(saved,0);
 ctx.startSearch();currentKey='slot2';calls[2].onComplete({success:true});assert.equal(saved,0);
 ctx.startSearch();writeFails=true;calls[3].onComplete({success:true});assert.equal(saved,0);assert.equal(results.length,0);assert.equal(searchButton.hidden,false);
 writeFails=false;ctx.startSearch();calls[4].onComplete({success:true});calls[4].onComplete({success:true});
 assert.equal(saved,1);assert.equal(s.gold,12);assert.equal(s.xp,12);assert.equal(searchButton.hidden,true);
 assert.equal(results.length,1);
 const found=inventory.keepsakes(s).find(item=>p.extras.includes(item.id));
 assert.ok(found);assert.ok(results[0].includes(found.name));assert.ok(results[0].includes(found.detail));assert.match(results[0],/Pack → Finds/);
 assert.match(results[0],/Collectible found.*letter-scroll-paper.*Added to Pack → Finds.*Original filed in Willowmere Letters/s);
 assert.doesNotMatch(results[0],/In the margin/);
 ctx.startSearch();assert.equal(calls.length,5);
});

test('three optional keepsakes use one fixed Find per started slot and leave ordinary progression intact',()=>{
 const extras=search.sites.filter(site=>site.item);
 assert.equal(extras.length,3);
 for(const p of extras){
  const a={started:true,inventory:{lockpickTools:true},gold:9,xp:17,story:{libraryQuestComplete:true},searchFinds:{'western-verge':true}};
  const initial=structuredClone(a);
  assert.equal(search.at(p,{}),null);assert.equal(search.award({},p.id,true),null);
  assert.equal(search.award(a,p.id,false),null);assert.deepEqual(a,initial);
  assert.deepEqual(search.award(a,p.id,true,()=>assert.fail('fixed keepsake')),{site:p,xp:0,gold:0,itemId:p.item});
  const expected=structuredClone(initial);expected.inventory[p.item]=true;expected.searchFinds[p.id]=true;assert.deepEqual(a,expected);
  assert.equal(search.at(p,a),null);assert.equal(search.award(a,p.id,true),null);
  delete a.searchFinds[p.id];assert.equal(search.award(a,p.id,true),null);
  assert.deepEqual(letters.describe(a,inventory.KEEPSAKES),letters.describe(initial,inventory.KEEPSAKES));
  assert.ok(inventory.keepsakes(a).find(i=>i.id===p.item).picture);
 }
});
