import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import inventory from '../assets/willowmere-inventory.js';
import packs from '../combat/rat-pack.js';
import badges from '../badges/progress.js';
import alchemy from '../assets/alchemy.js';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const combatScript = [...read('combat/index.html').matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)]
  .map(match => match[1]).find(script => script.includes('M.FOES={'));

function hero({equipped = true, owned = true, ...overrides} = {}) {
  const save = {weapon: 0, armor: 0, hp: 8, maxHp: 8, feats: [], xp: 0, roamWins: 7,
    story: {firstBattleLootClaimed: true}, shopOwned: owned ? {'wooden-shield': true} : {},
    equipment: {}, shopEquip: {}, ...overrides};
  if (equipped) inventory.equip(save, 'wooden-shield');
  return save;
}

function selectionModel() {
  const context = vm.createContext({WillowmereInventory: inventory});
  vm.runInContext(read('combat/regular-shields.js'), context);
  return context.WillowmereShields;
}

function element() {
  const events = new Map(), classes = new Set(), descendants = new Map(), children = [];
  return {
    dataset: {}, style: {setProperty(name, value) { this[name] = String(value); }}, disabled: false, textContent: '',
    children, appendChild(child) { children.push(child); }, append(child) {children.push(child);child.parentElement=this;}, replaceChildren() { children.length = 0; },
    classList: {add: (...names) => names.forEach(name => classes.add(name)),
      remove: (...names) => names.forEach(name => classes.delete(name)),
      contains: name => classes.has(name),
      toggle(name, value) { if (value) classes.add(name); else classes.delete(name); }},
    setAttribute(name, value) { this[name] = value; },
    addEventListener(name, fn) { events.set(name, fn); },
    removeEventListener(name) { events.delete(name); },
    fire(name, event) { events.get(name)?.(event); },
    click() { if (!this.disabled) events.get('click')?.(); },
    querySelector(selector) {
      if (!descendants.has(selector)) descendants.set(selector, element());
      return descendants.get(selector);
    },
    querySelectorAll(selector) { return selector === 'i' ? this.querySelector('.pack-pips').children : []; },
    insertAdjacentHTML() {}
  };
}

