import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import ledger from '../shop/stock-ledger.js';
import room from '../shop/room-layout.js';
import campaign from '../village-campaign.js';
const source=readFileSync(new URL('../shop/index.html',import.meta.url),'utf8');
const part=(a,b)=>source.slice(source.indexOf(a),source.indexOf(b,source.indexOf(a)));
test('Lost Stock is optional: ignore, recover, and return without changing the chapter or merchant stock',()=>{
 const hero={story:{libraryQuestComplete:true,shopDoorOpen:true},inventory:{},shopOwned:{'patched-boots':true},gold:8,xp:10};
 const original=structuredClone(hero);
 assert.equal(ledger.stage(hero),'unstarted');assert.equal(campaign.describe(hero).next,'healer');
 assert.equal(ledger.advance(hero,'return'),false);
 assert.equal(ledger.advance(hero,'find'),false);
 assert.deepEqual(hero,original);
 assert(ledger.advance(hero,'accept'));assert(ledger.advance(hero,'find'));
 const loaded=JSON.parse(JSON.stringify(hero));
 assert(ledger.advance(loaded,'return'));assert.equal(loaded.gold,14);
 assert.equal(ledger.advance(loaded,'return'),false);assert.equal(loaded.gold,14);
 assert.equal(loaded.story.outfitterQuestComplete,undefined);
 assert.deepEqual(loaded.inventory,original.inventory);assert.deepEqual(loaded.shopOwned,original.shopOwned);
 assert.equal(loaded.xp,10);
 const testHero={...original,testKit:true};
 assert.equal(ledger.advance(testHero,'accept'),false);assert.equal(testHero.story.wornShieldLedger,undefined);
});
test('Real Torren dialogue guides both paths and returns the ledger once across reloads',()=>{
 let s={story:{shopDoorOpen:true},gold:0},menu=[],line='';
 const hero={...room.spawn};
 const scope={window:{},veil:{hidden:true},campaign,ledger,room,hero,route:null,ledgerStage:ledger.stage(s),read:()=>structuredClone(s),
  write:t=>{s=structuredClone(t);scope.ledgerStage=ledger.stage(s);},story:t=>t.story,
  say:(_title,text,buttons)=>{line=text;menu=buttons;},close(){},toast(){},trade(){},questHint(){},leave(){}};
 vm.runInNewContext(readFileSync(new URL('../shop/torren-first-night.js',import.meta.url),'utf8'),scope);
 let returnToChoices;
 scope.window.TorrenFirstNight.open=back=>{returnToChoices=back;};
 vm.runInNewContext(part(' function brokenShelves()',' function questHint()')+part(' function interactAt(point)',' function leave('),scope);
 const option=re=>menu.find(x=>re.test(x.text))?.do();
 scope.speak();assert.deepEqual(s,{story:{shopDoorOpen:true,torrenNightSeen:true},gold:0});
 assert.equal(menu.length,0);returnToChoices();assert(menu.some(x=>/Can I help repair/.test(x.text)));
 option(/What happened to the shelves/);option(/What happened that night/);returnToChoices();
 option(/Find the old stock ledger/);assert.match(line,/wide broken shelf on the left.*Bring it back/);
 option(/Walk to the broken shelf/);assert.equal(scope.route.at(-1),ledger.point);
 assert(room.walkable(ledger.point.x,ledger.point.y));assert.equal(room.nearest(ledger.point),null);
 Object.assign(hero,ledger.point);assert.equal(scope.nearest().id,'stock-ledger');
 scope.interactAt(scope.nearest());assert.match(line,/Take it back to him/);
 assert.equal(scope.nearest(),null);
 option(/Walk back to Torren/);assert.equal(scope.route.at(-1).id,'merchant');
 s=JSON.parse(JSON.stringify(s));scope.ledgerStage=ledger.stage(s);
 scope.speak();assert(menu.some(x=>/Can I help repair/.test(x.text)));option(/Give Torren the ledger/);
 assert.match(line,/The shelves will have to wait/);assert.equal(s.gold,6);
 scope.returnLedger();assert.equal(s.gold,6);
 scope.acceptQuest();assert.equal(s.story.outfitterQuest,'active');assert.equal(s.story.outfitterStage,0);
 assert.equal(s.story.wornShieldLedger,'returned');
});
test('Each Lost Stock step reports a failed save and retries the same action',()=>{
 const steps=[
  ['acceptLedger',undefined,'looking',/wide broken shelf/],
  ['inspectLedger','looking','found',/Take it back/],
  ['returnLedger','found','returned',/count what they took/]
 ];
 for(const [action,from,to,success] of steps){
  let s={story:from?{wornShieldLedger:from}:{},gold:31},canSave=false,line='',menu=[];
  const scope={ledger,speak(){},read:()=>structuredClone(s),write(next){if(!canSave)return false;s=structuredClone(next);return true;},
   say(_title,text,actions){line=text;menu=actions;}};
  vm.runInNewContext(part(' function saveLedger(s,retry)',' function recallNight()'),scope);
  scope[action]();
  assert.match(line,/Couldn’t save/);
  assert.equal(s.story.wornShieldLedger,from);
  assert.equal(s.gold,31);
  assert.equal(menu.find(a=>a.primary).text,'Try again');
  canSave=true;
  menu.find(a=>a.primary).do();
  assert.match(line,success);
  assert.equal(s.story.wornShieldLedger,to);
  assert.equal(s.gold,to==='returned'?37:31);
 }
});
