import {test} from 'node:test';
import {strict as a} from 'node:assert';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const h=readFileSync(new URL('../village-2d/index.html',import.meta.url),'utf8');
const range=(start,end)=>{const i=h.indexOf(start),j=h.indexOf(end,i);a(i>=0&&j>i);return h.slice(i,j);};
const follow=range('    function followVillageMap(id){','    function planFishingMapRoute()');
const campaign=range("      const naturalRoad=typeof forcedFoe", "      clearPausedCampaignRoad();\n      route=[];destination=null;");
const parse=h.match(/pausedHealerBattleSpent=paused\.id==='healer'&&paused\.battleSpent===true;/)?.[0];
const parseVictory=h.match(/pausedHealerBattleSpent=id==='healer'&&saved\.campaignRoad\?\.healerBattleSpent===true;/)?.[0];
const calm=h.match(/const calmHealerApproach=[^;]+;/)?.[0];
const persist=h.match(/\.\.\.\(\(id==='east-woods'\|\|id===stableRoadId.*?\{battleSpent:true\}:\{\}\)/)?.[0];
a(parse&&parseVictory&&calm&&persist);
function starter(){return {
 saveKey:'save-a',pausedCampaignRoad:null,pausedHealerBattleSpent:false,route:[],destination:null,message:{},
 fishingRoadId:'fishing-bank',stableRoadId:'stable-lane',sketchRoadId:'sketch',
 readProgress:()=>({}),villageGuide:()=>({next:'healer',houses:[{id:'healer',current:true,ready:true,name:'Healer'}]}),
 planVillageMapRoute:()=>[{x:12,y:14}],
 canResumeRevisit:()=>false
};}
function fight(c,extras={}){return vm.runInNewContext(campaign+';campaignRoad',{...c,workshopPack:false,forcedFoe:undefined,hunt:null,memoryAmbush:false,...extras});}
test('first ordinary guide interruption persists before reload and resume',()=>{
 const c=starter();vm.runInNewContext(follow+";followVillageMap('healer')",c);
 a.equal(c.destination.battleSpent,undefined);a.equal(fight(c).healerBattleSpent,true);
 vm.runInNewContext(parseVictory,Object.assign(c,{id:'healer',saved:{campaignRoad:fight(c)}}));
 a.equal(c.pausedHealerBattleSpent,true);
 c.pausedCampaignRoad='healer';c.destination=null;
 vm.runInNewContext(follow+";followVillageMap('healer')",c);
 a.equal(c.destination.battleSpent,true);
 a.equal(vm.runInNewContext('({'+persist+'})',{...c,id:'healer'}).battleSpent,true);
 a.equal(vm.runInNewContext(calm+';calmHealerApproach',{followedHealer:c.destination,destination:c.destination}),true);
});
test('reloading a spent leg and then choosing Follow again does not restart the budget',()=>{
 const c=starter();vm.runInNewContext(parse,Object.assign(c,{paused:{id:'healer',battleSpent:true}}));
 c.pausedCampaignRoad='healer';vm.runInNewContext(follow+";followVillageMap('healer')",c);
 c.pausedCampaignRoad=null;c.pausedHealerBattleSpent=false;
 vm.runInNewContext(follow+";followVillageMap('healer')",c);
 a.equal(c.destination.battleSpent,true);
});
test('scripted fights and hunt do not spend a fresh ordinary allowance',()=>{
 const c=starter();vm.runInNewContext(follow+";followVillageMap('healer')",c);
 a.equal(fight(c,{memoryAmbush:true}).healerBattleSpent,undefined);
 a.equal(fight(c,{hunt:{id:'sixes'}}).healerBattleSpent,undefined);
 c.destination.battleSpent=true;a.equal(fight(c,{memoryAmbush:true}).healerBattleSpent,true);
});
test('roaming, a different guide, and older unspecialized saves retain their pacing',()=>{
 const c=starter();a.equal(fight(c),null);
 a.equal(vm.runInNewContext(calm+';calmHealerApproach',{followedHealer:null,destination:null}),false);
 c.route=[{x:3,y:4}];c.destination={campaignId:'eastVillage'};
 a.equal(fight(c).healerBattleSpent,undefined);
 vm.runInNewContext(parse,Object.assign(c,{paused:{id:'healer'}}));a.equal(c.pausedHealerBattleSpent,false);
 a.match(h,/else if\(!calmFishingApproach&&weight>0&&firstPack===2&&!calmHealerApproach/);
 a.match(h,/else if\(!calmFishingApproach&&weight>0&&!calmHealerApproach&&encounter/);
 a.match(h,/if\(weight>0&&workshopPack\)launchEncounter/);
 a.match(h,/else if\(memoryDue&&ordinaryLane/);
 a.match(h,/battleOwner===roadOwner\?marker:null/);
});