// Exercise the real incoming-hit controller and shared shield prompt together.
// Only the browser shell and passage of time are supplied by this fixture.
function fight({id = 'rat', source = 'roam', size = 1, roll = .1, motion = false, conRoll = 10,
  save = hero(), damage = 2} = {}) {
  let now = 1000, intervalId = 0, panel = null, markup = '';
  const elements = new Map(), listeners = new Map(), intervals = new Map(), waits = [];
  const stats = {prompts: 0, saves: 0, healthWrites: 0, animations: [], defeats: 0, victories: 0, conRolls:0, receipts:[]};
  let hp = save.hp;
  Object.defineProperty(save, 'hp', {enumerable: true, configurable: true,
    get: () => hp, set: value => { hp = value; stats.healthWrites++; }});
  const host = element();
  Object.defineProperty(host, 'innerHTML', {
    get: () => markup,
    set(value) {
      if (panel) panel.parentNode = null;
      markup = value; panel = null;
      if (!value.includes('legacy-shield')) return;
      stats.prompts++;
      const clock = element(), toggle = element(), track = element();
      track.parentNode = element();
      const buttons = [...value.matchAll(/data-shield-value="(-?\d+)"/g)].map(match => {
        const button = element(); button.dataset.shieldValue = match[1]; return button;
      });
      panel = {...element(), parentNode: host, buttons, clock, toggle,
        querySelector: selector => selector.includes('clock') ? clock : selector.includes('untimed') ? toggle : track,
        querySelectorAll: () => buttons};
    }
  });
  const child=host.querySelector;
  host.querySelector = selector => selector==='.legacy-shield'?panel:child(selector);
  host.querySelectorAll = () => panel?.buttons || [];
  const document = {hidden: false, documentElement: {dataset: {}},
    addEventListener(name, fn) {
      if (!listeners.has(name)) listeners.set(name, new Set());
      listeners.get(name).add(fn);
    },
    removeEventListener(name, fn) { listeners.get(name)?.delete(fn); }};
  const random = Object.create(Math); random.random = () => roll;
  const M = {
    s: save, WEAPONS: inventory.WEAPONS, ARMOR: inventory.ARMOUR,
    accessoryGuard: () => 0, close() {}, hearts() {}, hud() {},
    save() { stats.saves++; }, esc: text => text, frac: value => value,
    equippedWeaponName: () => 'Wooden sword', answerButtons: () => '',
    shuffled: values => [...values], dice: sides => {if(sides!==20)return Math.ceil(sides/2);stats.conRolls++;return conRoll;},
    mod: stat => Math.floor(((save.stats?.[stat]??10)-10)/2),
    loadCombatDice: async () => ({preload(){},present(host,result,config,done){stats.receipts.push(config.outcome);done();}}),
    numberChoices: answer => [answer - 6, answer, answer + 6],
    gainXP(amount) { this.s.xp += amount; },
    wait() { return new Promise(resolve => waits.push(resolve)); },
    $(name) {
      if (name === 'combat-question') return host;
      if (!elements.has(name)) elements.set(name, element());
      return elements.get(name);
    }
  };
  const context = {MQ: M, document, Math: random, performance: {now: () => now},
    WillowmereInventory: inventory, WillowmereRatPack: {...packs,create:(...args)=>packs.create(...args,()=>roll)},
    WillowmereBadgeProgress: badges, WillowmereAlchemy: alchemy,
    matchMedia: () => ({matches: motion}),
    setInterval(fn) { intervals.set(++intervalId, fn); return intervalId; },
    clearInterval: id => intervals.delete(id), setTimeout() {}, clearTimeout() {}};
  context.window = context;
  vm.createContext(context);
  vm.runInContext(read('combat/regular-shields.js'), context);
  vm.runInContext(read('combat/legacy-encounters.js'), context);
  vm.runInContext(combatScript, context);
  const animate = M.animateBattle;
  M.animateBattle = state => { stats.animations.push(state); animate(state); };
  M.victory = () => { M.battleDone = true; stats.victories++; };
  M.defeat = () => { M.battleDone = true; stats.defeats++; };
  M.startBattle(id, source, size);
  M.battle.enemy = {...M.battle.enemy, attack: damage};
  return {
    M, context, stats, host,
    get panel() { return panel; },
    async settle() {
      for (let n = 0; waits.length; n++) {
        assert(n < 30, 'battle reaches its next question without a loop');
        waits.shift()(); await new Promise(setImmediate);
      }
    },
    async strike() { M.answerCombat(-999); M.answerCombat(-999); await this.settle(); },
    async advance(ms) { now += ms; [...intervals.values()].forEach(fn => fn()); await new Promise(setImmediate); },
    visible(visible) {
      document.hidden = !visible;
      [...(listeners.get('visibilitychange') || [])].forEach(fn => fn());
    },
    async answer(correct = true) {
      assert(panel, 'the original incoming strike offers its shield question');
      const buttons = [...panel.buttons];
      // numberChoices above places the actual answer in the middle.
      buttons[correct ? 1 : 0].click();
      buttons[correct ? 0 : 1].click(); // a rapid second tap cannot resolve it again
      await new Promise(setImmediate); await this.settle();
    }
  };
}

test('Only returning, equipped ordinary road and forest families can be selected', () => {
  const model = selectionModel(), save = hero();
  for (const id of ['slime', 'rat', 'beetle', 'crow', 'hound', 'veilmoth', 'briar-revenant'])
    assert.equal(model.eligible({id, source: 'roam'}, save), true, id);
  for (const id of ['bellwraith', 'rat-duke', 'cellar-rats', 'candlegrin', 'ink-wraith',
    'night-witness', 'shadecat', 'moonshade', 'forge-raiders', 'cottage-wisp', 'listener'])
    assert.equal(model.eligible({id, source: 'roam'}, save), false, id);
  const battle = {id: 'rat', source: 'roam'};
  for (const candidate of [hero({equipped: false}), hero({owned: false}), hero({roamWins: 0}),
    hero({roamWins: undefined}), hero({testKit: true})])
    assert.equal(model.eligible(battle, candidate), false);
  for (const source of ['cottage', 'tavern', 'healer', 'healer-ambush', 'cat', 'library', ''])
    assert.equal(model.eligible({...battle, source}, save), false, source);
});

