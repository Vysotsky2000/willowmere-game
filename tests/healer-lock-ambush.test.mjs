import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import campaign from '../village-campaign.js';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const village=read('village-2d/index.html');
const combat=read('combat/index.html');
const hero=()=>({level:1,skills:{'Open Lock':0},inventory:{lockpickTools:true},story:{},xp:0,gold:10,completed:{},answeredSkills:{}});
test('The cottage can be picked at level one without training; only two failed rolls arm a one-time fight',()=>{
 const a=hero(),b=hero();
 assert.equal(campaign.healerLock(a),'check');
 assert.equal(campaign.healerLock({level:99,skills:{'Open Lock':5}}),'tools');
 assert.equal(campaign.healerLockResult(a,undefined),null);
 assert.equal(campaign.healerLockResult(a,false).bonus,1);
 assert.deepEqual(campaign.healerLockResult(a,false),{bonus:2,failures:2,ambush:'pending'});
 const reload=JSON.parse(JSON.stringify(a));
 assert.equal(campaign.healerLockResult(reload,true),null);
 assert.equal(campaign.healerLockResult(reload,false),null);
 assert.equal(campaign.healerLockProgress(b).failures,0);
 assert.equal(campaign.settleHealerAmbush(reload),true);
 assert.equal(campaign.settleHealerAmbush(reload),false);
 for(let i=0;i<9;i++)assert.equal(campaign.healerLockResult(reload,false).ambush,'spent');
 assert.equal(campaign.healerLockProgress(reload).bonus,4);
 assert.equal(campaign.healerLockResult(reload,true).bonus,0);
 assert.equal(campaign.canEnter(reload,'healer'),true);
 assert.equal(campaign.canEnter(reload,'tavern'),false);
 assert.equal(campaign.healerLockResult({...b,testKit:true},false).bonus,1);
});
test('Actual village Lock handler saves at dice press, guards duplicate callbacks and resumes the ambush',()=>{
 const a=hero(),b=hero(),calls=[],jobs=[],assignments=[],panels=[];
 let key='a';
 const ctx={
  encounter:{pending:false},encounterRecoveryTimer:0,changingCharacter:false,searchCheck:null,closeSheet(){},hero:{x:440,y:568},saveVillagePosition(){},keepPlace(){},route:[],destination:null,pressed:new Set(),keyDirs:new Set(),joystick:null,
  profiles:{saveKey:()=>key},readProgress:()=>structuredClone(key==='a'?a:b),saveProgress:s=>Object.assign(key==='a'?a:b,s),
  document:{body:{classList:{add(){},remove(){}}}},sessionStorage:{removeItem(){}},setTimeout:fn=>jobs.push(fn),location:{assign:s=>assignments.push(s)},toast(){},campaign,
  window:{addEventListener(){},WillowmereSkillChallenge:{open:q=>calls.push(q)}},skillBonus:()=>0,statNumber:Number,openSheet:s=>panels.push(s),levelReady:()=>false,
  site:{id:'healerDoor',skill:'Open Lock',dc:10,xp:5,gold:0,desc:'Lock',success:'Opened'}
 };
 const between=(a,b)=>{
  const start=village.indexOf(a),end=village.indexOf(b,start);
  assert.ok(start>=0&&end>start,'Missing lock-handler fixture anchor: '+a);
  return village.slice(start,end);
 };
 vm.runInNewContext(between('    let healerLockCheck=null;','    let swimChecking=')+between('    function recordSkillResult(', '    function showBadgeBook('),ctx);
 const start=()=>vm.runInNewContext('startSkillCheck(site)',ctx);
 const no={success:false,roll:1,skillBonus:0,mathBonus:2,total:3};
 start();calls[0].onCancel();calls[0].onRolled(no);assert.equal(a.story.healerLockFailures,undefined);
 start();key='b';calls[1].onRolled(no);calls[1].onComplete(no);assert.equal(b.story.healerLockFailures,undefined);
 key='a';start();assert.equal(calls[2].skillBonus,0);calls[2].onRolled(no);calls[2].onRolled(no);
 assert.equal(a.story.healerLockFailures,1);calls[2].onComplete(no);assert.equal(a.story.healerLockFailures,1);assert.equal(a.xp,1);
 start();assert.equal(calls[3].skillBonus,1);calls[3].onRolled(no);assert.equal(a.story.healerLockAmbush,'pending');assert.equal(jobs.length,0);
 calls[3].onCancel();calls[3].onComplete(no);assert.equal(jobs.length,1);jobs[0]();
 assert.deepEqual(assignments,['/combat/?villageEncounter=rat&healerAmbush=1']);
 assert.equal(ctx.hero.x,438);assert.equal(ctx.hero.y,563);assert.equal(a.xp,1);
 assert.equal(jobs.length,2);jobs[1]();assert.equal(ctx.encounter.pending,false);
 assert.equal(a.story.healerLockAmbush,'pending');
});
test('Both combat resolutions settle before saving, with no ordinary outdoor farming and a door return',()=>{
 for(const method of ['victory','defeat']){
  const body=combat.split('M.'+method+'=function(){')[1].split('M.')[0];
  const offset=combat.indexOf('M.'+method+'=function(){');
  const code=combat.slice(offset,combat.indexOf('\n};',offset));
  assert.ok(body);
  assert.match(code,/b\.source==='healer-ambush'\)window\.WillowmereCampaign\.settleHealerAmbush\(M\.s\)/);
  assert.ok(code.indexOf('settleHealerAmbush')<code.indexOf('M.save()'));
 }
 assert.match(combat,/if\(healerAmbush\)\{[\s\S]{0,290}x:438,y:563[\s\S]{0,160}healer-ambush/);
 assert.match(combat,/var source=healerAmbush\?'healer-ambush':/);
 assert.match(combat,/M\.startBattle\(villageEncounter,source,packSize\)/);
});
