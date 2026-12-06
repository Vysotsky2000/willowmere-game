import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';

const require = createRequire(import.meta.url);
const packs = require('../combat/rat-pack.js');
const html = readFileSync(new URL('../combat/index.html', import.meta.url), 'utf8');
const script = Array.from(html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g), m => m[1]).find(s => s.includes('M.FOES={'));

function harness({bow = false, hp = 4, size = 3, id = 'rat', source = 'roam', testKit = false} = {}) {
  let now = 1000;
  const elements = new Map(), listeners = new Map(), waits = [];
  const incorrect = {dataset: {combatAnswer: '13'}, disabled: false};
  const document = {hidden: false, addEventListener(name, fn) { listeners.set(name, fn); }};
  const counts = {victories: 0, defeats: 0};
  const seenChoices = [];
  const M = {
    s: {weapon: 0, armor: 0, hp, maxHp: hp, feats: [], xp: 0, testKit},
    WEAPONS: [{damage: 1}], ARMOR: [{guard: 0}], accessoryGuard: () => 0,
    close() {}, hearts() {}, hud() {}, save() {}, esc: s => s, frac: n => n,
    equippedWeaponName: () => bow ? 'Field shortbow' : 'Wooden sword',
    answerButtons(correct, attr, choices) { seenChoices.push(choices); return ''; },
    shuffled: values => values.slice().reverse(), dice: () => 2,
    gainXP(amount) { this.s.xp += amount; },
    wait() { return new Promise(resolve => waits.push(resolve)); },
    $(id) {
      if (!elements.has(id)) elements.set(id, {
        dataset: {}, style: {}, classList: {add() {}, remove() {}}, insertAdjacentHTML() {},
        querySelector() { return {}; }, querySelectorAll() { return [incorrect]; }
      });
      return elements.get(id);
    }
  };
  const window = {MQ: M, WillowmereRatPack: packs, WillowmereAlchemy: require('../assets/alchemy.js'),
    WillowmereLegacyEncounters: {...require('../combat/legacy-encounters.js'), askShield: async () => M.battle.lastAnswerCorrect ? 'blocked' : 'wrong'},
    WillowmereInventory: {
    wornId: () => bow ? 'shortbow' : 'legacy-weapon-0',
    itemById: require('../assets/willowmere-inventory.js').itemById, evasionBonus: () => 0
  }};
  vm.runInNewContext(script, {window, document, performance: {now: () => now}, clearTimeout() {}, setTimeout() {}});
  M.victory = () => { M.battleDone = true; counts.victories++; };
  M.defeat = () => { M.battleDone = true; counts.defeats++; };
  M.startBattle(id, source, size);
  return {
    M, counts, incorrect, seenChoices,
    async settle() {
      await new Promise(setImmediate);
      while (waits.length) { waits.shift()(); await new Promise(setImmediate); }
    },
    advance(ms) { now += ms; },
    show(visible) { document.hidden = !visible; listeners.get('visibilitychange')(); }
  };
}

test('Only an explicitly selected ordinary roaming pair, trio or four starts a pack', () => {
  for (const options of [{size: 1}, {size: 5}, {size: '3'}, {id: 'cellar-rats'}, {id: 'rat-duke'}, {source: 'healer-ambush'}, {source: 'cat'}, {testKit: true}]) {
    assert.equal(harness(options).M.battle.pack, undefined);
  }
  for (const size of [2, 3, 4]) {
    const {M} = harness({size});
    assert.equal(M.battle.pack.members.length, size);
    assert.equal(M.battle.hp, M.battle.enemy.hp);
    assert.equal(M.FOES.rat.hp, 4);
  }
});

test('A sword earns range on a far target; practice mistakes are free and cannot farm XP', async () => {
  const h = harness(), {M} = h, p = M.battle.pack;
  M.aimRat('lurker');
  assert.match(packs.hint(p), /Sword too short/);
  const far = packs.target(p), initialHP = far.hp, answer = M.battle.answer;
  h.advance(60000);
  M.answerCombat(13);
  assert.equal(M.battle.answer, answer);
  assert.equal(M.s.hp, 4);
  assert.equal(M.s.xp, 0);
  assert.equal(h.incorrect.disabled, true);
  M.answerCombat(answer);
  M.aimRat('runner');       // An in-flight action keeps its target.
  M.answerCombat(answer);  // Double tap on the same number.
  assert.equal(M.s.xp, 1);
  assert.equal(far.hp, initialHP);
  assert.equal(far.lane, 'near');
  assert.equal(p.targetId, 'lurker');
  await h.settle();
  assert.equal(p.practice, false);
  M.answerCombat(M.battle.answer);
  await h.settle();
  assert.equal(far.hp, initialHP - 1);
  assert.equal(M.s.hp, 4);
});

