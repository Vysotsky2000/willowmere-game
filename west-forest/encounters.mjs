import { herd } from './herd.mjs?v=bracken-shoe1';
const pony = (h, cls = '') =>
  '<img src="pony.svg" class="' + h.coat + ' ' + cls + '" alt="' + h.name + '">';
function rack(q) {
  return (
    '<div class="rack">' +
    herd
      .map(
        (h) =>
          '<div class="stall ' +
          (q.home.includes(h.id) ? '' : 'empty') +
          '">' +
          pony(h) +
          h.name +
          '<br>' +
          (q.home.includes(h.id) ? 'Home' : q.following.includes(h.id) ? 'With you' : 'Missing') +
          '</div>'
      )
      .join('') +
    '</div>'
  );
}
export function showStalls(q, ui) {
  let text = 'All three horses are home. You can ride the forest trail.',
    label = '',
    action = '';
  if (!q.started) {
    text = 'Three empty stalls. Fresh hoofprints lead west to the split oak.';
    label = 'Follow the hoofprints';
    action = 'start';
  } else if (q.following.length) {
    text = 'Your horses are waiting by the gate. Lead them into their stalls.';
    label = 'Settle ' + q.following.length + (q.following.length === 1 ? ' horse' : ' horses');
    action = 'return';
  } else if (q.home.length < 3) {
    text = 'Look for hoofprints in the west forest.';
  } else if (!q.trained && !ui.lessonReady) {
    text = ui.farrierHint;
    label = 'Find the farrier';
    action = 'farrier';
  } else if (!q.trained) {
    text = 'Bracken is ready. Mount up, then ride to the practice rail.';
    label = 'Mount for your lesson';
    action = 'lesson';
  }
  ui.show(
    '<h2>The stable herd</h2>' +
      rack(q) +
      '<p>' +
      text +
      '</p>' +
      (label ? '<button class="primary" data-action="' + action + '">' + label + '</button>' : '')
  );
  ui.panel.onclick = (e) => {
    const a = e.target.closest('[data-action]')?.dataset.action;
    if (a === 'farrier') return ui.findFarrier();
    if (a === 'lesson') {
      ui.beginLesson();
      return;
    }
    if (a && ui.record(a)) {
      ui.close();
      ui.notice(
        a === 'return'
          ? 'The stall doors are open. Your horses are home.'
          : 'Look for tracks under the split oak.'
      );
    }
  };
}
function scene(h) {
  const pos = { bracken: '69% 46%', ripple: '72% 84%', ember: '15% 56%' }[h.id];
  return (
    '<div class="vignette" style="background-image:radial-gradient(ellipse at 30% 74%,#40271050 2%,#0d1920b8 68%,#071015e8),var(--forest-paint);background-size:100% 100%,300%;background-position:center,' +
    pos +
    '">' +
    '<span class="horse-light">' + pony(h, h.id === 'ember' ? 'cursed' : '') + '</span>' +
    '</div>'
  );
}
function setup(h, ui, title, words, body) {
  ui.show(
    '<h2>' +
      title +
      '</h2>' +
      scene(h) +
      '<p>' +
      words +
      '</p>' +
      body +
      '<p class="feedback" role="status"></p>'
  );
  const image = ui.panel.querySelector('.vignette img'),
    msg = ui.panel.querySelector('.feedback');
  return {
    report(words, stage) {
      msg.textContent = words;
      image.style.left = 8 + stage * 9 + '%';
      image.style.transform = 'rotate(' + (-1 + stage * 0.6) + 'deg)';
    },
    finish() {
      if (!ui.record('befriend', h.id)) return;
      image.classList.remove('cursed');
      image.style.left = '46%';
      msg.textContent = h.name + ' is safe.';
      ui.panel.querySelector('.game').innerHTML =
        '<button class="primary" data-done>Lead ' + h.name + ' along</button>';
      ui.panel.onclick = (e) => {
        if (e.target.closest('[data-done]')) {
          ui.close();
          ui.notice(h.name + ' follows you.');
        }
      };
    }
  };
}
const startingBowls = [5, 2, 0];
const reserve = 6;
function feed(h, ui) {
  let bowls = [...startingBowls], scoop = 1;
  const pours = [];
  const view = setup(h, ui, 'Bracken · Share the oats',
    '30 oats in all. Fill 3 bowls equally. Keep 6 in the sack.',
    '<div class="game taming"><div id="oats" class="artline" aria-live="polite"></div><div class="kit" id="scoop"></div><div class="kit" id="bowls"></div><div class="kit"><button data-undo disabled>Undo scoop</button><button data-empty>Reset</button><button class="primary" data-offer>Offer oats</button></div></div>');
  const left = () => 30 - bowls.reduce((a, b) => a + b, 0);
  const scoopRack = ui.panel.querySelector('#scoop'), bowlRack = ui.panel.querySelector('#bowls');
  scoopRack.innerHTML = [1, 3, 5].map(n =>
    '<button data-scoop="' + n + '">+' + n + '</button>').join('');
  bowlRack.innerHTML = bowls.map((_, i) =>
    '<button class="feed-bowl" data-bowl="' + i + '"><span class="grains" aria-hidden="true"></span><span class="bowl-count"></span></button>').join('');
  const update = () => {
    const remaining = left();
    ui.panel.querySelector('[data-undo]').disabled = !pours.length;
    ui.panel.querySelector('#oats').textContent = remaining + ' in the sack';
    // Keep the controls mounted: another Enter should pour into the
    // same bowl instead of losing focus as soon as its count changes.
    for (const button of scoopRack.children) {
      const active = Number(button.dataset.scoop) === scoop;
      button.setAttribute('aria-pressed', String(active));
      button.classList.toggle('primary', active);
    }
    bowls.forEach((n, i) => {
      const button = bowlRack.children[i], count = button.querySelector('.bowl-count');
      button.disabled = remaining < scoop;
      if (count.textContent === String(n)) return;
      button.setAttribute('aria-label', 'Bowl ' + (i + 1) + ': ' + n + ' oats');
      button.querySelector('.grains').innerHTML = '<i></i>'.repeat(Math.min(n, 12));
      count.textContent = n;
    });
  };
  update();
  ui.panel.onclick = e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.hasAttribute('data-scoop')) scoop = Number(b.dataset.scoop);
    if (b.hasAttribute('data-bowl') && left() >= scoop) {
      const bowl = Number(b.dataset.bowl);
      pours.push([bowl, scoop]);
      bowls[bowl] += scoop;
      view.report('Bracken sniffs the oats.', Math.min(2, (23 - left()) / 8));
    }
    if (b.hasAttribute('data-undo') && pours.length) {
      const [bowl, amount] = pours.pop();
      bowls[bowl] -= amount;
      view.report(amount + (amount === 1 ? ' oat' : ' oats') + ' back in the sack.', Math.min(2, (23 - left()) / 8));
    }
    if (b.hasAttribute('data-empty')) {
      pours.length = 0;
      bowls = [...startingBowls];
      view.report('The bowls are back as they were.', 0);
    }
    if (b.hasAttribute('data-offer')) {
      if (left() === reserve && bowls.every(n => n === bowls[0])) return view.finish();
      view.report(left() < reserve ? 'Too few in the sack. Undo a scoop.' :
        left() > reserve ? 'Leave 6 in the sack.' : 'Make the bowls equal.', 0);
    }
    update();
  };
}