test('One selection per fight chooses half the range and one block without mutating the save', () => {
  const model = selectionModel(), save = hero(), before = JSON.stringify(save);
  let chosen = 0, samples = 0;
  for (let index = 0; index < 100; index++) {
    const battle = {id: 'rat', source: 'roam'};
    const pick = () => { samples++; return index / 100; };
    const selected = model.choose(battle, save, pick);
    chosen += selected ? 1 : 0;
    assert.equal(model.choose(battle, save, () => { throw new Error('Do not reroll a fight'); }), selected);
    assert.equal(model.take(battle, save), selected);
    assert.equal(model.take(battle, save), false, 'an incoming hit consumes the only shield moment');
  }
  assert.equal(chosen, 50); assert.equal(samples, 100);
  assert.equal(JSON.stringify(save), before, 'selection is local to the fight, not a save migration');
  const battle = {id: 'rat', source: 'roam'};
  assert.equal(model.choose(battle, save, () => .1), true);
  inventory.unequip(save, 'shield');
  assert.equal(model.take(battle, save), false, 'ownership cannot substitute for equipped gear');
});

test('A cached inventory without the new shield helper fails closed instead of breaking all battles', () => {
  const oldInventory = {...inventory}; delete oldInventory.hasEquippedShield;
  const context = vm.createContext({WillowmereInventory: oldInventory});
  vm.runInContext(read('combat/regular-shields.js'), context);
  assert.equal(context.WillowmereShields.equipped(hero()), false);
  assert.equal(context.WillowmereShields.choose({id: 'rat', source: 'roam'}, hero(), () => .1), false);
});

test('Correct shared shield answer prevents one real hit, never grants Bellbreaker, and cannot repeat', async () => {
  const h = fight(), {M, stats} = h;
  assert.equal(stats.prompts, 0, 'starting a selected fight does not manufacture an attack');
  await h.strike();
  assert.equal(stats.prompts, 1); assert.equal(M.s.hp, 8);
  assert.equal(h.panel.clock.textContent, '11s remaining');
  assert.match(h.host.innerHTML, />Wooden shield · Block!</);
  await Promise.all([M.enemyStrike(), M.enemyStrike()]);
  assert.equal(stats.prompts, 1, 'duplicate incoming callbacks cannot start another prompt or hit');
  await h.answer();
  assert.equal(M.s.hp, 8); assert.equal(stats.healthWrites, 0);
  assert(stats.animations.includes('hero-block'));
  assert.equal(badges.describe(M.s).items.find(item => item.id === 'bellbreaker').count, 0);
  await h.strike();
  assert.equal(stats.prompts, 1); assert.equal(M.s.hp, 6); assert.equal(stats.healthWrites, 1);
});

test('Garden attackers use the equipped shield and keep their own arithmetic on defense', async () => {
  for (const id of ['briar-husk', 'seedglass-spider']) {
    const h = fight({id, source: 'garden'});
    assert.equal(h.M.battle.regularShieldSelected, true);
    const model = selectionModel();
    assert.equal(model.eligible({id, source: 'roam'}, h.M.s), false);
    assert.equal(model.eligible({id, source: 'garden'}, hero({equipped: false})), false);
    await h.strike();
    assert.equal(h.stats.prompts, 1);
    const equation = h.host.innerHTML.match(/(\d+) ([−×]) (\d+) = \?/);
    assert.ok(equation);
    const [,left,op,right] = equation;
    if (id === 'briar-husk') {
      assert.equal(op, '−'); assert.ok(left % 10 < right % 10);
    } else {
      assert.equal(op, '×'); assert.equal(Number(left), 7);
    }
    await h.answer();
    assert.equal(h.M.s.hp, 8);
    assert.ok(h.stats.animations.includes('hero-block'));
  }
});

test('A selected fight keeps its normal retaliation rules and waits for an actual incoming hit', async () => {
  const h = fight({save: hero({roamWins: 1})}), {M} = h;
  M.answerCombat(M.battle.answer); await h.settle();
  assert.equal(M.battle.hp, 3, 'the ordinary sword strike lands');
  assert.equal(h.stats.prompts, 0, 'the early-rat recoil still skips its counter');
  assert.equal(M.s.hp, 8);
  await h.strike();
  assert.equal(h.stats.prompts, 1, 'the unused block appears on the next actual attack');
  await h.answer(); assert.equal(M.s.hp, 8);
});