test('A bow reaches the far lane without moving the target or granting equipment', async () => {
  const h = harness({bow: true}), {M} = h, p = M.battle.pack;
  M.aimRat('lurker');
  const far = packs.target(p);
  assert.match(packs.hint(p), /shoot Lurker/);
  M.answerCombat(M.battle.answer);
  await h.settle();
  assert.equal(far.lane, 'far');
  assert.equal(far.hp, far.maxHp - 1);
  assert.equal(p.members.find(r => r.id === 'runner').lane, 'near');
  assert.equal(M.s.weapon, 0);
});

test('Rush time uses visible question time and both practice and untimed preserve the interrupt', async () => {
  for (const path of ['quick', 'background', 'late', 'untimed']) {
    const h = harness({size: 2}), {M} = h, p = M.battle.pack;
    h.advance(60000);
    M.answerCombat(M.battle.answer);
    await h.settle();
    assert.equal(p.members[0].hp, 1); // First rush, regardless of reading time.
    assert.equal(p.chargeId, 'runner');
    M.aimRat('runner');
    if (path === 'background') {
      h.advance(5000); h.show(false); h.advance(60000);
      const xp = M.s.xp;
      M.answerCombat(M.battle.answer);
      assert.equal(M.s.xp, xp);
      h.show(true); h.advance(1000);
    }
    if (path === 'late' || path === 'untimed') h.advance(packs.WINDOW_MS + 1);
    if (path === 'untimed') M.setRatUntimed(true);
    const hint = packs.hint(p, 1000 + 60000 + (path === 'background' ? 66000 : path === 'quick' ? 0 : packs.WINDOW_MS + 1));
    assert.match(hint, path === 'late' ? /strike/ : /stop/);
    M.answerCombat(M.battle.answer);
    await h.settle();
    assert.equal(p.members[1].hp, path === 'late' ? 2 : 1, path);
    assert.equal(M.s.hp, 4);
  }
});

test('Incorrect live answers counter once; a slow sword can win a trio with the original HP intact', async () => {
  const loss = harness({hp: 1}), m = loss.M;
  m.answerCombat(m.battle.answer);
  await loss.settle();
  m.answerCombat(-1);
  m.answerCombat(-1);
  await loss.settle();
  assert.equal(m.s.hp, 0);
  assert.equal(loss.counts.defeats, 1);
  assert.equal(loss.counts.victories, 0);
  assert.equal(m.s.xp, 1);

  const win = harness(), {M} = win;
  let turns = 0;
  while (!M.battleDone && turns < 12) {
    win.advance(60000);
    M.answerCombat(M.battle.answer);
    M.answerCombat(M.battle.answer);
    await win.settle();
    turns++;
  }
  M.answerCombat(M.battle.answer);
  await win.settle();
  assert.equal(win.counts.victories, 1);
  assert.equal(win.counts.defeats, 0);
  assert.equal(M.s.xp, turns);
  assert.equal(M.s.hp, 4);
  assert.equal(M.battle.hp, 0);
  assert.ok(M.battle.pack.members.every(r => r.hp === 0));
});

test('Enemy families keep one table, favor upper factors, and preserve distinct arithmetic formats', () => {
  for (const [id,table,missing] of [
    ['rat',6,false], ['cellar-rats',6,false], ['rat-duke',6,false],
    ['crow',4,true], ['slime',5,false], ['beetle',7,false], ['veilmoth',8,true],
    ['briar-revenant',9,false], ['candlegrin',9,true], ['cottage-wisp',7,true],
    ['cursed-hairball',8,false]
  ]) {
    const {M} = harness({id});
    M.battle.tableBag = null;
    M.battle.lastTableMultiplier = null;
    const facts = Array.from({length:12},()=>M.creatureQuestion(id));
    for(const [i,q] of facts.entries()){
      const [a,b]=q.fact;
      assert.equal(a,table,id);
      assert.equal(q.kind,missing?'Missing factor':'Multiplication',id);
      assert.equal(q.answer,missing?b:a*b,id);
      assert.equal(q.hint,table+' times table',id);
      assert(b>=(i%6<4?6:4)&&b<=9,id);
      if(i)assert.notEqual(b,facts[i-1].fact[1],id);
    }
    for(const start of [0,6])assert.equal(new Set(facts.slice(start,start+6).map(q=>q.fact[1])).size,6,id);
  }
  const {M}=harness({id:'hound'});
  assert.match(M.creatureQuestion('hound').kind,/^(Addition|Subtraction)$/);
});

test('Ordinary roaming singles and packs both start on the same rat table',()=>{
  for(const size of [1,2,3]){
    const {M}=harness({size});
    assert.equal(M.battle.badgeFact[0],6);
    assert(M.battle.badgeFact[1]>=6);
  }
});

test('Fallback products do not dip below 4 × 3',()=>{
  const {M}=harness({id:'goblin'});
  M.dice=()=>1;
  const q=M.creatureQuestion('goblin');
  assert.equal(q.answer,12);
  assert.equal(q.question,'3 × 4 = ?');
});

