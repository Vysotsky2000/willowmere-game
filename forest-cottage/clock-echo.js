/* The journal's clock remembers three arithmetic catches. The cottage owns
 * the save, the actual Open Lock roll, and the consequence of turning the key. */
(function (root) {
  'use strict';
  const echoes = [
    {groups: 1, knocks: 8, remove: 5, hour: 3},
    {groups: 2, knocks: 5, remove: 4, hour: 6},
    {groups: 3, knocks: 6, remove: 6, hour: 12}
  ];
  let active = null;

  function restore(progress) {
    if (!progress || !Number.isInteger(progress.catches) || progress.catches < 0 || progress.catches > 3) {
      return {catches: 0, careful: 0, missed: false};
    }
    const {catches, careful, missed} = progress;
    return {catches, careful: Number.isInteger(careful) ? Math.max(0, Math.min(catches - 1, 2, careful)) : 0,
      missed: catches < 3 && missed === true};
  }

  function open({progress, skillBonus = 0, dc = 10, onProgress, onTurnKey, onComplete, onClose}) {
    if (active) return false;
    const origin = document.activeElement;
    let state = restore(progress);
    let hour = echoes[state.catches - 1]?.hour || 12;
    let rotation = hour % 12 * 30;
    let drag = null;
    let result = null;
    let closed = false;
    let turning = false;
    let echoesPlaying = [];
    let echoTimers = [];
    const dialog = document.createElement('dialog');
    dialog.className = 'clock-echo';
    dialog.setAttribute('aria-labelledby', 'echo-title');
    dialog.setAttribute('aria-describedby', 'echo-hint');
    dialog.innerHTML = `
      <header class="echo-header">
        <div><p>The Bellkeeper’s Cottage</p><h2 id="echo-title" tabindex="-1">Ilya’s stopped clock</h2></div>
        <button type="button" class="echo-close" aria-label="Close clock">Close</button>
      </header>
      <div class="echo-problem">
        <p class="echo-instruction">Solve. Tap the answer on the clock.</p>
        <p id="echo-equation" class="echo-equation" aria-live="polite" aria-atomic="true"></p>
      </div>
      <div class="echo-face">
        <div class="echo-dial" role="slider" tabindex="0" aria-label="Clock hand"
           aria-describedby="echo-equation echo-hint" aria-valuemin="1" aria-valuemax="12">
          <div class="echo-numerals" aria-hidden="true"></div>
          <div class="echo-axis" aria-hidden="true"><img class="echo-hand" src="./ilya-clock-hand.svg" alt="" draggable="false"></div>
        </div>
        <img class="echo-key-art" src="./ilya-winding-key.svg" alt="" draggable="false" hidden>
      </div>
      <div class="echo-work">
        <div class="echo-rubbing">
          <div class="echo-caption"><strong class="echo-catches"></strong><span class="echo-group-label"></span></div>
          <div class="echo-trace"><div class="echo-groups" aria-hidden="true"></div><button type="button" class="echo-replay">Hear the echo</button></div>
        </div>
        <p id="echo-hint" aria-live="polite" aria-atomic="true"></p>
        <div class="echo-wind">
          <button type="button" class="echo-back" aria-label="Turn hand back one hour">−</button>
          <button type="button" class="echo-seat">Set catch</button>
          <button type="button" class="echo-forward" aria-label="Turn hand ahead one hour">+</button>
        </div>
        <div class="echo-result" hidden>
          <img alt=""><div><strong class="echo-roll"></strong><span class="echo-calculation"></span></div>
        </div>
        <div class="echo-key-row" hidden><div class="echo-skill"></div><button type="button" class="echo-key">Turn the winding key</button></div>
        <button type="button" class="echo-next" hidden>Go to the mirror</button>
      </div>`;
    const get = selector => dialog.querySelector(selector);
    const dial = get('.echo-dial');
    const axis = get('.echo-axis');
    const hint = get('#echo-hint');
    const numerals = get('.echo-numerals');
    const marks = [];
    const mathBonus = () => state.catches + state.careful;
    const reduce = root.matchMedia('(prefers-reduced-motion: reduce)').matches;

    function stopEcho() {
      for (const voice of echoesPlaying) { try { voice.stop(); } catch {} }
      echoesPlaying = [];
      echoTimers.forEach(clearTimeout);
      echoTimers = [];
      get('.echo-replay').textContent = 'Hear the echo';
      dialog.querySelectorAll('.echo-sounding').forEach(group => group.classList.remove('echo-sounding'));
    }

    // Use the room score's own mute/visibility bus. Static strike groups are
    // present before and after hearing an echo, even with sound disabled.
    function sound(notes, isEcho = false) {
      root.WillowmereBattleMusic?.effect?.((ctx, output) => {
        for (const [delay, pitch, level, length] of notes) {
          const start = ctx.currentTime + delay;
          const voice = ctx.createOscillator(), gain = ctx.createGain();
          voice.type = 'sine';
          voice.frequency.value = pitch;
          gain.gain.setValueAtTime(.0001, start);
          gain.gain.exponentialRampToValueAtTime(level, start + .007);
          gain.gain.exponentialRampToValueAtTime(.0001, start + length);
          voice.connect(gain);
          gain.connect(output);
          voice.onended = () => { voice.disconnect(); gain.disconnect(); };
          if (isEcho) echoesPlaying.push(voice);
          voice.start(start);
          voice.stop(start + length);
        }
      });
    }

    function hear() {
      const echo = echoes[state.catches];
      if (!echo) return;
      stopEcho();
      const notes = [];
      for (let group = 0; group < echo.groups; group++) {
        for (let knock = 0; knock < echo.knocks; knock++) {
          const beat = group * (echo.knocks * .2 + .26) + knock * .2;
          notes.push([beat, knock === 0 ? 398 : 350, .072, .16], [beat, 677, .018, .105]);
        }
      }
      const strokes = [...dialog.querySelectorAll('.echo-strokes')];
      const markGroup = index => strokes.forEach((group, i) => group.classList.toggle('echo-sounding', reduce || i === index));
      markGroup(0);
      get('.echo-replay').textContent = 'Echo playing';
      hint.textContent = echo.groups === 1 ? 'Count the knocks, then subtract.' : 'Multiply the groups, then subtract.';
      const groupLength = echo.knocks * 200 + 260;
      if (!reduce) {
        for (let group = 1; group < echo.groups; group++) {
          echoTimers.push(setTimeout(() => markGroup(group), groupLength * group));
        }
      }
      echoTimers.push(setTimeout(stopEcho, groupLength * echo.groups));
      sound(notes, true);
    }

    function guidance() {
      if (result?.success) return 'Tick. Tock. Someone breathes behind the mirror cloth.';
      if (result) return 'The key slipped. Your three catches still hold.';
      if (state.catches === 3) return 'Midnight. The winding key fits the lock.';
      if (state.missed) return 'Try again. ' + mathHint(echoes[state.catches]);
      if (state.catches > 0) return 'Catch ' + state.catches + ' locked. Solve the next one.';
      return 'Tap a number or drag the hand.';
    }

    function mathHint(echo) {
      return echo.groups === 1 ? 'Take away ' + echo.remove + '.' : 'Multiply first. Then take away ' + echo.remove + '.';
    }

    function updateHand() {
      axis.style.transform = 'rotate(' + rotation + 'deg)';
      dial.setAttribute('aria-valuenow', String(hour));
      dial.setAttribute('aria-valuetext', hour + ' o’clock');
      const seatButton = get('.echo-seat');
      seatButton.textContent = 'Set to ' + hour;
      for (let i = 1; i <= 12; i++) {
        marks[i].classList.toggle('current', hour === i);
        marks[i].classList.toggle('latched', echoes.slice(0, state.catches).some(echo => echo.hour === i));
      }
    }

    function draw() {
      const echo = echoes[state.catches];
      const winding = !echo;
      get('#echo-title').textContent = result?.success ? 'The clock breathes again' : 'Ilya’s stopped clock';
      get('.echo-problem').hidden = winding;
      get('.echo-rubbing').hidden = winding;
      get('.echo-wind').hidden = winding;
      get('.echo-key-art').hidden = false;
      dialog.dataset.winding = String(winding);
      get('.echo-key-row').hidden = !winding || result?.success === true;
      get('.echo-next').hidden = !result?.success;
      get('.echo-result').hidden = !result;
      get('.echo-key').textContent = result ? 'Turn the key again' : 'Turn the winding key';
      get('.echo-skill').textContent = 'Open Lock · DC ' + dc + '   ·   Echo +' + mathBonus();
      dial.tabIndex = winding ? -1 : 0;
      dial.setAttribute('aria-disabled', String(winding));
      dial.setAttribute('aria-describedby', winding ? 'echo-hint' : 'echo-equation echo-hint');
      if (echo) {
        get('.echo-catches').textContent = 'Catch ' + (state.catches + 1) + ' of 3';
        get('#echo-equation').textContent = (echo.groups === 1 ? String(echo.knocks) : echo.groups + ' × ' + echo.knocks) + ' − ' + echo.remove + ' = ?';
        get('.echo-group-label').textContent = echo.groups === 1 ? echo.knocks + ' knocks' : echo.groups + ' groups of ' + echo.knocks;
        const trace = get('.echo-groups');
        trace.replaceChildren();
        for (let group = 0; group < echo.groups; group++) {
          const strokes = document.createElement('span');
          strokes.className = 'echo-strokes';
          for (let n = 0; n < echo.knocks; n++) strokes.append(document.createElement('i'));
          trace.append(strokes);
        }
      }
      if (result) {
        if (!get('.echo-result img').hasAttribute('src')) get('.echo-result img').src = '/assets/carved-d20-still.webp';
        get('.echo-roll').textContent = result.total + ' against ' + dc + ' · ' + (result.success ? 'Clock wound' : 'Lock held');
        const skill = result.skillBonus ?? skillBonus;
        get('.echo-calculation').textContent = result.roll + ' on the die ' + (skill < 0 ? '− ' : '+ ') + Math.abs(skill) +
          ' skill + ' + result.mathBonus + ' echo';
      }
      hint.textContent = guidance();
      updateHand();
    }

    function record(next) {
      if (onProgress?.({...next}) === false) {
        hint.textContent = 'The catch could not be saved. Try again.';
        return false;
      }
      state = next;
      return true;
    }

    function setHour(next, tick = true) {
      if (state.catches === 3 || next === hour) return;
      let delta = (next - hour + 12) % 12;
      if (delta > 6) delta -= 12;
      rotation += delta * 30;
      hour = next;
      updateHand();
      if (!state.missed) hint.textContent = 'Press Set to ' + hour + ' when ready.';
      if (tick) sound([[0, 905, .027, .065]]);
    }

    function seat() {
      const echo = echoes[state.catches];
      if (!echo) return;
      stopEcho();
      if (hour !== echo.hour) {
        if (!state.missed && !record({...state, missed: true})) return;
        hint.textContent = 'Not ' + hour + '. ' + mathHint(echo);
        sound([[0, 168, .035, .095]]);
        return;
      }
      const next = {catches: state.catches + 1, careful: state.careful + (state.catches > 0 && !state.missed ? 1 : 0), missed: false};
      if (!record(next)) return;
      sound([[0, 740, .065, .15], [.032, 423, .035, .23]]);
      draw();
      if (state.catches === 3) get('.echo-key').focus({preventScroll: true});
      else dial.focus({preventScroll: true});
    }

    function turnKey() {
      if (turning || state.catches !== 3 || result?.success) return;
      turning = true;
      const roll = onTurnKey?.({mathBonus: mathBonus()});
      if (!roll) { end(false); return; }
      result = roll;
      turning = false;
      if (!reduce) get('.echo-key-art').animate([{rotate: '0deg'}, {rotate: '32deg'}, {rotate: '0deg'}], {duration: 425});
      if (result.success) sound([[0, 261, .063, .35], [.26, 207, .041, .37], [.62, 349, .032, .8]]);
      else sound([[0, 171, .05, .18], [.09, 128, .021, .14]]);
      draw();
      (result.success ? get('.echo-next') : get('.echo-key')).focus({preventScroll: true});
    }

    function end(proceed) {
      if (closed) return;
      closed = true;
      stopEcho();
      dialog.close();
      dialog.remove();
      active = null;
      if (origin?.isConnected) origin.focus({preventScroll: true});
      if (proceed) onComplete?.();
      else onClose?.();
    }

    for (let h = 1; h <= 12; h++) {
      const mark = document.createElement('span');
      mark.className = 'echo-hour';
      mark.dataset.hour = String(h);
      mark.textContent = String(h);
      const angle = h * Math.PI / 6;
      mark.style.left = (50 + 42.55 * Math.sin(angle)) + '%';
      mark.style.top = (50 - 42.55 * Math.cos(angle)) + '%';
      numerals.append(mark);
      marks[h] = mark;
    }
    function point(event) {
      const rect = dial.getBoundingClientRect();
      const x = event.clientX - rect.left - rect.width / 2, y = event.clientY - rect.top - rect.height / 2;
      if (Math.hypot(x, y) < rect.width * .12) return;
      const nearest = Math.round(Math.atan2(x, -y) * 6 / Math.PI);
      setHour((nearest + 12) % 12 || 12);
    }
    dial.addEventListener('pointerdown', event => {
      if (event.button !== 0 || state.catches === 3 || drag !== null) return;
      drag = event.pointerId;
      dial.setPointerCapture(drag);
      dial.focus({preventScroll: true});
      point(event);
    });
    dial.addEventListener('pointermove', event => { if (event.pointerId === drag) point(event); });
    dial.addEventListener('pointerup', event => { if (event.pointerId === drag) { point(event); drag = null; } });
    dial.addEventListener('lostpointercapture', () => { drag = null; });
    dial.addEventListener('pointercancel', () => { drag = null; });
    dial.addEventListener('keydown', event => {
      if (state.catches === 3) return;
      if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') setHour((hour + 10) % 12 + 1);
      else if (event.key === 'ArrowRight' || event.key === 'ArrowUp') setHour(hour % 12 + 1);
      else if (event.key === 'Home') setHour(1);
      else if (event.key === 'End') setHour(12);
      else if (event.key === 'Enter' || event.key === ' ') seat();
      else return;
      event.preventDefault();
    });
    // Android may omit the compatibility click immediately after dragging the
    // clock hand. Handle a real stationary release once; a keyboard or screen
    // reader activates the same button through its native non-pointer click.
    function discardReleasedClick() {
      // A native compatibility click can target the room beneath a dialog
      // removed during pointerup. Let the next genuine gesture through.
      const controller = new AbortController();
      const options = {capture: true, signal: controller.signal};
      root.addEventListener('pointerdown', () => controller.abort(), options);
      root.addEventListener('click', event => {
        if (event.detail) { event.preventDefault(); event.stopImmediatePropagation(); }
        controller.abort();
      }, options);
      setTimeout(() => controller.abort(), 600);
    }

    function activate(selector, action) {
      const button = get(selector);
      let press = null;
      button.addEventListener('pointerdown', event => {
        if (event.button === 0 && event.isPrimary) press = {id: event.pointerId, x: event.clientX, y: event.clientY};
      });
      button.addEventListener('pointercancel', () => { press = null; });
      button.addEventListener('pointerup', event => {
        const start = press;
        press = null;
        if (start?.id === event.pointerId && Math.hypot(start.x - event.clientX, start.y - event.clientY) < 12) {
          action();
          if (closed) discardReleasedClick();
        }
      });
      button.addEventListener('click', event => { if (event.detail === 0) action(); });
    }
    activate('.echo-close', () => end(false));
    activate('.echo-back', () => setHour((hour + 10) % 12 + 1));
    activate('.echo-forward', () => setHour(hour % 12 + 1));
    activate('.echo-seat', seat);
    activate('.echo-key', turnKey);
    activate('.echo-next', () => end(true));
    activate('.echo-replay', hear);
    dialog.addEventListener('keydown', event => {
      event.stopPropagation();
      if (event.key === 'Escape') { event.preventDefault(); end(false); }
    });
    dialog.addEventListener('cancel', event => { event.preventDefault(); end(false); });
    dialog.addEventListener('close', () => { if (!closed) end(false); });
    draw();
    active = dialog;
    document.body.append(dialog);
    dialog.showModal();
    get('#echo-title').focus({preventScroll: true});
    return true;
  }

  root.WillowmereClockEcho = {open, isOpen: () => Boolean(active)};
})(window);
