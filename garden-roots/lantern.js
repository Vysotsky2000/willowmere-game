/* The lantern and the moth travel together. The number stays under the player's finger. */
(() => {
  'use strict';
  const dialog = document.querySelector('#moth-nursery');
  const field = dialog.querySelector('.moth-field');
  const swarm = field.querySelector('.moth-swarm');
  const lamp = field.querySelector('.hand-lantern');
  const cage = field.querySelector('.willow-cage');
  const title = dialog.querySelector('h2');
  const status = dialog.querySelector('[role=status]');
  const next = dialog.querySelector('.moth-next');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const rounds = [
    { factor: 7, values: [42, 44, 46], goal: 1 },
    { factor: 8, values: [56, 64, 54, 68], goal: 2 },
    { factor: 7, values: [42, 49, 56, 48, 54], goal: 3 },
  ];
  const perches = [
    [24, 30],
    [73, 21],
    [70, 55],
    [26, 61],
    [49, 40],
  ];
  const home = [16, 85],
    nest = [81, 84];
  let round, caught, total, busy, gesture, timer, finish, checkpoint;
  function place(el, x, y) {
    el.style.left = x + '%';
    el.style.top = y + '%';
  }
  function resetDemo() {
    field.classList.remove('demonstrating');
    field.querySelector('.moth-trace')?.remove();
  }
  function demonstrate() {
    const first = swarm.querySelector('[data-value="42"]');
    const trace = document.createElement('span');
    trace.className = 'moth-trace';
    trace.setAttribute('aria-hidden', 'true');
    field.append(trace);
    // Repeat a silent lantern → moth → cage gesture until the first touch.
    const p = first.style;
    for (const el of [trace, lamp]) {
      el.style.setProperty('--first-x', p.left);
      el.style.setProperty('--first-y', p.top);
    }
    field.classList.add('demonstrating');
  }
  function render() {
    const r = rounds[round];
    caught = 0;
    busy = false;
    title.textContent = 'Catch the multiples of ' + r.factor;
    dialog.querySelector('.moth-count').textContent = '0 / ' + r.goal;
    dialog.querySelector('.moth-round').textContent = 'Round ' + (round + 1) + ' of ' + rounds.length;
    status.textContent =
      round === 0 ? 'Bring the lantern close.' : 'Lure ' + r.goal + ' moths to the cage.';
    swarm.replaceChildren();
    place(lamp, ...home);
    const values = [...r.values];
    for (let i = values.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [values[i], values[j]] = [values[j], values[i]];
    }
    values.forEach((value, i) => {
      const moth = document.createElement('button');
      moth.type = 'button';
      moth.className = 'number-moth';
      moth.dataset.value = value;
      moth.setAttribute('aria-label', 'Moth ' + value);
      moth.innerHTML = '<i aria-hidden="true"></i><b>' + value + '</b>';
      place(moth, ...perches[i]);
      moth.style.setProperty('--delay', -i * 0.86 + 's');
      moth.onclick = (e) => {
        if (e.detail === 0) lure(moth);
      };
      swarm.append(moth);
    });
    if (round === 0) demonstrate();
  }
  function finishGame() {
    const result = finish();
    title.textContent = result.title;
    status.textContent = result.clue;
    next.textContent = result.action;
    next.hidden = false;
    next.onclick = () => {
      dialog.close();
      result.open();
    };
    if (!result.saved) next.onclick = finishGame;
    dialog.querySelector('.moth-round').textContent = 'Lantern moths';
    swarm.replaceChildren();
    next.focus({ preventScroll: true });
  }
  function settleMoth(slot) {
    const settled = document.createElement('i');
    settled.style.left = 14 + (slot % 3) * 17 + '%';
    settled.style.top = 40 + Math.floor(slot / 3) * 18 + '%';
    settled.style.transform = 'rotate(' + (slot * 13 - 20) + 'deg)';
    cage.append(settled);
  }
  function nextRound() {
    if (round + 1 === rounds.length) {
      round++;
      finishGame();
      return;
    }
    if (!checkpoint(round + 1)) {
      busy = true;
      status.textContent = 'Could not save this round. Try again.';
      next.textContent = 'Retry save';
      next.hidden = false;
      next.onclick = nextRound;
      next.focus({ preventScroll: true });
      return;
    }
    round++;
    const focus = document.activeElement === next;
    next.hidden = true;
    render();
    if (focus) title.focus({ preventScroll: true });
  }
  function lure(moth) {
    if (busy || !moth || moth.disabled || !dialog.open) return;
    resetDemo();
    const r = rounds[round];
    const x = parseFloat(moth.style.left),
      y = parseFloat(moth.style.top);
    place(lamp, x, y + 7);
    moth.classList.remove('held');
    const correct = Number(moth.dataset.value) % r.factor === 0;
    if (!correct) {
      moth.classList.remove('startled');
      void moth.offsetWidth;
      moth.classList.add('startled');
      status.textContent = moth.dataset.value + ' flutters away. Try another moth.';
      return;
    }
    busy = true;
    moth.disabled = true;
    moth.classList.add('following');
    moth.querySelector('b').hidden = true;
    caught++;
    total++;
    dialog.querySelector('.moth-count').textContent = caught + ' / ' + r.goal;
    status.textContent = moth.dataset.value + ' follows the light.';
    timer = setTimeout(
      () => {
        place(lamp, ...nest);
        place(moth, nest[0], nest[1] - 1);
        timer = setTimeout(
          () => {
            settleMoth(total - 1);
            moth.remove();
            place(lamp, ...home);
            busy = false;
            if (caught === r.goal) nextRound();
            else status.textContent = r.goal - caught === 1 ? 'One more moth.' : 'Two more moths.';
          },
          motion.matches ? 0 : 620,
        );
      },
      motion.matches ? 0 : 200,
    );
  }
  function target(x, y) {
    return document.elementFromPoint(x, y)?.closest('.number-moth:not(:disabled)');
  }
  function release() {
    if (gesture?.held) gesture.held.classList.remove('held');
    gesture = null;
  }
  field.onpointerdown = (e) => {
    if (busy || gesture || !next.hidden || e.button !== 0) return;
    resetDemo();
    gesture = { id: e.pointerId, held: null };
    field.setPointerCapture(e.pointerId);
    track(e);
  };
  function track(e) {
    if (gesture?.id !== e.pointerId) return;
    const hit = target(e.clientX, e.clientY);
    if (gesture.held !== hit) {
      gesture.held?.classList.remove('held');
      hit?.classList.add('held');
      gesture.held = hit;
    }
    const b = field.getBoundingClientRect();
    place(
      lamp,
      Math.max(4, Math.min(96, ((e.clientX - b.left) / b.width) * 100)),
      Math.max(5, Math.min(95, ((e.clientY - b.top) / b.height) * 100 + 5)),
    );
  }
  field.onpointermove = track;
  field.onpointerup = (e) => {
    if (gesture?.id !== e.pointerId) return;
    const hit = target(e.clientX, e.clientY);
    release();
    if (hit) lure(hit);
    else place(lamp, ...home);
  };
  field.onpointercancel = () => {
    release();
    place(lamp, ...home);
  };
  dialog.querySelector('.moth-back').onclick = () => dialog.close();
  dialog.addEventListener('close', () => {
    clearTimeout(timer);
    resetDemo();
    release();
    busy = false;
  });
  window.WillowmereMothLantern = {
    open(onFinish, { resume = 0, checkpoint: saveRound = () => true } = {}) {
      if (dialog.open) return;
      round = resume;
      total = rounds.slice(0, round).reduce((count, r) => count + r.goal, 0);
      finish = onFinish;
      checkpoint = saveRound;
      cage.replaceChildren();
      for (let i = 0; i < total; i++) settleMoth(i);
      next.hidden = true;
      dialog.showModal();
      if (round === rounds.length) {
        dialog.querySelector('.moth-count').textContent = '3 / 3';
        finishGame();
      } else {
        render();
        title.focus({ preventScroll: true });
      }
    },
  };
})();
