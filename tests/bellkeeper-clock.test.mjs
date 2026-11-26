import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import campaign from '../village-campaign.js';
import movement from '../forest-cottage/cottage-movement.js';

const page=readFileSync(new URL('../forest-cottage/index.html',import.meta.url),'utf8');
const block=(from,to)=>page.slice(page.indexOf(from),page.indexOf(to,page.indexOf(from)));
const handlers=block('function skill(which,','function battle(){');
const hero={story:{outfitterQuestComplete:true,cottageVisited:true},xp:8,gold:48,
 inventory:{libraryRootMap:true},stats:{DEX:8},skills:{'Open Lock':1},
 shopOwned:{'patched-boots':true},shopEquip:{boots:'patched-boots'}};

function roomWith(initial){
 let stored=JSON.stringify(initial),clock,dice=0,writable=true,walked=null;
 const methods={
  art:{},keys:new Set(),route:[],joystick:null,interact:{focus(){}},walkTo:t=>{walked=t;},
  read:()=>JSON.parse(stored),save:state=>{if(!writable)return false;stored=JSON.stringify(state);return true;},
  Math:Object.assign(Object.create(Math),{random:()=>dice}),toast(){},openDialog(){},closeDialog(){},
  window:{WillowmereClockEcho:{open:options=>{clock=options;}},
   WillowmereInventory:{skillBonus:(save,skill)=>{
    assert.equal(skill,'Open Lock');
    assert.equal(save.shopEquip.boots,'patched-boots');
    return 1;
   }}}
 };
 vm.runInNewContext(handlers,methods);
 return {...methods,open(){clock=null;methods.clock();return clock;},
  roll(n){dice=(n-.5)/20;},writable(on){writable=on;},destination:()=>walked};
}

test('The journal opens the clock once; older solved rooms never pay again or overwrite later progress',()=>{
 const room=roomWith(hero);
 assert.equal(room.open(),null);room.mirror();assert.deepEqual(room.read(),hero);
 room.journal();room.journal();assert.equal(room.read().xp,hero.xp+2);assert(room.open());
 for(const flag of ['cottageClockSet','cottageMirrorHeard','cottageBellTuned','cottageShadeDefeated','cottageComplete']){
  const old={...hero,story:{...hero.story,cottageJournalRead:true,[flag]:true}};
  const revisit=roomWith(old);
  assert.equal(campaign.canEnter(old,'forestCottage'),true);
  assert.equal(revisit.open(),null,flag);
  assert.deepEqual(revisit.read(),old);
 }
});

test('Two saved catches survive close and reload; the key keeps DC 10, gear, and the original three XP',()=>{
 const original={...hero,story:{...hero.story,cottageJournalRead:true}};
 let room=roomWith(original),clock=room.open();
 assert.equal(clock.dc,10);assert.equal(clock.skillBonus,1); // DEX −1, Open Lock +1, gear +1.
 const first={catches:1,careful:0,missed:false},second={catches:2,careful:1,missed:false};
 assert.equal(clock.onProgress(second),false,'cannot skip the first catch');
 room.writable(false);assert.equal(clock.onProgress(first),false);room.writable(true);
 assert(clock.onProgress(first));assert(clock.onProgress(second));assert.equal(clock.onTurnKey(),null);
 clock.onClose();room.mirror();assert.equal(room.read().story.cottageMirrorHeard,undefined);
 room=roomWith(room.read());clock=room.open();assert.deepEqual(clock.progress,second);
 assert(clock.onProgress({...second,missed:true}));assert.equal(clock.onProgress(second),false);
 assert.equal(clock.onProgress({catches:3,careful:2,missed:false}),false,'retry keeps the earned accuracy bonus');
 assert(clock.onProgress({catches:3,careful:1,missed:false}));
 room.roll(4);
 const fail=clock.onTurnKey({mathBonus:4});
 assert.deepEqual({...fail},{roll:4,skillBonus:1,mathBonus:4,total:9,success:false});
 assert.equal(room.read().xp,original.xp);assert.equal(room.read().story.cottageClockSet,undefined);
 room.roll(5);
 room.writable(false);assert.equal(clock.onTurnKey({mathBonus:4}),null);
 assert.equal(room.read().xp,original.xp);room.writable(true);
 const pass=clock.onTurnKey({mathBonus:4});
 assert.deepEqual({...pass},{roll:5,skillBonus:1,mathBonus:4,total:10,success:true});
 const paid={...original,story:{...original.story,cottageClockSet:true},xp:original.xp+3};
 assert.deepEqual(room.read(),paid);
 assert.equal(clock.onTurnKey({mathBonus:4}),null);assert.equal(clock.onProgress(second),false);
 assert.deepEqual(room.read(),paid);
 clock.onComplete();
 const destination=room.destination(),path=movement.findPath({x:493,y:442},destination);
 assert.deepEqual(path?.at(-1),destination,'the mirror approach is reachable from the clock');
 const arrival={hero:destination,read:room.read};
 vm.runInNewContext(block('const things=','const atmosphere=')+block('function closest(){','function interactHere(){'),arrival);
 assert.equal(arrival.closest()?.id,'mirror');
 const restored=roomWith(paid);
 assert.equal(restored.open(),null);restored.mirror();
 assert.equal(restored.read().story.cottageMirrorHeard,true);
 assert.equal(restored.read().story.cottageBellTuned,undefined);
 assert.equal(restored.read().xp,paid.xp);assert.deepEqual(restored.read().inventory,original.inventory);
});

test('An unreadable saved clock starts at its first catch and the key reads the hero’s current skill',()=>{
 const room=roomWith({...hero,stats:{DEX:14},skills:{'Open Lock':3},
  story:{...hero.story,cottageJournalRead:true,cottageClockEcho:{catches:7,careful:99,missed:false}}});
 const clock=room.open();
 assert.deepEqual({...clock.progress},{catches:0,careful:0,missed:false});
 assert.equal(clock.skillBonus,6);assert.equal(clock.onTurnKey({mathBonus:999}),null);
 for(let catches=1;catches<=3;catches++)assert(clock.onProgress({catches,careful:catches-1,missed:false}));
 const changed=room.read();changed.skills['Open Lock']=2;room.save(changed);room.roll(1);
 const result=clock.onTurnKey({mathBonus:999});
 assert.deepEqual({...result},{roll:1,skillBonus:5,mathBonus:5,total:11,success:true});
});
