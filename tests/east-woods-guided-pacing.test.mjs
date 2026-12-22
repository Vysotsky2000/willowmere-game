import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const src=readFileSync(new URL('../village-2d/index.html',import.meta.url),'utf8');
const range=(start,end)=>{
 const a=src.indexOf(start),b=src.indexOf(end,a+start.length);
 assert.ok(a>=0&&b>a);return src.slice(a,b);
};
const GUIDE=range('    function followEastWoods(){','    eastWoodsEntry.onclick');
const UNPAUSE=range('    let encounterResult=', '    const pacing=');
const CALM=src.match(/const calmEastApproach=([^;]+);/)[1];
const UNLOAD=range("    window.addEventListener('pagehide',()=>{\n      clearTimeout(encounterRecoveryTimer);","    window.addEventListener('pagehide',()=>{memoryWalk.flush();");
const PAUSE='paused',RETURN='return',RESULT='result';
const NOW=60000;
function setup({records={},save='slot-2',previous=null}={}){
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
  changingCharacter:false,enteringWorkshopPack:false,saveVillagePosition(){},sketchRoadId:'garrick',millRoadId:'mill',fishingRoadId:'fish',
  riverRoadId:'toma',tomaHomeId:'toma-home',countryRoadGate:()=>false};
 for(const n of ['healerVillageReturnKey','tavernVillageReturnKey','shopVillageReturnKey','libraryVillageReturnKey','workshopVillageReturnKey','rootsVillageReturnKey','sluiceVillageReturnKey','witnessAltarReturnKey'])ctx[n]=n;
 const fn=runInNewContext(UNPAUSE+GUIDE+UNLOAD+'({go:followEastWoods,state:()=>({pausedCampaignRoad,pausedEastWoodsBattleSpent})})',ctx);
 return {m,events,ctx,...fn};
}
const win=(save='slot-2',id='east-woods')=>({result:'victory',return:{at:NOW-10,x:42,y:43,face:'down',save,campaignRoad:{id,save}}});
test('fresh guide allows a road encounter and normal route selection',()=>{
 const x=setup();x.go();
 assert.equal(x.ctx.destination.campaignId,'east-woods');
 assert.ok(!x.ctx.destination.battleSpent);
});
test('a same-hero fight spends the one encounter even after two village reloads',()=>{
 const x=setup({records:win()});
 assert.equal(x.state().pausedCampaignRoad,'east-woods');
 assert.equal(x.state().pausedEastWoodsBattleSpent,true);
 const after=setup({records:{paused:JSON.parse(x.m.get(PAUSE))}});after.go();
 assert.equal(after.ctx.destination.battleSpent,true);
 after.events.pagehide();
 const z=setup({records:{paused:JSON.parse(after.m.get(PAUSE))}});z.go();
 assert.equal(z.ctx.destination.battleSpent,true);
});
test('another hero, failed battle or unrelated trip cannot spend this trip',()=>{
 for(const r of [win('slot-1'),win('slot-2','west-stable'),{...win(),result:'defeat'},{paused:{id:'east-woods',save:'slot-1',at:NOW-10,battleSpent:true}}]){
   const x=setup({records:r});x.go();assert.ok(!x.ctx.destination.battleSpent);
 }
});
test('reselecting the same map destination during the active route keeps its budget',()=>{
 const x=setup({previous:{campaignId:'east-woods',battleSpent:true}});x.go();
 assert.equal(x.ctx.destination.battleSpent,true);
});
test('pause counters only when it is a spent guided movement frame or the final arrival frame',()=>{
 const evaluate=(followedEastWoods,destination)=>runInNewContext(CALM,{followedEastWoods,destination});
 assert.equal(evaluate(null,{campaignId:'east-woods',battleSpent:true}),false);
 assert.equal(evaluate({campaignId:'east-woods',battleSpent:false},{campaignId:'east-woods'}),false);
 assert.equal(evaluate({campaignId:'east-woods',battleSpent:true},{campaignId:'east-woods'}),true);
 assert.equal(evaluate({campaignId:'east-woods',battleSpent:false},null),true);
 assert.match(src,/else if\(!calmEastApproach&&!destination\?\.ratTracks\)\{\s*const weight=/);
});

test('east-road handoff only uses the surveyed spur with a recent same-save ticket',()=>{
 const block=range("      const followWoods=", "      if(followSketchOnLoad)");
 for (const [ticket,expected] of [
   [{save:'slot-2',at:NOW-10},true],
   [{save:'slot-1',at:NOW-10},false],
   [{save:'slot-2',at:NOW-120001},false],
   [null,false]
 ]) {
   const hero={x:100,y:100},destination={campaignId:'east-woods'},bank={x:1457,y:668};
   let cleared=false,saved=false,calls=0;
   runInNewContext(block,{
     URLSearchParams,location:{search:'?followEastWoods=1',pathname:'/village-2d/'},
     profiles:{selectedExplicitly:()=>true,saveKey:()=> 'slot-2'},saveKey:'slot-2',
     readProgress:()=>({}),history:{replaceState(){}},
     sessionStorage:{getItem:()=>JSON.stringify(ticket),removeItem(){cleared=true;}},
     countryGates:{east:bank},Date:{now:()=>NOW},encounter:{pending:false},free:()=>true,lineFree:()=>true,
     eastWoodsTrailhead:{x:1472,y:870},cancelWalk(){},hero,saveVillagePosition(){saved=true;},followEastWoods(){calls++;},destination
   });
   assert.equal(cleared,true);assert.equal(calls,1);assert.equal(saved,expected);
   assert.equal(hero.x,expected?1457:100);assert.equal(!!destination.battleSpent,expected);
 }
});

test('eastern exits no longer offer Millstream as a destination',()=>{
 const district=readFileSync(new URL('../east-village/world.js',import.meta.url),'utf8');
 const country=readFileSync(new URL('../country/walk.js',import.meta.url),'utf8');
 const gates=readFileSync(new URL('../country/gates.js',import.meta.url),'utf8');
 assert.match(district,/if\(id==='towpath'\)return 'Go to East Woods'/);
 assert.doesNotMatch(district,/Millstream Towpath|\/country\/\?gate=east/);
 assert.match(src,/if\(side==='east'\)return followEastWoods\(\)/);
 assert.match(src,/if\(nearby.country==='east'\)\{followEastWoods\(\);return;\}/);
 assert.match(gates,/east:.*name:'East Woods'/);
 assert.match(country,/if\(explicitEast\|\|oldEast\)/);
 assert.match(country,/location.replace\('\/village-2d\/\?followEastWoods=1'\)/);
});