function echo(h, ui) {
  let stage = 0;
  const view = setup(h, ui, 'Ripple · Echo the hoofbeats', 'One beat repeats every 4. The other repeats every 6.',
    '<div class="game taming"><div class="artline" id="beats"></div><p id="echo-ask"></p><div class="kit" id="echo-pick"></div></div>');
  const answers = [[8, 10, 12, 16], [5, 6, 7, 8]];
  const update = () => {
    ui.panel.querySelector('#beats').innerHTML =
      '<span class="beat" aria-label="First trail: 4, 8, then unknown">∩ 4 · 8 · ?</span> ' +
      '<span class="beat" aria-label="Second trail: 6, then unknown">∩ 6 · ?</span>';
    ui.panel.querySelector('#echo-ask').textContent = stage
      ? 'Beat 5 is now. How many more beats to 12?' : 'On which beat do both hoofbeats first land together?';
    ui.panel.querySelector('#echo-pick').innerHTML = answers[stage].map(n =>
      '<button data-beat="' + n + '">' + n + '</button>').join('');
  };
  update();
  ui.panel.onclick = e => {
    const b = e.target.closest('[data-beat]');
    if (!b) return;
    if (Number(b.dataset.beat) !== [12, 7][stage]) {
      return view.report(stage ? 'Count only the beats after 5.' : 'Keep adding 4 on one trail and 6 on the other.', stage);
    }
    if (stage) return view.finish();
    stage = 1;
    view.report('Two hoofbeats land together.', 1);
    update();
  };
}
const wards = [
  { clue: 'Three flames and two embers make 18 lights. Each flame is worth 4.',
    question: 'How many lights in one ember?', art: '✦4 · ✦4 · ✦4 · ◇? · ◇?', answer: 3, options: [2, 3, 4, 6],
    hint: 'The flames use 12. Share the rest between two embers.' },
  { clue: 'One flame and two embers.', question: 'How many lights now?', art: '✦4 · ◇ · ◇', answer: 10,
    options: [7, 9, 10, 12], hint: 'Add the flame and both embers.' }
];
function cleanse(h, ui) {
  let stage = 0, charged = false;
  const view = setup(h, ui, 'Ember · Break the shadow', 'Light the two knots to free Ember.',
    '<div class="game taming"><p id="ward-clue"></p><div class="artline" id="knots" aria-hidden="true"></div><p id="ward-ask"></p><div class="kit" id="lights"></div></div>');
  const knot = document.createElement('button');
  knot.className = 'shadow-knot';
  knot.setAttribute('aria-label', 'Unbind shadow knot');
  ui.panel.querySelector('.vignette').append(knot);
  const update = () => {
    const w = wards[stage];
    ui.panel.querySelector('#ward-clue').textContent = w.clue;
    ui.panel.querySelector('#ward-ask').textContent = w.question;
    ui.panel.querySelector('#knots').textContent = w.art;
    ui.panel.querySelector('#lights').innerHTML = w.options.map(n =>
      '<button data-light="' + n + '" ' + (charged ? 'disabled' : '') + '>' + n + '</button>').join('');
    knot.textContent = charged ? 'Unbind ✧' : '◆ Knot';
    knot.disabled = !charged;
    knot.style.left = 51 - stage * 7 + '%';
  };
  update();
  ui.panel.onclick = e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b === knot && charged) {
      charged = false;
      if (++stage === wards.length) {
        knot.remove();
        return view.finish();
      }
      view.report('The first knot breaks. Each ember holds 3.', stage);
      update();
      return;
    }
    if (!b.hasAttribute('data-light') || charged) return;
    const w = wards[stage];
    charged = Number(b.dataset.light) === w.answer;
    view.report(charged ? 'Your lantern glows. Tap the knot.' : w.hint, stage);
    update();
  };
}
export function meetHorse(h, ui) {
  ({ bracken: feed, ripple: echo, ember: cleanse })[h.id](h, ui);
}