test('Returning road rats mix sixes with carry and borrow; the starting battle still teaches sixes',()=>{
  const {M}=harness();
  const starter=Array.from({length:5},()=>M.creatureQuestion('rat'));
  assert(starter.every(q=>q.kind==='Multiplication'&&q.fact[0]===6));
  M.s.roamWins=1;
  const rounds=Array.from({length:5},()=>M.creatureQuestion('rat'));
  assert.deepEqual(rounds.map(q=>q.kind),['Multiplication','Addition','Multiplication','Subtraction','Multiplication']);
  assert(rounds.every(q=>q.fact?q.fact[0]===6:q.fact===undefined));
});

test('Hound strikes keep carrying and borrowing; cottage Bellwraith strikes keep carrying',()=>{
  for(const dice of [()=>1,n=>n,n=>Math.ceil(n/2)]) {
    const {M}=harness({id:'hound'});
    M.dice=dice; M.battle.houndMathTurn=0;
    const add=M.creatureQuestion('hound'),sub=M.creatureQuestion('hound');
    M.battle={id:'bellwraith',source:'cottage'};
    for(const q of [add,sub,M.creatureQuestion('bellwraith')]){
      const [a,b]=q.question.match(/\d+/g).map(Number);
      assert(a>=10&&b>=10);
      if(q===sub){assert(a%10<b%10);assert.equal(q.answer,a-b);}
      else{assert(a%10+b%10>=10);assert.equal(q.answer,a+b);}
    }
  }
});

test('A telegraphed rush gets one simple question across aim and pace changes; clear openings keep family math',async()=>{
 const h=harness({size:2}),{M}=h;
 const panel=M.$('combat-question');
 assert.match(panel.innerHTML,/6 ×/,'untimed practice');
 M.answerCombat(M.battle.answer);await h.settle();
 assert.equal(M.battle.pack.chargeId,'runner');
 const markup=panel.innerHTML;
 const [,a,b]=markup.match(/>(\d{2}) − ([1-9]) = \?</);
 assert(Number(a)%10>=Number(b));assert.equal(M.battle.answer,Number(a)-Number(b));
 M.setRatUntimed(true);M.aimRat('runner');M.setRatUntimed(false);
 assert.equal(panel.innerHTML,markup);
 M.battle.hunt={id:'sixes',guided:true};
 M.answerCombat(M.battle.answer);await h.settle();
 assert.equal(M.battle.huntSix,undefined);
 assert.equal(M.battle.pack.chargeId,null);
 assert.match(panel.innerHTML,/6 ×/);
 M.answerCombat(M.battle.answer);await h.settle();
 assert.equal(M.battle.huntSix,true);
});

test('Ordinary Dusk Crow distractors are near the missing factor and not obvious throwaways',()=>{
  const {M,seenChoices}=harness({id:'crow'});
  for(let i=0;i<12;i++){
    const answer=M.battle.answer, choices=Array.from(seenChoices.at(-1) || []);
    assert.equal(choices.length,3);
    assert.equal(new Set(choices).size,3);
    assert(choices.includes(answer));
    assert(choices.every(value=>value>=3&&Math.abs(value-answer)<=2));
    M.combatQuestion();
  }
});

test('Switching off a rat rush timer pauses its budget until the player switches it back on', async () => {
  const h = harness({size: 2}), {M} = h, pack = M.battle.pack;
  M.answerCombat(M.battle.answer);
  await h.settle();
  M.aimRat('runner');
  assert.equal(pack.chargeId, 'runner');
  h.advance(1800);
  M.setRatUntimed(true);
  h.advance(4000);
  h.show(false);
  h.advance(12000);
  h.show(true);
  h.advance(5000);
  M.setRatUntimed(false);
  assert.equal(packs.remaining(pack, 23800), packs.WINDOW_MS - 1800);
  assert.equal(packs.elapsed(pack, 23800), 10800, 'pace must not change response speed accounting');
  assert.match(packs.hint(pack, 23800), /stop Runner/);
  h.advance(3200);
  M.answerCombat(M.battle.answer);
  await h.settle();
  assert.equal(pack.members[1].hp, 1, 'correct answer still interrupts the rush');
  assert.equal(packs.remaining(pack, 27000), packs.WINDOW_MS, 'the next round gets its own budget');
});


test('an actual missed pack defense spends Barkskin once and reduces the hit',async()=>{
  const h=harness({hp:7,size:2}),{M}=h;
  M.s.alchemy={barkskin:true};
  M.battle.lastAnswerCorrect=false;
  const first=M.enemyStrike();
  await h.settle();await first;
  assert.equal(M.s.hp,7);
  assert.equal(M.s.alchemy.barkskin,undefined);
  M.battle.lastAnswerCorrect=false;
  const second=M.enemyStrike();
  await h.settle();await second;
  assert.equal(M.s.hp,6);
});
