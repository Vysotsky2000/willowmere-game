import {prints, maxAir, lastKnot, canEnter, journal, record, drift, shellLoad, loose, drop, undo, balance} from './tides.js';

const art = '/village-2d/reedglass/';
const names = {reach: 'Reedglass Reach', nursery: 'Bell Nursery'};
const basketName = i => ['A', 'B', 'C', 'D'][i];
const button = (action, label, primary = false) =>
  '<button type="button" data-act="' + action + '"' + (primary ? ' class="rg-primary"' : '') + '>' + label + '</button>';
const sprite = (name, cls, style = '') =>
  '<img class="' + cls + '" src="' + art + name + '.svg" alt="" draggable="false" style="' + style + '">';
const percent = n => (100 * n / lastKnot) + '%';
const motionOK = () => !matchMedia('(prefers-reduced-motion: reduce)').matches;
const resultPhase = phase => phase === 'drift-result' || phase === 'bell-result';

export function mount(root, {read, write, valid, exit, entryKey}) {
  let targetPrint, visit;
  function planBrood() {
    const book = journal(read());
    targetPrint = prints.find(name => !book.prints.includes(name));
    visit = book.prints.length;
  }
  planBrood();
  let room = 'reach', phase = 'arrival', leg = 0, lift = 0;
  let current, ring, load, scoop = 1, outcome = '', air = maxAir;
  let saving = false, airLine = false, resumePhase = '', retrySave = '', note = '';
  const find = selector => root.querySelector(selector);

  // No clock runs down while a child reads or adjusts either mechanism.
  function miss() {
    if (!airLine) air = Math.max(0, air - 1);
  }

  function remember(mark) {
    if (!valid()) return false;
    const state = read();
    if (!canEnter(state)) return false;
    const changed = record(state, mark);
    const known = journal(state);
    return (mark === 'line' ? known.lineTied : known.prints.includes(mark)) &&
      (!changed || write(state) === true);
  }

  function setDrift() {
    current = drift(visit, leg);
    ring = current.knots.at(-1);
    phase = 'drift';
    outcome = '';
    render('ring');
    showDrift();
  }

  function setLoad() {
    load = shellLoad(visit, lift);
    scoop = 1;
    phase = 'load';
    outcome = '';
    render('basket-0');
  }

  function enter(which) {
    // A new trip from the Reach uses the next brood, even without surfacing.
    // Keep the current target while showing its completed result.
    if (which === 'reach') planBrood();
    room = which;
    phase = 'arrival';
    outcome = '';
    resumePhase = '';
    note = '';
    air = maxAir;
    leg = 0;
    lift = 0;
    render();
  }

  function airPocket(voluntary) {
    // A voluntary break during feedback must return to that result, not
    // replay a solved lantern current or a bell lift that already saved.
    resumePhase = voluntary && resultPhase(phase) ? phase : room === 'reach' ? 'drift' : 'load';
    phase = 'rest';
    note = voluntary ? 'The silver ceiling holds a pocket of fresh air.' : 'Your last bubble carried you up to the air pocket.';
    air = maxAir;
    render('resume');
  }

  function gallery() {
    const found = journal(read()).prints;
    if (!found.length) return '';
    const marks = {
      Ripple:'M4 11q4-6 8 0t8 0 M5 15q3-4 7 0t7 0',
      Spiral:'M12 13c-3-2 1-5 3-2s-2 7-6 5-5-8 0-11 12 1 11 8',
      Star:'M12 3l2.4 6.1 6.6.4-5.2 4.1 1.7 6.4-5.5-3.7L6.5 20l1.7-6.4L3 9.5l6.6-.4z'
    };
    return '<div class="rg-gallery"><b>Shell prints · ' + found.length + '/3</b><ul>' +
      found.map(name => '<li><span class="rg-specimen">' + sprite('shell','rg-print-icon') +
        '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="' + marks[name] + '"/></svg></span>' + name + '</li>').join('') + '</ul></div>';
  }

  function figure() {
    const isReach = room === 'reach';
    const drifting = phase === 'drift' || phase === 'drift-result';
    const solved = phase === 'bell-result' && outcome === 'lifted';
    const bellHigh = phase === 'complete' || (solved && lift === 1);
    const bellMid = lift > 0 || solved;
    let props = '';
    if (isReach && drifting) {
      const knot = phase === 'drift-result' ? current.landing : current.knots.at(-1);
      props = '<div class="rg-waterline"><div class="rg-rope"></div>' +
        current.knots.map(n => '<i class="rg-wake" style="left:' + percent(n) + '"></i>').join('') +
        '<span class="rg-ring" style="left:' + percent(ring) + '"></span>' +
        '<span class="rg-lamp" style="left:' + percent(knot) + '">' + sprite('lantern', 'rg-lantern') + '</span></div>';
    } else if (!isReach) {
      props = '<div class="rg-bell ' + (bellHigh ? 'raised' : bellMid ? 'half' : '') + '">' + sprite('bell', 'rg-bell-art') + '</div>';
      if (bellMid || bellHigh) {
        props += '<div class="rg-young">' + sprite('hatchling', 'rg-newt n1') +
          (bellHigh ? sprite('hatchling', 'rg-newt n2') + sprite('hatchling', 'rg-newt n3') : '') + '</div>';
      }
    }
    const sky = isReach ? 'Sunlit green reeds lead to a gold glint in a limestone arch.' :
      'A pale cave newt guards amber eggs in a blue slate chamber.';
    return '<figure class="rg-view ' + room + '" role="img" aria-label="' + sky + '">' +
      '<div class="rg-rays"></div><div class="rg-caustics"></div><div class="rg-silt"></div>' + props +
      '<div class="rg-bubbles">' + [1,2,3,4,5].map(i => '<i style="--i:' + i + '"></i>').join('') + '</div>' +
      (phase === 'arrival' || phase === 'rest' ? '<span class="rg-haven">Air pocket</span>' : '') + '</figure>';
  }

  function aimPanel() {
    const trail = current.knots.map(n => '<li>' + n + '</li>').join('');
    return '<ol class="rg-trail" aria-label="Knots the lantern visited">' + trail + '<li aria-label="Next knot">?</li></ol>' +
      '<div class="rg-aim"><label for="rg-ring">Catch ring · knot <output id="rg-number">' + ring + '</output></label>' +
      '<div class="rg-slider">' + button('minus', '−') + '<input id="rg-ring" type="range" min="0" max="' + lastKnot +
      '" value="' + ring + '" aria-label="Catch ring knot" data-act="ring">' + button('plus', '+') + '</div></div>' +
      '<div class="rg-actions">' + button('release', 'Release lantern', true) + button('watch', 'Watch drift') + '</div>';
  }

  function shellPanel() {
    const baskets = load.baskets.map((n, i) => '<button type="button" class="rg-basket" data-act="basket-' + i +
      '"><span>Basket ' + basketName(i) + '</span><span class="rg-pan"><i></i><b></b></span></button>').join('');
    return '<div class="rg-tray"><b id="rg-loose"></b><span class="rg-loose-shells" aria-hidden="true"></span></div>' +
      '<div class="rg-baskets" style="--count:' + load.baskets.length + '">' + baskets + '</div>' +
      '<div class="rg-tools"><div class="rg-scoops" role="group" aria-label="Shells per tap">' +
      button('scoop-1', '1 shell') + button('scoop-3', '3 shells') + '</div>' + button('undo', 'Undo') + '</div>' +
      '<div class="rg-actions">' + button('weigh', 'Lift bell', true) + '</div>';
  }

  function beat() {
    if (phase === 'rest') {
      const resume = resultPhase(resumePhase) ? 'Back to result' : 'Try ' + (room === 'reach' ? 'lantern' : 'baskets');
      return [note, button('resume', resume, true)];
    }
    if (phase === 'arrival' && room === 'reach') {
      const tied = journal(read()).lineTied;
      return [tied ? 'Your lantern line leads through the arch to the Bell Nursery.' : 'A lantern glints inside the black arch.',
        '<div class="rg-actions">' + (tied ? button('nursery', 'Enter Bell Nursery', true) : '') +
        button('follow', 'Follow lantern', !tied) + '</div>' + gallery()];
    }
    if (phase === 'arrival') return ['Hatchlings stir under the bell. The shell baskets can lift it.',
      button('baskets', 'Load shell baskets', true)];
    if (phase === 'drift') return ['Set the catch ring where the lantern will drift next.', aimPanel()];
    if (phase === 'drift-result') {
      if (outcome === 'miss') return ['The lantern swept past your ring at knot ' + current.landing + '.', button('again', 'Try lantern again', true)];
      const last = leg === 2;
      return [last ? 'The lantern lights a passage into the Bell Nursery.' : 'The ring caught the lantern at knot ' + current.landing + '.',
        button('advance', last ? 'Enter Bell Nursery' : 'Follow next current', true)];
    }
    if (phase === 'load') return ['Tap baskets for equal loads. Leave fewer than ' + load.baskets.length + ' shells loose.', shellPanel()];
    if (phase === 'bell-result') {
      if (outcome !== 'lifted') return [outcome === 'tilted' ? 'One basket pulls lower. Match the loads.' :
        'The bell stays down. Each basket can hold more shells.', button('again', 'Adjust baskets', true)];
      const each = load.baskets[0], remainder = loose(load);
      return [lift === 0 ? 'The bell lifts. A hatchling swims out.' : 'The bell rises clear. The brood swims free.',
        '<p class="rg-proof">' + load.total + ' shells = ' + load.baskets.length + ' × ' + each +
        (remainder ? ' + ' + remainder + ' loose' : '') + '</p>' + button('advance', lift === 0 ? 'Lift the bell higher' :
        targetPrint ? 'See shell print' : 'Visit the nursery', true)];
    }
    return [targetPrint ? 'The newts left a ' + targetPrint.toLowerCase() + ' print in a shell.' : 'The newts drift back to the nursery.',
      gallery() + (journal(read()).prints.length < prints.length ? '<p class="rg-return-hint">Back to the Reach for another print.</p>' : '') +
      button('reach', 'Back to Reedglass Reach', true)];
  }

  function airBar() {
    const playing = ['drift','load','drift-result','bell-result'].includes(phase);
    const airText = airLine ? 'Air line attached' : 'Air ' + air + '/' + maxAir;
    const beads = Array.from({length: maxAir}, (_, i) => '<i class="' + (airLine || i < air ? 'full' : '') + '"></i>').join('');
    return '<footer class="rg-air"><div class="rg-air-reading' + (air === 1 && !airLine ? ' low' : '') +
      '"><span class="rg-air-beads" aria-hidden="true">' + beads + '</span><strong>' + airText + '</strong>' +
      '<small>' + (airLine ? 'Unlimited air' : air === 1 ? 'One bubble left' : 'Only a miss uses air') + '</small></div>' +
      '<div class="rg-air-actions">' + (playing ? button('rest', 'Air pocket') : '') +
      '<button type="button" data-act="air-line" aria-pressed="' + airLine + '">Air line ' + (airLine ? 'on' : 'off') + '</button></div></footer>';
  }

  function render(focus) {
    const [clue, controls] = beat();
    const marker = phase === 'rest' ? 'Air pocket' : room === 'reach' && ['drift','drift-result'].includes(phase) ? 'Current ' + (leg+1) + ' of 3' :
      room === 'nursery' && ['load','bell-result'].includes(phase) ? 'Bell lift ' + (lift+1) + ' of 2' : phase === 'complete' ? 'Nursery log' : '';
    root.dataset.phase = phase;
    root.dataset.room = room;
    root.innerHTML = '<header class="rg-head"><h2 id="rg-title" tabindex="-1">' + names[room] + '</h2>' + button('surface', '↑ Surface') +
      '</header>' + figure() + '<section class="rg-controls">' + (marker ? '<small class="rg-marker">' + marker + '</small>' : '') +
      '<p class="rg-clue" role="status">' + clue + '</p>' + controls +
      (retrySave ? '<p class="rg-save-error" role="alert">Your mark could not be saved. Try again.</p>' : '') +
      '</section>' + airBar() + (room === 'nursery' && (phase === 'arrival' || phase === 'rest') ?
        '<nav class="rg-back">' + button('reach', 'Back to Reedglass Reach') + '</nav>' : '');
    root.closest('[role="dialog"]')?.setAttribute('aria-labelledby', 'rg-title');
    if (phase === 'load') syncLoad();
    if (phase === 'drift') {
      find('[data-act="minus"]').setAttribute('aria-label', 'Move ring one knot left');
      find('[data-act="plus"]').setAttribute('aria-label', 'Move ring one knot right');
      syncRing();
    }
    (focus ? find('[data-act="' + focus + '"]') : find('#rg-title'))?.focus({preventScroll: true});
  }

  function syncRing() {
    find('#rg-number').textContent = ring;
    find('#rg-ring').value = ring;
    find('.rg-ring').style.left = percent(ring);
    find('[data-act="minus"]').disabled = ring === 0;
    find('[data-act="plus"]').disabled = ring === lastKnot;
  }

  function swim(knots) {
    const lamp = find('.rg-lamp');
    if (!lamp || !motionOK()) return;
    for (const anim of lamp.getAnimations()) anim.cancel();
    lamp.animate(knots.map(n => ({left:percent(n)})), {duration: Math.min(2000, knots.length * 390), easing:'ease-in-out'});
  }

  function showDrift() { swim(current.knots); }

  function syncLoad() {
    const left = loose(load);
    find('#rg-loose').textContent = left + ' loose';
    find('.rg-loose-shells').innerHTML = sprite('shell', 'rg-count-shell').repeat(left);
    find('[data-act="undo"]').disabled = !load.moves.length;
    for (const n of [1,3]) {
      const control = find('[data-act="scoop-' + n + '"]');
      control.setAttribute('aria-pressed', String(scoop === n));
      control.disabled = n > left;
    }
    load.baskets.forEach((count, i) => {
      const basket = find('[data-act="basket-' + i + '"]');
      basket.disabled = scoop > left;
      basket.setAttribute('aria-label', 'Basket ' + basketName(i) + ', ' + count + ' shells. Add ' + scoop + '.');
      basket.querySelector('b').textContent = count;
      basket.querySelector('.rg-pan').style.setProperty('--weight', Math.min(8,count) + 'px');
      basket.querySelector('.rg-pan i').innerHTML = sprite('shell', 'rg-pan-shell').repeat(Math.min(count, 4));
    });
  }

  function moveShells(from, to, count) {
    if (!motionOK()) return;
    const area = root.getBoundingClientRect();
    const start = from.getBoundingClientRect(), end = to.getBoundingClientRect();
    const x = start.left + start.width / 2 - area.left, y = start.top + start.height / 2 - area.top;
    const dx = end.left + end.width / 2 - area.left - x, dy = end.top + end.height / 2 - area.top - y;
    for (let i=0; i<count; i++) {
      const shell = document.createElement('img');
      shell.src = art + 'shell.svg'; shell.alt = ''; shell.className = 'rg-transfer';
      shell.style.left = x + 'px'; shell.style.top = y + 'px'; root.append(shell);
      const flight = shell.animate([
        {transform:'translate(-50%,-50%) rotate(-20deg)',opacity:0},
        {transform:'translate(' + (dx*.5-8) + 'px,' + (dy*.3-14) + 'px) rotate(12deg)',opacity:1,offset:.45},
        {transform:'translate(' + (dx-8) + 'px,' + (dy-8) + 'px)',opacity:.85}
      ], {duration:400,delay:i*45,fill:'backwards',easing:'ease-out'});
      flight.onfinish = () => shell.remove();
    }
  }

  async function persistOrWait(mark) {
    saving = true;
    try {
      const saved = navigator.locks ? await navigator.locks.request('reedglass-' + entryKey, () => remember(mark)) : remember(mark);
      retrySave = saved ? '' : mark;
    } catch { retrySave = mark; }
    finally { saving = false; }
  }

  async function release() {
    outcome = ring === current.landing ? 'catch' : 'miss';
    if (outcome === 'miss') miss();
    else if (leg === 2) await persistOrWait('line');
    if (!valid()) return;
    if (!air) { airPocket(false); return; }
    phase = 'drift-result';
    render(outcome === 'miss' ? 'again' : 'advance');
    swim([current.knots.at(-1), current.landing]);
  }

  async function weigh() {
    outcome = balance(load);
    if (outcome !== 'lifted') miss();
    else if (lift === 1 && targetPrint) await persistOrWait(targetPrint);
    if (!valid()) return;
    if (!air) { airPocket(false); return; }
    phase = 'bell-result';
    render(outcome === 'lifted' ? 'advance' : 'again');
    const bell = find('.rg-bell');
    if (motionOK() && outcome === 'lifted') {
      const rise = root.querySelector('.rg-view').clientHeight * (lift === 0 ? .14 : .17);
      bell.animate([{translate:'0 ' + rise + 'px'},{translate:'0 0'}], {duration:850,easing:'ease-out'});
    } else if (motionOK() && outcome === 'tilted') {
      bell.animate([{rotate:'0deg'},{rotate:'-9deg'},{rotate:'6deg'},{rotate:'0deg'}], {duration:550});
    }
  }

  root.addEventListener('keydown', event => {
    // Let the native slider consume arrow keys before the Village movement handler.
    if (event.target.id === 'rg-ring' && event.key.startsWith('Arrow')) event.stopPropagation();
  });
  root.addEventListener('input', event => {
    if (!valid()) { exit(); return; }
    if (phase === 'drift' && event.target.id === 'rg-ring') {
      ring = Number(event.target.value);
      syncRing();
    }
  });
  root.addEventListener('click', async event => {
    const control = event.target.closest('[data-act]');
    if (!control || control.disabled) return;
    if (!valid() || !canEnter(read())) { exit(); return; }
    const action = control.dataset.act;
    if (action === 'surface') { exit(); return; }
    if (saving) return;
    if (action === 'air-line') {
      airLine = !airLine;
      air = maxAir;
      const footer = find('.rg-air');
      footer.outerHTML = airBar();
      find('[data-act="air-line"]').focus({preventScroll:true});
      return;
    }
    if (action === 'rest') { airPocket(true); return; }
    if (action === 'resume' && phase === 'rest') {
      phase = resumePhase;
      resumePhase = '';
      if (resultPhase(phase)) {
        render(outcome === (phase === 'drift-result' ? 'catch' : 'lifted') ? 'advance' : 'again');
        return;
      }
      outcome = '';
      render(phase === 'drift' ? 'ring' : 'basket-0');
      if (phase === 'drift') showDrift();
      return;
    }
    if (action === 'reach') { enter('reach'); return; }
    if (action === 'nursery' && journal(read()).lineTied) { enter('nursery'); return; }
    if (action === 'follow') { setDrift(); return; }
    if (action === 'baskets') { setLoad(); return; }
    if (phase === 'drift') {
      if (action === 'watch') showDrift();
      if (action === 'release') release();
      if (action === 'plus' || action === 'minus') {
        ring = Math.max(0, Math.min(lastKnot, ring + (action === 'plus' ? 1 : -1)));
        syncRing();
      }
    } else if (phase === 'load') {
      if (action.startsWith('scoop-')) { scoop = Number(action.slice(6)); syncLoad(); }
      if (action === 'undo' && load.moves.length) {
        const [i, count] = load.moves.at(-1);
        moveShells(find('[data-act="basket-' + i + '"] .rg-pan'), find('.rg-loose-shells'), count);
        undo(load); syncLoad();
      }
      if (action.startsWith('basket-')) {
        const i = Number(action.slice(7));
        if (drop(load,i,scoop)) {
          moveShells(find('.rg-loose-shells'), control.querySelector('.rg-pan'), scoop);
          if (loose(load) < scoop) scoop = 1;
          syncLoad();
          if (motionOK()) control.querySelector('.rg-pan').animate([{scale:'.93'},{scale:'1'}],{duration:230});
        }
      }
      if (action === 'weigh') weigh();
    } else if (action === 'again') {
      phase = room === 'reach' ? 'drift' : 'load';
      render(phase === 'drift' ? 'ring' : 'basket-0');
      if (phase === 'drift') showDrift();
    } else if (action === 'advance') {
      if (retrySave) {
        await persistOrWait(retrySave);
        if (!valid()) return;
        if (retrySave) { render('advance'); return; }
      }
      if (room === 'reach') {
        if (leg === 2) enter('nursery');
        else { leg++; setDrift(); }
      } else if (lift === 0) { lift++; setLoad(); }
      else { phase = 'complete'; render(); }
    }
  });
  render();
}
