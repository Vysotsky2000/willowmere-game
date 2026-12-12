import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);

const html=readFileSync(new URL('../forest-cottage/index.html',import.meta.url),'utf8');
const village=readFileSync(new URL('../village-2d/index.html',import.meta.url),'utf8');
const combat=readFileSync(new URL('../combat/index.html',import.meta.url),'utf8');
const campaign=require('../village-campaign.js');
const layout=require('../forest-cottage/cottage-geometry.js');

test('interior HTML parses and requires the outfitter chapter while preserving old visitors',()=>{
 const scripts=[...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)].map(match=>match[1]).filter(Boolean);
 for(const script of scripts)assert.doesNotThrow(()=>new vm.Script(script));
 assert.match(html,/!window\.WillowmereCampaign\.canEnter\(read\(\),'forestCottage'\)/);
 assert.equal(campaign.canEnter({story:{outfitterQuestComplete:true}},'forestCottage'),true);
 assert.equal(campaign.canEnter({story:{cottageClockSet:true}},'forestCottage'),true);
 assert.equal(campaign.canEnter({story:{}},'forestCottage'),false);
 assert.match(html,/location\.replace\('\/village-2d\/'\)/);
 assert.match(html,/window\.WillowmereProfiles\.saveKey\(\)/);
 assert.match(html,/cottageShadeDefeated/);
 assert.match(html,/cottageComplete/);
});

test('forest cottage exists in the existing overworld and is gated by chapter completion',()=>{
 assert.match(village,/\{id:'forestCottage',name:'The Bellkeeper’s Cottage'/);
 assert.match(village,/if\(b\.id==='forestCottage'\)\{enterForestCottage\(\);return;\}/);
 assert.match(village,/if\(!campaign\.canEnter\(s,'forestCottage'\)\)/);
 assert.match(village,/location\.assign\('\/forest-cottage\/'\)/);
 assert.match(village,/site\.id==='spot'&&s\.inventory\.bellkeeperCharm\?1:0/);
 assert.match(village,/frame,height:49\.6/,'overworld character must stay exactly 49.6 units');
});

test('walkable room and short furniture footprints are independent of silhouette overlays',()=>{
 const indoor=require('../indoor-geometry.js').create(layout);
 for(const [name,x,y] of [['entry',510,1370],['center',520,820],['workbench approach',286,494],['clock approach',494,442],['mirror approach',676,468],['blue bell approach',208,1222]])
  assert.equal(indoor.walkable(x,y),true,name+' is accessible');
 for(const [name,x,y] of [['workbench',240,448],['clock',493,408],['blue table',170,1250],['outside',1000,1400]])
  assert.equal(indoor.walkable(x,y),false,name+' cannot be walked over');
 assert.ok(layout.cutouts.some(c=>c.id==='rocking-chair'));
 assert.ok(layout.cutouts.some(c=>c.id==='blue-handbell-table'));
});

test('quest saves one-time rewards and uses math checks and typed illustrated dialogue',()=>{
 assert.match(html,/function skill\(which,onSuccess,onFail\)/);
 assert.match(html,/WillowmereSkillChallenge\.open\(/);
 assert.match(html,/cottageJournalRead=true/);
 assert.match(html,/cottageClockSet=true/);
 assert.match(html,/cottageMirrorHeard=true/);
 assert.match(html,/cottageBellTuned=true/);
 assert.match(html,/if\(!s\.story\.cottageComplete\)/);
 assert.match(html,/s\.inventory\.bellkeeperCharm=true/);
 assert.match(html,/s\.xp=\(Number\(s\.xp\)\|\|0\)\+12/);
 assert.match(html,/s\.gold=\(Number\(s\.gold\)\|\|0\)\+8/);
 assert.match(html,/speech\.textContent=line\.slice\(0,i\)/);
});

test('Bellwraith uses indoor battle background and returns victory to correct interior',()=>{
 assert.match(combat,/bellwraith:\{name:"The Bellwraith"/);
 assert.match(combat,/image\('bellwraith','\/forest-cottage\/bellwraith-v1\.svg'\)/);
 assert.match(combat,/html\.cottage-encounter \.battle:not\(\.hidden\)/);
 assert.match(combat,/if\(cottageFoe==='bellwraith'\)M\.s\.story\.cottageShadeDefeated=true/);
 assert.match(combat,/encounterOutcome==='victory'&&cottageOrigin/);
 assert.match(combat,/location\.replace\('\/forest-cottage\/'\)/);
 assert.match(html,/sessionStorage\.setItem\('willowmere-cottage-combat','1'\)/);
});

test('the cottage keeps short next actions visible in the HUD without changing quest transitions',()=>{
 assert.match(html,/<div class="top"><p id="hint" class="objective" role="status"/);
 assert.doesNotMatch(html,/id="hint" class="screen-reader-only"/);
 for(const hint of ['Read the journal on the workbench.','Examine the stopped clock.','Lift the mirror cloth.',
   'Examine the blue handbell by the door.','Ring the blue handbell again.','Talk to Ilya Thorn.',
   'Take Ilya’s bell to the Workshop.'])assert(html.includes(hint),hint);
 assert.match(html,/if\(hint.textContent!==nextHint\)hint.textContent=nextHint/);
});

test('Ilya only unlocks the Workshop and awards the bell after a successful save',()=>{
 let allowed=false,screen,attempts=0;
 let stored={story:{cottageShadeDefeated:true},inventory:{},xp:57,gold:19,level:6};
 const openDialog=(title,text,choices)=>{screen={title,text,choices};};
 const context={window:{WillowmereLoot:{FIXED:{bellkeeper:'whisper-ring'},award(s,id){s.inventory.ring=id;return true;}}},
  read:()=>structuredClone(stored),save(s){attempts++;if(!allowed)return false;stored=structuredClone(s);return true;},
  openDialog,art:{},showForestMemory(){},leave(){throw Error('test must not navigate');}};
 const start=html.indexOf('function keeperTalk()'),end=html.indexOf('function battle()',start);
 assert(start>=0&&end>start);
 vm.createContext(context);
 vm.runInContext(html.slice(start,end),context);
 assert.equal(campaign.canEnter(stored,'alchemistWorkshop'),false);
 context.keeperTalk();
 assert.equal(screen.title,'Could not save your reward');
 assert.deepEqual(Array.from(screen.choices,c=>c.label),['Try saving again','Step away']);
 assert.doesNotMatch(screen.text,/\+12 XP|Listening Bell/);
 screen.choices[0].act();
 assert.equal(attempts,2);assert.equal(stored.xp,57);assert.equal(stored.gold,19);
 assert.equal(stored.inventory.bellkeeperCharm,undefined);
 allowed=true;screen.choices[0].act();
 assert.match(screen.text,/\+12 XP/);
 assert.equal(stored.xp,69);assert.equal(stored.gold,27);
 assert.equal(stored.inventory.bellkeeperCharm,true);
 assert.equal(campaign.canEnter(stored,'alchemistWorkshop'),true);
 context.keeperTalk();
 assert.equal(attempts,3);
 assert.equal(stored.xp,69);assert.equal(stored.gold,27);
});
