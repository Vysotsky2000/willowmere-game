import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import T from '../assets/hero-training.js';
import alden from '../healer/alden-trust.js';
import I from '../assets/willowmere-inventory.js';
import {describeHero} from '../assets/collection-view.mjs';

const store=new Map();
const env={window:{},localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)},sessionStorage:{removeItem(){}}};
vm.runInNewContext(readFileSync(new URL('../profile-saves.js',import.meta.url),'utf8'),env);
const profiles=env.window.WillowmereProfiles;
globalThis.WillowmereProfiles=profiles;
globalThis.WillowmereInventory=I;
function hero(name='Rogue'){
  store.clear();assert(profiles.create(1,'',name));return structuredClone(profiles.readSlot(1));
}
const reload=s=>JSON.parse(JSON.stringify(s));
const level=(s,roll)=>T.start(s,({Rogue:6,Cleric:8,Ranger:8,Fighter:10})[s.className],()=>roll);

test('level 2 changes exactly one of the six real attributes and keeps both a threshold and a flat modifier honest',()=>{
  const s=hero();s.xp=99;
  assert.equal(level(s,4),false);s.xp++;
  assert.deepEqual(T.schedule(s),['Level 1 · Class starting scores','Level 2 · +1 attribute']);
  assert(level(s,4));assert.deepEqual(s.pendingLevel,{die:6,roll:4,con:1,gain:2,training:'alternating'});
  assert.equal(s.xp,0);assert.equal(s.maxHp,6);
  const rows=T.choices(s);assert.equal(rows.length,6);
  assert.deepEqual(rows.map(r=>r.name),['Strength','Dexterity','Constitution','Intelligence','Wisdom','Charisma']);
  assert.deepEqual(rows.filter(r=>['DEX','CON'].includes(r.key)).map(r=>[r.value,r.mod,r.nextMod]),[[15,2,3],[12,1,1]]);
  const same=reload(s);
  assert.equal(level(s,1),false);assert.equal(T.spend(s,2,'vitality'),false);assert.equal(T.spend(s,3,'attribute/DEX'),false);
  assert.deepEqual(s,same);assert(T.spend(s,2,'attribute/DEX'));assert.equal(T.spend(s,2,'attribute/STR'),false);
  delete same.pendingLevel;same.stats.DEX++;same.lastTraining={level:2,kind:'attribute',name:'Dexterity'};assert.deepEqual(s,same);
  assert.equal(T.skillChoices(s).find(r=>r.name==='Open Lock').bonus,6);
});

test('chained thresholds pay the exact old costs and offer one rank, including equipped bonuses and saved extra skills',()=>{
  const s=hero();s.xp=100+130+160+9;s.skills.Diplomacy=2;s.shopOwned={'whisper-ring':true};I.equip(s,'whisper-ring');
  assert(level(s,6));assert(T.spend(s,2,'attribute/WIS'));assert(level(s,6));
  const rows=T.choices(s);assert.equal(T.award(s),'skill');assert.equal(rows.find(r=>r.name==='Spot').bonus,4);
  assert.equal(rows.find(r=>r.name==='Diplomacy').bonus,3);assert(!rows.some(r=>r.id.startsWith('attribute/')));
  assert(T.spend(s,3,'skill/Diplomacy'));assert.equal(s.skills.Diplomacy,3);assert.equal(s.skills.Vitality,undefined);
  assert(level(s,6));assert(T.spend(s,4,'attribute/INT'));assert.equal(s.xp,9);
  assert.equal(level(s,1),false);assert.deepEqual(T.schedule(s),['Level 4 · Attribute · Intelligence +1','Level 5 · +1 skill rank']);
  assert.equal(describeHero(s,profiles.classes.Rogue.skills).skills.find(r=>r.name==='Diplomacy').rank,3);
});

test('each missing old score or skill reads its own class baseline and Constitution changes future rolls only',()=>{
  for(const name of Object.keys(profiles.classes)){
    const s=hero(name);s.stats={CHA:14};s.skills={};
    for(const [key,value] of Object.entries(profiles.classes[name].stats))assert.equal(T.score(s,key),key==='CHA'?14:value);
    for(const row of T.skillChoices(s))assert.equal(row.value,profiles.classes[name].skills[row.name] ?? 0);
  }
  const s=hero('Cleric');s.xp=230;assert(level(s,3));assert.equal(s.pendingLevel.con,1);assert.equal(s.maxHp,5);
  assert(T.spend(s,2,'attribute/CON'));assert.equal(s.maxHp,5);assert.equal(s.stats.CON,14);
  assert(level(s,3));assert.equal(s.pendingLevel.con,2);assert.equal(s.pendingLevel.gain,2);assert.equal(s.maxHp,7);
});

