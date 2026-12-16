import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const src=readFileSync(new URL('../village-2d/index.html',import.meta.url),'utf8');
const range=(start,end)=>{
 const a=src.indexOf(start),b=src.indexOf(end,a+start.length);
 assert.ok(a>=0&&b>a);return src.slice(a,b);
};
const GUIDE=range('    function followFishingMap(){','    function showHealerMap');
const MARKER=range('      const naturalRoad=','      clearPausedCampaignRoad();\n      route=[];destination=null;resumeStableButton.hidden=true;joystick?.reset();');
const UNPAUSE=range('    let encounterResult=', '    const pacing=');
const CALM=src.match(/const calmFishingApproach=([^;]+);/)[1];
const UNLOAD=range("    window.addEventListener('pagehide',()=>{\n      clearTimeout(encounterRecoveryTimer);","    window.addEventListener('pagehide',()=>{memoryWalk.flush();");
const PAUSE='paused',RETURN='return',RESULT='result';
const NOW=60000;
function setup({records={},save='slot-2',previous=null,clapper=null}={}){
 const m=new Map(Object.entries(records).map(([k,v])=>[k,JSON.stringify(v)]));
 if(records.result)m.set(RESULT,records.result);
 const sessionStorage={getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};
 const events={};
 const profiles={saveKey:()=>save,selectedExplicitly:()=>true};
 const ctx={sessionStorage,window:{WillowmereProfiles:profiles,addEventListener:(e,fn)=>events[e]=fn},Date:{now:()=>NOW},
  encounterReturnKey:RETURN,encounterResultKey:RESULT,pausedCampaignRoadKey:PAUSE,roadResumeTimeout:1200000,stableRoadId:'west-stable',hero:{x:10,y:15},
  W:1600,H:1130,saveKey:save,profiles,readProgress:()=>({}),encounter:{pending:false},riverSwim:{isActive:()=>false},
  route:[{x:1,y:2}],destination:previous,lineFree:()=>true,free:()=>true,eastWoodsTrailhead:{x:1472,y:870},
  closeSheet(){},resumeStableButton:{hidden:false},message:{},cancelWalk(){},clearTimeout(){},encounterRecoveryTimer:0,
  changingCharacter:false,enteringWorkshopPack:false,saveVillagePosition(){},sketchRoadId:'garrick',millRoadId:'mill',fishingRoadId:'fish',fishing:{spot:{}},fishHere:()=>false,warmFishingBank(){},clapperRoadStage:()=>clapper,planFishingMapRoute:()=>[{x:42,y:43}],
  riverRoadId:'toma',tomaHomeId:'toma-home',countryRoadGate:()=>false};
 for(const n of ['healerVillageReturnKey','tavernVillageReturnKey','shopVillageReturnKey','libraryVillageReturnKey','workshopVillageReturnKey','rootsVillageReturnKey','sluiceVillageReturnKey','witnessAltarReturnKey'])ctx[n]=n;
 const fn=runInNewContext(UNPAUSE+GUIDE+UNLOAD+'({go:followFishingMap,state:()=>({pausedCampaignRoad,pausedFishingBattleSpent}),marker:(forcedFoe,trailSize,hunt,workshopPack,memoryAmbush)=>{'+MARKER+'return campaignRoad;}})',ctx);
 return {m,events,ctx,...fn};
}

const marker=(save='slot-2',data={})=>({result:'victory',return:{at:NOW-10,x:42,y:43,face:'down',save,campaignRoad:{id:'fish',save,...data}}});
test('fresh optional fishing trip allows one ordinary battle and preserves a directional hint',()=>{
 const x=setup();x.go();assert.equal(x.ctx.destination.campaignId,'fish');
 assert.equal(x.ctx.destination.optionalFishing,true);assert.ok(!x.ctx.destination.battleSpent);
 assert.equal(x.marker(undefined,0,null,false,false).fishingBattleSpent,true);
 assert.match(x.ctx.message.textContent,/fishing spot/);
});
test('only a same-slot completed ordinary fishing battle, or an already-spent trip, uses the budget',()=>{
 const spent={fishingBattleSpent:true};
 for(const r of [marker('slot-1',spent),marker(),{...marker('slot-2',spent),result:'defeat'}]){
   const x=setup({records:r});x.go();assert.ok(!x.ctx.destination.battleSpent);
 }
 const x=setup({records:marker('slot-2',spent)});x.go();
 assert.equal(x.state().pausedCampaignRoad,null);assert.equal(x.ctx.destination.battleSpent,true);
 assert.equal(x.marker(undefined,0,null,false,true).fishingBattleSpent,true);
 x.events.pagehide();
 const z=setup({records:{paused:JSON.parse(x.m.get(PAUSE))}});z.go();assert.equal(z.ctx.destination.battleSpent,true);
 z.go();assert.equal(z.ctx.destination.battleSpent,true);
});
test('memory and surprise, workshop, clapper, and manual movement stay outside the ordinary fishing limit',()=>{
 const x=setup();x.go();
 for(const special of [true,'surprise'])assert.equal(x.marker(undefined,0,null,false,special).fishingBattleSpent,undefined);
 assert.equal(x.marker(undefined,4,null,true,false).id,'alchemistWorkshop');
 const clapper=setup({records:marker('slot-2',{fishingBattleSpent:true}),clapper:'looking'});clapper.go();
 assert.equal(clapper.ctx.destination.optionalFishing,false);assert.equal(clapper.ctx.destination.battleSpent,false);
 assert.equal(clapper.marker(undefined,0,null,false,false).fishingBattleSpent,undefined);
 assert.match(clapper.ctx.message.textContent,/riverbank/);
 const calm=(followedFishing,destination)=>runInNewContext(CALM,{followedFishing,destination});
 assert.equal(calm(null,{campaignId:'fish',battleSpent:true}),false);
 assert.equal(calm({battleSpent:false},{campaignId:'fish'}),false);
 assert.equal(calm({battleSpent:true},{campaignId:'fish'}),true);
 assert.equal(calm({battleSpent:false},null),true);
 assert.match(src,/else if\(memoryDue[^]+?else if\(!calmFishingApproach&&weight>0&&firstPack===2/);
});
