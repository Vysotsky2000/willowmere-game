import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const html=readFileSync(new URL('../village-2d/index.html',import.meta.url),'utf8');
const excerpt=(a,b)=>{
 const first=html.indexOf(a),last=html.indexOf(b,first+a.length);
 assert(first>=0&&last>first);
 return html.slice(first,last);
};
const markers=excerpt('const naturalRoad=','clearPausedCampaignRoad();\n      route=[];destination=null;resumeStableButton');
const routeAllowance=html.match(/const calmSketchApproach=([^;]+);/)[1];
const outgoing=html.match(/const sketchBattleSpent=fromSketch&&\(([^]+?)\);/)[0];
function marker(params={}){
 const context={saveKey:'a',route:[{}],destination:{campaignId:'garrick-cottage'},sketchRoadId:'garrick-cottage',fishingRoadId:'fish',stableRoadId:'stable',pacing:{starterRat:()=>false},readProgress:()=>({}),forcedFoe:undefined,workshopPack:false,hunt:null,memoryAmbush:false,...params};
 return runInNewContext(markers+';campaignRoad',context);
}
test('Garrick’s guided trip spends only one ordinary fight',()=>{
 assert.equal(marker().sketchBattleSpent,true);
 assert.equal(marker({memoryAmbush:true}).sketchBattleSpent,undefined);
 assert.equal(marker({memoryAmbush:'surprise'}).sketchBattleSpent,undefined);
 assert.equal(marker({workshopPack:true}).id,'alchemistWorkshop');
 assert.equal(marker({hunt:{id:'hunt'}}).sketchBattleSpent,undefined);
 assert.equal(marker({destination:{campaignId:'garrick-cottage',battleSpent:true},memoryAmbush:true}).sketchBattleSpent,true);
 assert.equal(marker({destination:null,route:[]}),null);
 assert.equal(marker({destination:{campaignId:'eastVillage'}}).sketchBattleSpent,undefined);
});
test('same guided leg keeps the allowance after reload without touching unrelated routes',()=>{
 const ctx={fromSketch:true,pausedCampaignRoad:'garrick-cottage',pausedSketchBattleSpent:true,sketchRoadId:'garrick-cottage',destination:null};
 assert.equal(runInNewContext(outgoing+';sketchBattleSpent',ctx),true);
 assert.equal(runInNewContext(outgoing+';sketchBattleSpent',{...ctx,fromSketch:false}),false);
 assert.equal(runInNewContext(routeAllowance,{followedSketch:null,destination:null}),false);
 assert.equal(runInNewContext(routeAllowance,{followedSketch:{battleSpent:false},destination:{}}),false);
 assert.equal(runInNewContext(routeAllowance,{followedSketch:{battleSpent:true},destination:{}}),true);
 assert.match(html,/pausedSketchBattleSpent=paused.id===sketchRoadId&&paused.battleSpent===true/);
 assert.match(html,/id===sketchRoadId&&saved.campaignRoad\?\.sketchBattleSpent===true/);
 assert.match(html,/id===sketchRoadId\|\|id===fishingRoadId&&destination.optionalFishing===true/);
 assert.match(html,/else if\(memoryDue[^]+?else if\(!calmFishingApproach[^;\n]*&&!calmSketchApproach/);
});