test('Wrong and timed-out blocks apply exactly the original armoured hit once', async () => {
  for (const outcome of ['wrong', 'expired']) {
    const h = fight({damage: 3, save: hero({armor: 1})});
    await h.strike();
    const expected = h.panel.buttons[1].dataset.shieldValue;
    if (outcome === 'wrong') await h.answer(false);
    else { await h.advance(11000); await h.settle(); }
    assert.equal(h.M.s.hp, 6, outcome);
    assert(h.M.$('battle-message').textContent.endsWith(' = ' + expected), outcome);
    assert.equal(h.stats.healthWrites, 1, outcome);
    assert.equal(h.stats.saves, 1, outcome);
    assert.equal(h.stats.prompts, 1, outcome);
    assert.equal(h.M.battle.busy, false, outcome);
    assert.equal(badges.describe(h.M.s).items.find(item => item.id === 'bellbreaker').count, 0);
  }
});

test('Untimed blocks and app backgrounding preserve the shared timer and leave one hit pending', async () => {
  let h = fight(); await h.strike();
  await h.advance(3000); assert.equal(h.panel.clock.textContent, '8s remaining');
  h.visible(false); await h.advance(60000);
  h.panel.buttons[0].click();
  assert.equal(h.stats.healthWrites, 0, 'background input cannot resolve the hit');
  h.visible(true); await h.advance(7999);
  assert.equal(h.stats.healthWrites, 0); assert.equal(h.panel.clock.textContent, '0.1s remaining');
  await h.advance(1); await h.settle();
  assert.equal(h.M.s.hp, 6); assert.equal(h.stats.healthWrites, 1);
  for (const motion of [false, true]) {
    h = fight({motion}); await h.strike();
    if (!motion) h.panel.toggle.click();
    assert.equal(h.panel.clock.textContent, 'No time limit');
    await h.advance(60000); assert.equal(h.M.s.hp, 8);
    await h.answer(); assert.equal(h.M.s.hp, 8);
  }
});

test('The ordinary shield shows an urgent countdown without changing the deadline', async () => {
  const h = fight(); await h.strike();
  await h.advance(7999);
  assert.equal(h.panel.dataset.urgent, 'false');
  assert.equal(h.panel.clock.textContent, '4s remaining');
  await h.advance(1);
  assert.equal(h.panel.dataset.urgent, 'true');
  assert.equal(h.panel.clock.textContent, '3.0s remaining');
  await h.advance(260);
  assert.equal(h.panel.clock.textContent, '2.8s remaining');
  h.panel.toggle.click();
  assert.equal(h.panel.dataset.urgent, 'false');
  assert.equal(h.panel.clock.textContent, 'No time limit');
  assert.equal(h.panel.querySelector('[data-shield-time]').parentNode.hidden, true);
  h.panel.toggle.click();
  assert.equal(h.panel.clock.textContent, '11s remaining');
  await h.advance(10999); await h.answer();
  assert.equal(h.M.s.hp, 8);
});

test('Changing battles during a pending block cannot damage the hero or earn a badge', async () => {
  const h = fight(); await h.strike();
  const previous = h.M.battle;
  h.M.battle = {id: 'rat', hp: 4};
  await h.advance(125); await h.settle();
  assert.notEqual(h.M.battle, previous);
  assert.equal(h.stats.healthWrites, 0); assert.equal(h.stats.saves, 0);
  assert.equal(previous.incomingPending, false);
  assert.equal(previous.shieldRaised, false, 'cancellation clears the previous fight’s held pose');
});

test('Owned but unequipped, unselected and tutorial fights never offer a regular shield prompt', async () => {
  for (const options of [{save: hero({equipped: false})}, {roll: .9},
    {save: hero({roamWins: 0})}, {save: hero({owned: false})}]) {
    const h = fight(options); await h.strike();
    assert.equal(h.stats.prompts, 0); assert.equal(h.M.s.hp, 6);
    assert(!h.stats.animations.includes('hero-block'));
  }
  const h = fight({save: hero({equipped: false, armor: 1})});
  h.M.battle.lastAnswerCorrect = true; h.M.battle.responseMs = 1000;
  h.M.battle.busy = true;
  h.M.enemyStrike(); await h.settle();
  assert(h.stats.animations.includes('hero-dodge'), 'the existing automatic defense remains a dodge without a shield');
  assert(!h.stats.animations.includes('hero-block')); assert.equal(h.M.s.hp, 8);
});

