import { herd } from './herd.mjs';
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
function scene(h, forestBackdrop) {
  const pos = { bracken: '69% 46%', ripple: '72% 84%', ember: '15% 56%' }[h.id];
  return (
    '<div class="vignette" style="background-image:linear-gradient(0deg,#10221e44,transparent),url(' + forestBackdrop + ');background-size:300%;background-position:' +
    pos +
    '">' +
    pony(h, h.id === 'ember' ? 'cursed' : '') +
    '</div>'
  );
}
function setup(h, ui, title, words, body) {
  ui.show(
    '<h2>' +
      title +
      '</h2>' +
      scene(h, ui.forestBackdrop()) +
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
function feed(h, ui) {
  const bowls = [0, 0, 0];
  const view = setup(
    h,
    ui,
    'Bracken · Share the oats',
    'Each scoop holds two oats. Share twelve oats equally between three bowls.',
    '<div class="game"><div id="oats" class="artline"></div><div class="kit" id="bowls"></div><div class="kit"><button data-empty>Empty bowls</button><button class="primary" data-offer>Offer oats</button></div></div>'
  );
  const update = () => {
    const left = 6 - bowls.reduce((a, b) => a + b, 0);
    ui.panel.querySelector('#oats').innerHTML =
      '<span aria-label="' +
      left +
      ' scoops left">' +
      ('🌾 '.repeat(left) || 'Basket empty') +
      '</span>';
    ui.panel.querySelector('#bowls').innerHTML = bowls
      .map(
        (n, i) =>
          '<button data-bowl="' +
          i +
          '" aria-label="Add scoop to bowl ' +
          (i + 1) +
          '" ' +
          (!left ? 'disabled' : '') +
          ' class="feed-bowl">' +
          '<span class="grains" aria-hidden="true">' +
          '<i></i>'.repeat(n * 2) +
          '</span><span class="bowl-count">' +
          n * 2 +
          '</span></button>'
      )
      .join('');
  };
  update();
  ui.panel.onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.hasAttribute('data-bowl')) {
      const i = Number(b.dataset.bowl);
      if (bowls.reduce((a, n) => a + n, 0) < 6) bowls[i]++;
      const even = bowls.filter((v) => v === 2).length;
      view.report(even ? 'Bracken steps closer to a full bowl.' : 'Bracken watches the scoop.', even);
    }
    if (b.hasAttribute('data-empty')) {
      bowls.fill(0);
      view.report('The oats are back in the basket.', 0);
    }
    if (b.hasAttribute('data-offer')) {
      if (bowls.every((n) => n === 2)) {
        view.finish();
        return;
      }
      view.report('Bracken waits. Give each bowl the same share, using all twelve oats.', 0);
    }
    update();
  };
}
function echo(h, ui) {
  const pattern = [2, 2, 1, 1, 1];
  let hit = 0;
  const view = setup(
    h,
    ui,
    'Ripple · Echo the hoofbeats',
    'The pool echoes two pairs, then three single steps. Tap the same groups.',
    '<div class="game"><div class="artline" id="beats" aria-label="Two pairs and three singles"></div><div class="kit"><button data-beat="1">Tap one hoof</button><button data-beat="2">Tap a pair</button></div></div>'
  );
  const update = () => {
    ui.panel.querySelector('#beats').innerHTML = pattern
      .map(
        (v, i) =>
          '<span class="beat ' + (i < hit ? 'sounded' : '') + '">' + (v === 2 ? '∩∩' : '∩') + '</span>'
      )
      .join(' ');
  };
  update();
  ui.panel.onclick = (e) => {
    const b = e.target.closest('[data-beat]');
    if (!b) return;
    if (Number(b.dataset.beat) !== pattern[hit]) {
      hit = 0;
      view.report('Ripple steps back. Start with the two pairs.', 0);
      update();
      return;
    }
    hit++;
    update();
    if (hit === pattern.length) {
      view.finish();
      return;
    }
    view.report(hit <= 2 ? 'Ripple turns an ear to the echo.' : 'Ripple comes closer.', hit * 0.65);
  };
}
const wards = [
  { groups: 2, per: 3, options: [5, 6, 8] },
  { groups: 2, per: 4, options: [8, 6, 9] },
  { groups: 3, per: 3, options: [6, 8, 9] }
];
function cleanse(h, ui) {
  let stage = 0,
    charged = false;
  const view = setup(
    h,
    ui,
    'Ember · Break the shadow',
    'Choose one light per spark. Then tap the knot on the shadow.',
    '<div class="game"><div class="shade-band" aria-hidden="true">〰 ◆ 〰 ◆ 〰 ◆ 〰</div><div class="artline" id="knots"></div><div class="kit" id="lights"></div></div>'
  );
  const knot = document.createElement('button');
  knot.className = 'shadow-knot';
  knot.disabled = true;
  knot.textContent = 'Shadow knot';
  knot.setAttribute('aria-label', 'Unbind shadow knot');
  ui.panel.querySelector('.vignette').append(knot);
  const update = () => {
    const ward = wards[stage];
    ui.panel.querySelector('#knots').innerHTML = Array.from(
      { length: ward.groups },
      () =>
        '<span class="knot" aria-label="' + ward.per + ' sparks">' + '✧'.repeat(ward.per) + '</span>'
    ).join(' ');
    ui.panel.querySelector('#lights').innerHTML = ward.options
      .map((n) => '<button data-light="' + n + '">' + n + ' lights</button>')
      .join('');
    ui.panel.querySelector('.shade-band').style.opacity = String(1 - stage * 0.28);
    knot.textContent = charged ? 'Unbind ✧' : '◆ Knot';
    knot.disabled = !charged;
    knot.style.left = 51 - stage * 7 + '%';
  };
  update();
  ui.panel.onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b === knot && charged) {
      charged = false;
      stage++;
      if (stage === wards.length) {
        knot.remove();
        view.finish();
        return;
      }
      view.report('A knot breaks. The shadow pulls away from Ember.', stage);
      update();
      return;
    }
    if (!b.hasAttribute('data-light')) return;
    const w = wards[stage];
    charged = Number(b.dataset.light) === w.groups * w.per;
    view.report(
      charged
        ? 'Your lantern glows. Tap the knot on the shadow.'
        : 'The knot holds. Count the sparks in each group and try again.',
      stage
    );
    update();
  };
}
export function meetHorse(h, ui) {
  ({ bracken: feed, ripple: echo, ember: cleanse })[h.id](h, ui);
}
