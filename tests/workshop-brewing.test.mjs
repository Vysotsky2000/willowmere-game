import test from 'node:test';
import assert from 'node:assert/strict';
import A from '../assets/alchemy.js';
import C from '../assets/clarity-potion.js';
const saved = () => ({story:{alchemistSearch:{rescued:true}},inventory:{wildMint:true,gardenVegetables:1,chamomile:1},hp:4,maxHp:7});

test('one free guided pour, followed by paid batches which commit once per displayed offer',()=>{
  const s=saved(),before=structuredClone(s),first=A.batch(s,'mending');
  assert.equal(A.batch(s,'clarity'),null);
  assert.equal(A.brew(s,first,first.answer+1),false);
  assert.deepEqual(s,before);
  assert(A.brew(s,first,first.answer));assert.deepEqual(s.inventory,before.inventory);
  const loaded=JSON.parse(JSON.stringify(s));
  assert.equal(A.brew(loaded,first,first.answer),false);
  const offer=A.batch(loaded,'frostward');
  assert(A.brew(loaded,offer,offer.answer));assert.equal(loaded.inventory.wildMint,undefined);
  assert.equal(A.brew(loaded,offer,offer.answer),false);
  const fresh=A.batch(loaded,'frostward');assert.match(A.unavailable(loaded,fresh),/campsite/);
  assert.equal(A.brew(loaded,fresh,fresh.answer),false);
  assert(A.drink(loaded,'frostward'));assert.equal(A.count(loaded,'frostward'),0);
  assert.equal(A.absorb(loaded,0),0);assert(loaded.alchemy.frostward);
  const again=JSON.parse(JSON.stringify(loaded));assert.equal(A.absorb(again,2),1);
  assert.equal(A.absorb(again,2),2);
});

test('old bottles and primed Clarity use the original single-bottle rules, including an abandoned crow',()=>{
  const s=saved();s.alchemy={taught:true,batches:1};
  assert(C.earn(s));
  const offer=A.batch(s,'clarity');assert.equal(offer.answer,12);
  for(const phase of ['bottled','primed']){
    assert.equal(A.brew(s,offer,offer.answer),false,phase);
    assert.equal(s.inventory.chamomile,1);
    if(phase==='bottled')assert(A.drink(s,'clarity'));
  }
  assert(C.encounter(s,'old-battle').aided);
  assert(A.brew(s,offer,offer.answer));
  assert.deepEqual(C.status(s),{bottle:true,primed:false,active:'old-battle'});
  assert.equal(A.count(s,'clarity'),1);
  assert(A.drink(s,'clarity'));
  assert(C.encounter(s,'new-crow').aided);
});

test('full health, a second active ward and replay never consume a dose',()=>{
  const s=saved();
  s.alchemy={taught:true,batches:1,frostward:true,bottles:{mending:2,frostward:2}};
  s.hp=s.maxHp;
  assert.equal(A.drink(s,'mending'),false);assert.equal(A.count(s,'mending'),2);
  assert.equal(A.drink(s,'frostward'),false);assert.equal(A.count(s,'frostward'),2);
  s.hp--;assert(A.drink(s,'mending'));assert.equal(s.hp,s.maxHp);assert.equal(A.count(s,'mending'),1);
  const offer=A.batch(s,'frostward');
  for(const blocked of [{...s,testKit:true},{...s,story:{alchemistWorkshopComplete:true}}]){
    const before=JSON.stringify(blocked);assert.equal(A.batch(blocked,'mending'),null);
    assert.equal(A.brew(blocked,offer,offer.answer),false);assert.equal(JSON.stringify(blocked),before);
  }
  s.testKit=true;assert.equal(A.absorb(s,2),2);
  assert.equal(A.drink(s,'frostward'),false);assert.equal(A.count(s,'frostward'),2);
});

test('Alchemy training makes two Mending and then Frostward bottles for one ingredient without doubling Clarity or the free lesson',()=>{
  const counts=[{mending:1,frostward:1},{mending:2,frostward:1},{mending:2,frostward:2}];
  for(const [rank,expected] of counts.entries()){
    const s=saved();s.skills={Alchemy:rank};
    const lesson=A.batch(s,'mending');
    assert.equal(lesson.bottles,1);assert(A.brew(s,lesson,lesson.answer));
    for(const [id,yieldCount] of Object.entries({...expected,clarity:1})){
      const offer=A.batch(s,id), key=A.recipes[id].need, before=A.count(s,id);
      assert.equal(offer.bottles,yieldCount);
      assert(!A.brew(s,{...offer,bottles:yieldCount+1},offer.answer));
      assert(!A.brew(s,offer,offer.answer+1));
      assert.equal(A.count(s,id),before);
      assert(A.brew(s,offer,offer.answer));
      assert.equal(A.count(s,id),before+yieldCount);
      assert.equal(s.inventory[key],undefined);
      assert(!A.brew(s,offer,offer.answer));
    }
  }
});

test('Antidote requires the trusted herb quest and a paid pour, even before the Mending lesson',()=>{
  const s=saved();
  delete s.inventory.chamomile;
  assert.equal(A.requestAntidote({...s,testKit:true}),false);
  assert.equal(A.requestAntidote({...s,story:{}}),false);
  assert.equal(A.batch(s,'antidote'),null);
  assert(A.requestAntidote(s));
  assert.equal(A.learnAntidote(s),false);
  s.inventory.chamomile=true;
  const herbs=structuredClone(s.inventory);
  assert(A.learnAntidote(s));assert.equal(A.learnAntidote(s),false);
  const offer=A.batch(s,'antidote');
  assert.equal(A.brew(s,offer,offer.answer+1),false);
  assert.deepEqual(s.inventory,herbs);
  assert(A.brew(s,offer,offer.answer));
  assert.equal(A.brew(s,offer,offer.answer),false);
  assert.equal(s.inventory.wildMint,undefined);assert.equal(s.inventory.chamomile,undefined);
  assert.equal(A.count(s,'antidote'),1);
  assert(A.batch(s,'mending').guided);
  assert.equal(A.drink(s,'antidote'),false);
  assert(A.poison(s));assert(!A.poison(s));assert(A.tickPoison(s));
  assert(!A.poison(s));assert.equal(A.poisonTurns(s),A.VENOM_TURNS-1);
  const loaded=JSON.parse(JSON.stringify(s)), bitten=loaded.hp;
  assert(A.drink(loaded,'antidote'));assert.equal(loaded.hp,bitten);
  assert.equal(A.count(loaded,'antidote'),0);assert(!A.tickPoison(loaded));
  assert.equal(A.poisonTurns(loaded),0);
});