test('Shield questions retain the rat sixes family and hound borrowing without advancing strike arithmetic', () => {
  const rat = fight().M;
  const roadTurn = rat.battle.roadMathTurn;
  const question = rat.creatureQuestion('rat', 'shield');
  assert.equal(question.kind, 'Multiplication');
  assert.equal(question.fact[0], 6); assert(question.fact[1] >= 6);
  assert.equal(rat.battle.roadMathTurn, roadTurn);
  const hound = fight({id: 'hound'}).M;
  for (const turn of [0, 1, 2]) {
    hound.battle.houndMathTurn = turn;
    const q = hound.creatureQuestion('hound', 'shield');
    assert.equal(q.kind, 'Subtraction');
    const [left, right] = q.question.match(/\d+/g).map(Number);
    assert(left % 10 < right % 10 && left > right, q.question);
    assert.equal(q.answer, left - right); assert.equal(hound.battle.houndMathTurn, turn);
  }
});

test('A pack scratch uses sixes to dodge, then a different rat bites through a missed subtraction block', async () => {
  const h = fight({size: 3}), {M} = h, pack = M.battle.pack;
  M.aimRat('lurker');
  await h.strike();
  assert.equal(h.stats.prompts, 0, 'practice mistakes do not invent a counterattack');
  assert.equal(M.s.hp, 8); assert.equal(pack.targetId, 'lurker');
  M.answerCombat(M.battle.answer); await h.settle();
  assert.equal(pack.practice, false); assert.equal(pack.targetId, 'lurker');
  const enemyHP = pack.members.map(rat => rat.hp);
  await h.strike();
  assert.equal(h.stats.prompts, 1); assert.equal(pack.attackerId, 'runner');
  assert.match(h.host.innerHTML,/data-defense="dodge" data-attack="scratch"/);
  assert.match(h.host.innerHTML,/6 × \d+ = \?/);
  M.aimRat('biter');
  assert.equal(pack.targetId, 'lurker', 'taps during defense cannot change the player target');
  assert.equal(pack.attackerId, 'runner', 'the pending counter stays with the same rat');
  await h.answer();
  assert.equal(M.s.hp, 8); assert.equal(pack.targetId, 'lurker');
  assert(h.stats.animations.includes('hero-dodge'));
  assert.deepEqual(pack.members.map(rat => rat.hp), enemyHP);
  await h.strike();
  assert.equal(h.stats.prompts, 2); assert.equal(pack.attackerId, 'biter');
  assert.match(h.host.innerHTML,/data-defense="block" data-attack="bite"/);
  const [,left,right]=h.host.innerHTML.match(/(\d+) − (\d+) = \?/);
  assert(Number(left)%10 < Number(right)%10);
  await h.answer(false);
  assert.equal(M.s.hp, 6);
});

test('A selected rat pack can be won at full health by stopping rushes and defending the rest', async () => {
  const h = fight({size: 3}), {M} = h;
  for (let turn = 0; !M.battleDone && turn < 15; turn++) {
    const rushing=M.battle.pack.members.find(rat=>rat.id===M.battle.pack.chargeId);
    if(rushing && rushing.lane==='near')M.aimRat(rushing.id);
    M.answerCombat(M.battle.answer); await h.settle();
    if(h.panel)await h.answer();
  }
  assert.equal(h.stats.victories, 1);
  assert.equal(h.stats.healthWrites, 0); assert.equal(M.s.hp, 8);
  assert(M.battle.pack.members.every(rat => rat.hp === 0));
});

test('Only a landed venomous bite rolls CON once and only a failed save poisons the hero',async()=>{
  for(const [equipped,defended,die,turns] of [[true,true,1,0],[false,true,1,0],[true,false,15,0],[false,false,2,3]]){
    const h=fight({size:4,save:hero({equipped,level:6,stats:{CON:14}}),conRoll:die}), {M}=h;
    M.answerCombat(M.battle.answer);await h.settle();
    assert.equal(M.battle.pack.chargeId,'brute');
    // Strike another visible rat correctly and the warned bite still happens.
    M.answerCombat(M.battle.answer);await h.settle();
    assert.match(h.host.innerHTML,new RegExp('data-defense="'+(equipped?'block':'dodge')+'" data-attack="venom"'));
    assert.equal(h.stats.conRolls,0);
    await h.answer(defended);
    assert.equal(h.stats.conRolls,defended?0:1);
    assert.equal(M.s.hp,defended?8:6);assert.equal(alchemy.poisonTurns(M.s),turns);
    if(!defended){
      assert.deepEqual(h.stats.receipts,[die+' + 2 CON = '+(die+2)+' · '+(turns?'Poisoned':'Resisted')]);
      assert.match(h.host.innerHTML,/data-con-continue/);
      h.host.querySelector('[data-con-continue]').click();await new Promise(setImmediate);
    }
    assert.equal(M.battle.pack.round,3);
  }
});

