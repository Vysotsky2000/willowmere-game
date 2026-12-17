import test from 'node:test';
import assert from 'node:assert/strict';
import I from '../assets/willowmere-inventory.js';
import L from '../village-2d/letters.js';
import P from '../badges/progress.js';
import search from '../village-2d/hidden-search.js';
import {collection, togglePin, describeHero, detail, art, badgeView, findsView} from '../assets/collection-view.mjs';

const view = s => collection(s,I,L,P);
const pin = (s,kind,id) => togglePin(s,kind,id,I,L,P);
const reload = s => JSON.parse(JSON.stringify(s));

test('fresh collection only shows owned basics; browsing and invalid pins are read-only',()=>{
  const s={xp:0,level:1,inventory:{lockpickTools:false}};
  const before=reload(s);
  assert.deepEqual(view(s).gear.map(i=>i.name),['Wooden sword','Travel clothes']);
  for(const group of ['finds','letters','badges'])assert.deepEqual(view(s)[group],[]);
  for(const [kind,id] of [['gear','worn-iron'],['badge','riddlekeeper'],['letter','searchAldenNote'],['gear','tester-sword']])assert.equal(pin(s,kind,id),false);
  assert.deepEqual(s,before);
});

test('originals, field copies, shelf choices and consumed finds retain their separate meanings',()=>{
  const s={gold:12,xp:0,inventory:{riverPerch:true},story:{custom:'preserved'}};
  assert(search.award(s,'western-verge',true,()=>0));
  assert(search.award(s,'library-lane',true,()=>1));
  assert.equal(search.award(s,'western-verge',true,()=>1),null);
  const before=reload(s);
  assert.deepEqual(view(s).letters.map(x=>x.state),['Original letter','Field copy']);
  assert.equal(view(s).finds.some(x=>x.id==='searchAldenNote'),false);
  assert.equal(pin(s,'find','riverPerch'),true);
  assert.equal(pin(s,'letter','searchLibraryNote'),true);
  const c=view(reload(s));
  assert.equal(c.shelf.letter.margin,L.describe(s,I.KEEPSAKES)[1].margin);
  assert.equal(s.inventory.searchLibraryNote,undefined);
  assert.equal(c.shelf.item.name,'River perch');
  const {collectionPins,...rest}=s;assert.deepEqual(rest,before);
  I.changePerch(s,-1);assert.equal(view(s).shelf.item,undefined);
  assert.equal(pin(s,'find','riverPerch'),false);
  assert(pin(s,'gear','legacy-torso-0'));assert(pin(s,'gear','legacy-torso-0'));
  assert.equal(view(s).shelf.item,undefined);
});

test('the showcase reads and changes the existing favorite, acknowledges one badge and never grants one',()=>{
  const s={xp:17,gold:11,story:{healerCatFreed:true,sluiceWardenDefeated:true},inventory:{sluiceSeal:true}};
  P.sync(s);P.pin(s,'mill-gatekeeper');
  assert.equal(view(s).shelf.badge.id,'mill-gatekeeper');
  assert.match(badgeView(view(s),true),/Story.*Friend of Moth.*Battle.*Mill Gatekeeper/);
  assert(pin(s,'badge','friend-of-moth'));
  assert.equal(s.millGatekeeperBadge.pinned,false);assert.equal(s.badgeBook.pinned,'friend-of-moth');
  assert.equal(s.collectionPins,undefined);assert.equal(s.xp,17);assert.equal(s.gold,11);
  assert.deepEqual(view(s).badges.map(x=>x.state),['New badge','New badge']);
  P.reveal(s,'friend-of-moth');assert.deepEqual(view(reload(s)).badges.map(x=>x.state),['Earned','New badge']);
  assert(pin(s,'badge','friend-of-moth'));assert.equal(P.describe(s).pinned,null);
});

test('hero card retains surplus XP, pending rolls, zero ranks and separate equipment bonuses',()=>{
  const defaults={Climb:2,Swim:1,Ride:1,'Open Lock':0,Spot:1,Hide:0};
  const s={level:2,xp:141,skills:{Climb:0,Spot:3},shopOwned:{'whisper-ring':true}};
  I.equip(s,'whisper-ring');const h=describeHero(s,defaults);
  assert.deepEqual([h.level,h.xp,h.target,h.ready,h.pending],[2,141,130,true,false]);
  assert.deepEqual(h.skills.map(x=>x.rank),[0,1,1,0,3,0,0]);
  assert.equal(h.skills.find(k=>k.name==='Alchemy').bonus,null);
  assert.equal(I.skillBonus(s,'Spot'),1);
  assert.equal(describeHero({...s,xp:0,pendingLevel:{roll:5}},defaults).pending,true);
  assert.equal(describeHero({},defaults).target,100);
});

test('all earned badges have artwork, optional unknown finds keep readable escaped names',()=>{
  for(const b of P.catalog)assert.match(art({...b,kind:'badge'}),b.picture?new RegExp('src="'+b.picture+'"'):/wc-medal/);
  const c=view({inventory:{'<rare>Token':true}});
  assert.match(detail(c.finds[0],c.shelf,false),/&lt;rare&gt;/);
});


test('Swim rank explains the next painted move without changing other skill help', async () => {
  const {describeHero} = await import('../assets/collection-view.mjs');
  const records = rank => describeHero({skills: {Swim: rank}}, {Swim: 1}).skills;
  const swim = rank => records(rank).find(skill => skill.name === 'Swim');
  assert.deepEqual([swim(0).help, swim(1).help, swim(2).help, swim(3).help, swim(4).help], [
    'Clean dive at rank 2.', 'Clean dive at rank 2.',
    'Flip at rank 4 from the deep bank.', 'Flip at rank 4 from the deep bank.',
    'Flip from the deep bank by the garden.'
  ]);
  assert.equal(records(2).find(skill => skill.name === 'Open Lock').help, 'Pick locked doors');
});

test('Pack Letters gives only the next unfiled roadside clue without editing saves',()=>{
  const clues=[
    [{},/Walk right from the healer’s door\. Tap Search\./],
    [{'western-verge':true},/Look for Search at Library lane\./],
    [{'western-verge':true,'library-lane':true},/Look for Search at Riverside reeds\./],
    [{'western-verge':true,'library-lane':true,'riverside-reeds':true},null]
  ];
  for (const [searchFinds,clue] of clues) {
    const s={searchFinds},before=reload(s),c=view(s);
    const letters=findsView(c,true),keepsakes=findsView(c,false);
    assert.match(letters,new RegExp(Object.keys(searchFinds).length+' of 3 roadside letters filed'));
    if(clue) assert.match(letters,clue); else assert.doesNotMatch(letters,/Tap Search\.|Look for Search at/);
    assert.doesNotMatch(keepsakes,/Tap Search\.|Look for Search at/);
    assert.deepEqual(s,before);
  }
});