test('an unversioned pending level offers each original award and never rerolls or retrofits a completed level',()=>{
  for(const [id,levelNo,feats] of [['vitality',2,[]],['skill/Swim',2,[]],['combo',3,[]],['combo2',5,['combo']]]){
    let s=hero('Fighter');s.level=levelNo;s.feats=feats.slice();s.hp=11;s.maxHp=15;s.xp=T.target(s);
    s.pendingLevel={die:10,roll:7,con:2,gain:3};
    const unchanged=reload(s);assert.equal(T.award(s),'legacy');assert.equal(level(s,1),false);
    assert.deepEqual(s,unchanged);assert(T.choices(s).some(r=>r.id===id));assert(!T.choices(s).some(r=>r.id==='attribute/STR'));
    s=reload(s);assert(T.spend(s,levelNo,id));assert(!T.spend(s,levelNo,id));assert.deepEqual(s.stats,unchanged.stats);
    assert.equal(s.maxHp,id==='vitality'?19:15);assert.equal(s.hp,id==='vitality'?15:11);
    assert.equal(s.skills.Vitality,undefined);assert.equal(s.skills['Combat Combination'],undefined);
    assert.equal(s.skills.Swim,id==='skill/Swim'?2:1);
    assert.deepEqual(s.feats,id.startsWith('combo')?[...feats,id]:feats);
    assert(level(s,1));assert.equal(T.award(s),(levelNo+1)%2?'skill':'attribute');
  }
  const done=hero();done.level=9;done.xp=0;const before=reload(done);
  T.choices(done);T.schedule(done);T.attributeSheet(done);assert(!level(done,1));assert.deepEqual(done,before);
});

test('optional specialty spends the entire odd skill choice and uses the existing feat and heart effects once',()=>{
  const s=hero('Ranger');s.level=2;s.xp=1000;
  assert(level(s,4));let hp=s.maxHp;assert(T.spend(s,3,'combo'));assert.deepEqual(s.feats,['combo']);
  assert.equal(s.skills['Combat Combination'],1);assert.equal(s.maxHp,hp);assert(!T.spend(s,3,'skill/Spot'));
  assert(level(s,4));assert(!T.spend(s,4,'combo2'));assert(T.spend(s,4,'attribute/STR'));
  assert(level(s,4));assert(T.spend(s,5,'combo2'));assert.deepEqual(s.feats,['combo','combo2']);assert.equal(s.skills['Combat Combination'],2);
  assert(level(s,4));assert(T.spend(s,6,'attribute/CHA'));assert(level(s,4));hp=s.maxHp;
  assert(!T.choices(s).some(r=>r.id.startsWith('combo')));assert(T.spend(s,7,'vitality'));
  assert.equal(s.skills.Vitality,1);assert.equal(s.maxHp,hp+4);assert(!T.spend(s,7,'vitality'));
  assert.equal(T.skillChoices(s).some(r=>r.name==='Vitality'||r.name==='Combat Combination'),false);
});

test('the combat loader keeps a high-level earned score and rolled HP on both sides of the pending choice',()=>{
  const s=hero('Fighter');s.level=1000;s.xp=T.target(s);s.maxHp=4000;s.hp=3990;
  s.stats.CON=110;s.skills.Climb=1007;s.lastTraining={level:1000,kind:'attribute',name:'Constitution'};
  assert(level(s,10));assert.equal(s.level,1001);assert.equal(s.maxHp,4015);
  const page=readFileSync(new URL('../combat/index.html',import.meta.url),'utf8');
  const scope={M:{KEY:'slot',WEAPONS:[{}]},localStorage:{getItem:()=>JSON.stringify(s)}};
  vm.runInNewContext(page.slice(page.indexOf('M.CLASSES={'),page.indexOf('M.s=M.load();')),scope);
  function saved(){const v=scope.M.load();return [v.level,v.maxHp,v.hp,v.stats.CON,v.skills.Climb,!!v.pendingLevel];}
  assert.deepEqual(saved(),[1001,4015,4005,110,1007,true]);
  assert(T.spend(s,1001,'skill/Climb'));assert.deepEqual(saved(),[1001,4015,4005,110,1008,false]);
});

test('Strength and Wisdom feed their own skills and Charisma changes Alden’s actual bedside roll',()=>{
  for(const [stat,affected] of [['STR',['Climb','Swim']],['WIS',['Spot']]]){
    const s=hero();s.xp=100;assert(level(s,3));
    const before=T.skillChoices(s);assert(T.spend(s,2,'attribute/'+stat));
    const after=T.skillChoices(s);
    for(let i=0;i<before.length;i++)assert.equal(after[i].bonus-before[i].bonus,affected.includes(before[i].name)?1:0);
  }
  const s=hero();s.stats.CHA=13;s.xp=100;assert(level(s,3));
  assert.equal(alden.answer(reload(s),1,()=>.35).total,11);
  assert(T.spend(s,2,'attribute/CHA'));const result=alden.answer(s,1,()=>.35);
  assert.equal(result.status,'success');assert.equal(result.total,12);assert.equal(s.xp,3);
});

test('Alchemy is an unmodified rank-zero skill that spends one skill award per rank and caps at two',()=>{
  let s=hero();
  const alchemy=()=>T.skillChoices(s).find(row=>row.name==='Alchemy');
  assert.equal(alchemy().value,0);
  assert.equal(alchemy().bonus,null);
  for(const [rank,level] of [[1,3],[2,5]]){
    s.level=level;s.pendingLevel={training:'alternating'};
    assert.match(T.choices(s).find(row=>row.id==='skill/Alchemy').help,rank===1?/Mending/:/Frostward/);
    assert(T.spend(s,level,'skill/Alchemy'));
    assert.equal(s.skills.Alchemy,rank);
    assert(!T.spend(s,level,'skill/Alchemy'));
    s=reload(s);
  }
  assert.equal(alchemy().value,2);
  s.level=7;s.pendingLevel={training:'alternating'};
  assert(!T.choices(s).some(row=>row.id==='skill/Alchemy'));
  assert(!T.spend(s,7,'skill/Alchemy'));
  assert(s.pendingLevel);
});