test('Bellwraith remains a self-contained every-third-hit shield encounter without owned gear', async () => {
  const h = fight({id: 'bellwraith', source: 'cottage', save: hero({owned: false})});
  for (let counter = 0; counter < 4; counter++) {
    await h.strike();
    if (counter === 0 || counter === 3) {
      assert(h.panel); assert.match(h.host.innerHTML, /Bellwraith/);
      await h.answer();
    }
  }
  assert.equal(h.stats.prompts, 2); assert.equal(h.M.s.hp, 4);
  assert.equal(badges.describe(h.M.s).items.find(item => item.id === 'bellbreaker').count, 2);
});

test('Badge Book echo still works without equipment before and after earning Bellbreaker', async () => {
  for (const earned of [false, true]) {
    let save = hero({owned: false, gold: 23, xp: 4, story: {cottageShadeDefeated: true}});
    if (earned) for (let i = 0; i < 3; i++) badges.shield(save);
    const h = fight({save}), host = element();
    host.querySelector = selector => selector === '[data-badge-echo-prompt]' ? h.host : null;
    vm.runInContext(read('badges/book.js'), h.context);
    const book = h.context.WillowmereBadgeBook.mount({root: host,
      read: () => JSON.parse(JSON.stringify(save)), write: value => { save = value; }});
    assert.match(host.innerHTML, /Practise with Bellwraith’s echo/);
    host.fire('click', {target: {closest: () => ({dataset: {badgeAction: 'echo'}})}});
    assert.match(h.host.innerHTML, /Bellwraith/);
    h.panel.buttons[1].click();
    await new Promise(setImmediate);
    assert.match(host.innerHTML, /Shield holds/);
    assert.match(host.innerHTML, /Practise with Bellwraith’s echo/, 'the replay stays available after a block');
    assert.equal(badges.describe(save).items.find(item => item.id === 'bellbreaker').count, earned ? 3 : 1);
    assert.deepEqual([save.hp, save.xp, save.gold], [8, 4, 23]);
    assert.equal(inventory.hasEquippedShield(save), false);
    book.destroy();
  }
});

function renderer(options = {}) {
  const h = fight(options), {M, context} = h;
  const draws = [], moves = [], frames = [];
  let tx = 0, ty = 0, rotation = 0;
  const noop = () => {};
  const canvasContext = new Proxy({
    save() { frames.push([tx, ty, rotation]); },
    restore() { [tx, ty, rotation] = frames.pop(); },
    translate(x, y) { tx += x; ty += y; },
    rotate(angle) { rotation += angle; },
    drawImage(image, ...args) { draws.push({image, args, x: tx, y: ty, rotation}); },
    moveTo(x, y) { moves.push([x + tx, y + ty]); }
  }, {get: (object, key) => key in object ? object[key] : noop});
  context.Image = class {};
  context.requestAnimationFrame = noop;
  context.innerWidth = 393;
  context.document.querySelector = selector => M.$(selector);
  context.document.getElementById = name => M.$(name);
  context.document.createElement = tag => tag === 'canvas'
    ? {tag: 'rat-crop', getContext: () => ({drawImage: noop, clearRect: noop})} : element();
  const html = read('combat/index.html'), start = html.indexOf('/* Independent original raster sprites;');
  const end = html.indexOf('})(window.MQ);', start) + '})(window.MQ);'.length;
  vm.runInContext(html.slice(start, end), context);
  vm.runInContext(read('combat/rat-pack-view.js'), context);
  const B = M.BattleArt;
  Object.assign(B, {ctx: canvasContext, w: 393, h: 852});
  const image = (name, width, height = width) => ({name, naturalWidth: width, naturalHeight: height, complete: true});
  B.images.combat = image('shielded', 1536, 1024);
  B.images.unshielded = image('unshielded', 1536, 490);
  B.images.foes = image('foes', 1254);
  return {h, M, B,
    frame(anim, age = 100) {
      draws.length = 0; moves.length = 0;
      Object.assign(M.battle, {anim, animAt: 1000}); B.lastDraw = 0;
      B.frame(1000 + age);
      return {draws: [...draws], moves: [...moves]};
    }
  };
}

test('Unequipped solo and pack defenses draw the shieldless standing pose, while Bellwraith keeps its original guard', () => {
  for (const size of [1, 3]) {
    const r = renderer({size, save: hero({equipped: false})});
    for (const anim of ['enemy-attack', 'hero-hit', 'hero-dodge']) {
      const heroDraw = r.frame(anim).draws.find(draw => draw.image === r.B.images.unshielded);
      assert(heroDraw, size + ' / ' + anim);
      assert.equal(heroDraw.args[0], 0, 'no raised-shield atlas cell during an unequipped defense');
    }
  }
  const bell = renderer({id: 'bellwraith', source: 'cottage', save: hero({owned: false})});
  const heroDraw = bell.frame('enemy-attack').draws.find(draw => draw.image === bell.B.images.combat);
  assert.deepEqual(heroDraw.args.slice(0, 4), [835, 0, 290, 490]);
  const bare = renderer({save: hero({equipped: false})});
  bare.M.battle.attackStyle = 'leap';
  const leaping = bare.frame('windup').draws.find(draw => draw.image === bare.B.images.unshielded);
  assert.deepEqual(leaping.args.slice(0, 4), [840, 0, 310, 490], 'the newly painted pose uses its own full crop');
});

test('Rat pack block recoils the actual attacker and puts the block feedback above the hero', () => {
  const r = renderer({size: 3}), {M, B} = r, pack = M.battle.pack;
  pack.practice = false; pack.chargeId = 'runner'; pack.attackerId = 'runner'; pack.targetId = 'lurker';
  for (const rat of pack.members) { rat.lane = 'near'; delete rat.approachAt; }
  M.battle.busy = true; M.battle.shieldRaised = true;
  r.frame('shield-ready', 240);
  const contact = r.frame('hero-block', 1);
  const returning = r.frame('hero-block', 270);
  const heroDraw = contact.draws.find(draw => draw.image === B.images.combat);
  assert.deepEqual(heroDraw.args.slice(0, 4), [835, 0, 290, 490]);
  const ratDraws = frame => frame.draws.filter(draw => draw.image.tag === 'rat-crop');
  // With all three rats fixed in their near lanes, Runner is the first rat
  // in the depth order. The selected Lurker is last and must not recoil.
  const early = ratDraws(contact), late = ratDraws(returning);
  assert.equal(early.length, 3); assert.equal(late.length, 3);
  assert(late[0].x - early[0].x > B.w * .3, 'Runner visibly springs back from the shield');
  assert(early[0].rotation > late[0].rotation, 'the blocked attacker recoils instead of passing through');
  assert.equal(early[2].x, late[2].x, 'the player’s separate target stays in its lane');
  assert(contact.moves.length > 0, 'contact has a visible spark at the shield');
  for (const anim of ['hero-block', 'hero-dodge', 'hero-hit']) {
    M.battle.anim = anim; r.h.context.WillowmereRatPackView.update(M);
    assert.equal(M.$('battle').style['--pack-damage-x'], '18%', anim);
    assert.equal(M.$('battle').style['--pack-damage-y'], '60%', anim);
  }
});

test('the buckler rewards only a quick correct answer and the bonus is spent on the next strike',async()=>{
  for (const [ms,correct,bonus] of [[2900,true,true],[3100,true,false],[700,false,false]]){
    const save=hero({shopOwned:{buckler:true}});
    inventory.equip(save,'buckler');
    const h=fight({save});
    await h.strike();
    assert.equal(h.panel.clock.textContent,'7s remaining');
    await h.advance(ms);await h.answer(correct);
    assert.equal(!!h.M.battle.riposte,bonus);
    assert.equal(save.hp,correct?8:6);
    if(correct){
      const hp=h.M.battle.hp;
      h.M.answerCombat(h.M.battle.answer);await h.settle();
      assert.equal(hp-h.M.battle.hp,inventory.weaponDamage(save)+(bonus?1:0));
      assert(!h.M.battle.riposte);
    }
  }
});
