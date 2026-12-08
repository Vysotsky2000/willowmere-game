/* Torren's bench keeps work and arithmetic checkpoints. The shop owns the quest,
 * its reward and its save, including the final handoff. */
(function (root) {
  'use strict';

  let activeDialog = null;
  const mailStock = 14;
  const patchSize = 4;
  const fullPatches = Math.floor(mailStock / patchSize);
  const spareRings = mailStock % patchSize;
  const buckleOrders = [
    {belts:7, each:4, choices:[24,28,32]},
    {belts:6, each:3, choices:[15,18,21]}
  ];
  const art = {
    rivet: './torren-rivet.svg',
    ring: './torren-ring.svg',
    strap: './torren-strap.svg'
  };

  function restoredGroups(place, saved) {
    const empty = {place, size: place === 'racks' ? 2 : 0, groups: 0};
    if (!saved || saved.place !== place || !Number.isInteger(saved.groups) || saved.groups < 0) return empty;
    if (place === 'shelf' && saved.size === 0 && saved.groups === 0 && saved.patchesCounted === true && !saved.planned)
      return {...empty, patchesCounted:true};
    const planned = place === 'shelf' && saved.size === patchSize && saved.planned === true;
    if (saved.groups === 0 && !planned) return empty;
    const legalSize = place === 'racks' ? saved.size === 2 : [3, 4].includes(saved.size);
    const maximum = place === 'racks' ? 3 : 12 / saved.size;
    if (!legalSize || saved.groups > maximum) return empty;
    const ordersDone = place === 'racks' && saved.groups === 3 && [1,2].includes(saved.ordersDone) ? saved.ordersDone : 0;
    return {place, size: saved.size, groups: saved.groups, ...(planned ? {planned:true} : {}), ...(ordersDone ? {ordersDone} : {})};
  }

  function element(tag, cls, text) {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text) el.textContent = text;
    return el;
  }

  function picture(name, cls) {
    const img = element('img', cls);
    img.src = art[name];
    img.alt = '';
    img.draggable = false;
    return img;
  }

  function handful(kind, count) {
    const cluster = element('span', 'repair-handful');
    cluster.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < count; i++) cluster.append(picture(kind, ''));
    return cluster;
  }

  // This small, damped metal sound shares the original score's volume/mute bus.
  function ringMetal(partials, delay = 0) {
    root.WillowmereBattleMusic?.effect?.((context, output) => {
      const start = context.currentTime + delay;
      for (const [frequency, strength, duration] of partials) {
        const voice = context.createOscillator();
        const gain = context.createGain();
        voice.type = 'sine';
        voice.frequency.value = frequency;
        gain.gain.setValueAtTime(.0001, start);
        gain.gain.exponentialRampToValueAtTime(strength, start + .006);
        gain.gain.exponentialRampToValueAtTime(.0001, start + duration);
        voice.connect(gain);
        gain.connect(output);
        voice.onended = () => { voice.disconnect(); gain.disconnect(); };
        voice.start(start);
        voice.stop(start + duration);
      }
    });
  }

  function open({place, progress, onProgress, onClose, onComplete}) {
    if (activeDialog || (place !== 'racks' && place !== 'shelf')) return false;
    const mail = place === 'shelf';
    const kind = mail ? 'ring' : 'rivet';
    const saved = restoredGroups(place, progress);
    const priorFocus = document.activeElement;
    let planned = !!saved.planned;
    let ordersDone = saved.ordersDone || 0;
    let planning = mail && !saved.groups && !planned ? (saved.patchesCounted ? 'remainder' : 'patches') :
      !mail && saved.groups === 3 && ordersDone < buckleOrders.length ? 'buckles' : '';
    let planHint = '';
    let selected = saved.groups || planned ? saved.size : (mail ? 0 : 2);
    let fittedSize = saved.size;
    let groups = saved.groups;
    let mismatch = false;
    let drag = null;
    let finished = false;

    const dialog = element('dialog', 'repair-bench');
    dialog.setAttribute('aria-labelledby', 'repair-title');
    dialog.setAttribute('aria-describedby', 'repair-instruction');
    dialog.dataset.place = place;
    dialog.innerHTML = `
      <div class="repair-shell">
        <header class="repair-header">
          <div><p class="repair-quest">The Missing Buckles</p><h2 id="repair-title" tabindex="-1"></h2></div>
          <button type="button" class="repair-close" aria-label="Close workbench">Close</button>
        </header>
        <button type="button" class="repair-board" aria-describedby="repair-instruction">
          <span class="repair-pieces" aria-hidden="true"></span>
          <span class="repair-sample" aria-hidden="true" hidden>Repaired samples</span>
        </button>
        <div class="repair-tools">
          <div class="repair-tally" role="status" aria-live="polite" aria-atomic="true"><span class="repair-count"></span><span class="repair-equation"></span></div>
          <p id="repair-instruction" class="repair-instruction" aria-live="polite" aria-atomic="true"></p>
          <div class="repair-trays repair-plan" role="group" hidden></div>
          <div class="repair-trays" role="group"></div>
          <button class="repair-finish" type="button" hidden></button>
        </div>
      </div>`;
    const find = selector => dialog.querySelector(selector);
    const title = find('#repair-title');
    const board = find('.repair-board');
    const pieces = find('.repair-pieces');
    const sample = find('.repair-sample');
    const trays = find('.repair-trays:not(.repair-plan)');
    const plan = find('.repair-plan');
    const instruction = find('.repair-instruction');
    const equation = find('.repair-equation');
    const tally = find('.repair-count');
    const finish = find('.repair-finish');
    const buttons = [];
    title.textContent = mail ? 'Mend the chain shirt' : 'Fasten the buckles';
    trays.setAttribute('aria-label', mail ? 'Choose a handful of rings' : 'Choose a handful of rivets');
    finish.textContent = mail ? 'Lift the mended mail' : 'Return the buckles';
    const maxGroups = () => mail ? 12 / (fittedSize || selected || 4) : 3;
    const complete = () => groups === maxGroups() && (mail || ordersDone === buckleOrders.length);
    const activeSize = () => fittedSize || selected || 4;
    function saveProgress() {
      onProgress?.({place, size:fittedSize, groups, ...(planned ? {planned:true} : {}),
        ...(planning === 'remainder' ? {patchesCounted:true} : {}), ...(ordersDone ? {ordersDone} : {})});
    }

    function benchPieces(newGroup) {
      const layer = document.createDocumentFragment();
      if (!mail) {
        for (let row = 0; row < 3; row++) {
          const strap = picture('strap', 'repair-strap');
          strap.style.setProperty('--strap-y', (34 + row * 20) + '%');
          layer.append(strap);
        }
      }
      const weave = document.createDocumentFragment();
      const cols = mail ? 4 : 2;
      const size = activeSize();
      for (let row = 0; row < 3; row++) {
        for (let col = 0; col < cols; col++) {
          const group = mail && size === 3 ? col : row;
          const index = mail && size === 3 ? row : col;
          const locked = group < groups;
          const next = group === groups && (!mail || selected || fittedSize);
          const loose = mismatch && next && index < selected;
          const socket = element('span', 'repair-socket ' + (mail ? 'mail' : 'rivet'));
          socket.style.left = (mail ? 25 + col * 15 + (row % 2) * 2.6 : 50 + col * 10.8) + '%';
          socket.style.top = (mail ? 36 + row * 18.5 : 34 + row * 20) + '%';
          socket.style.setProperty('--tilt', (mail ? ((row + col) % 2 ? -19 : 13) : (col ? 24 : -8)) + 'deg');
          if (next) socket.classList.add('target');
          if (locked || loose) {
            socket.append(picture(kind, 'repair-fitted'));
            socket.classList.add(locked ? 'locked' : 'loose');
            if (locked && group === newGroup) socket.classList.add('seating');
          } else {
            socket.classList.add(next ? 'waiting' : 'empty');
          }
          layer.append(socket);
          if (locked && mail) {
            // Alternate the visible crossing on either side of every ring.
            // The same painted alpha passes over one neighbour and under the next.
            const arc = socket.cloneNode(true);
            arc.classList.remove('locked');
            arc.classList.add('overlink');
            weave.append(arc);
          }
        }
      }
      if (mismatch && selected > size) {
        const spare = picture(kind, 'repair-spare');
        layer.append(spare);
      }
      layer.append(weave);
      pieces.replaceChildren(layer);
    }

    function prompt() {
      if (complete()) return mail ? 'The last link holds. Lift the mail.' : 'All three buckles hold. Give them to Torren.';
      if (mismatch) {
        if (selected < fittedSize) return 'One hole is still open. Pick ' + fittedSize + ' ' + kind + 's.';
        return 'One ring is left over. Pick ' + fittedSize + ' rings.';
      }
      if (!mail && groups === 0) return 'Torren gives you 2 rivets. Tap the bright holes.';
      if (!selected) return mail ? 'Pick 3 rings to mend down, or 4 to mend across.' : 'Pick 2 rivets. Then tap a glowing hole.';
      if (mail && fittedSize === 0) return selected === 3 ? 'Tap the three bright holes to mend down.' : 'Tap the four bright holes to mend across.';
      if (mail) return activeSize() === 3 ? 'Tap the next column of holes.' : 'Tap the next row of holes.';
      return 'Tap the next buckle to fit the rivets.';
    }

    function render(newGroup) {
      const done = complete();
      const size = activeSize();
      const countLabel = mail ? (size === 3 ? 'columns' : 'rows') : 'buckles';
      const order = planning === 'buckles' ? buckleOrders[ordersDone] : null;
      if (!mail) title.textContent = order ? 'Count Torren’s order' : 'Fasten the buckles';
      tally.textContent = order ? 'New order: ' + order.belts + ' belts · ' + order.each + ' buckles each' :
        planning ? mailStock + ' rings · ' + patchSize + ' per patch' :
        groups + ' of ' + maxGroups() + ' ' + (planned ? 'patches' : countLabel);
      equation.textContent = order ? order.belts + ' × ' + order.each :
        planning ? (planning === 'patches' ? mailStock + ' ÷ ' + patchSize : mailStock + ' − ' + (fullPatches * patchSize)) :
        mail ? (planned ? (mailStock - groups * patchSize) + ' left' : groups * size + ' fitted') :
        '';
      instruction.textContent = planning ? planHint || (order ? 'How many buckles in all?' : planning === 'patches' ? 'How many full patches?' : 'How many rings are left?') :
        (planned && groups === 0 ? 'Tap the bright holes to fit the first patch.' : prompt());
      sample.hidden = !order;
      board.setAttribute('aria-label', order ? 'Repaired samples' : done ? (mail ? 'Mended chain shirt' : 'Three fastened buckles') :
        (mail ? 'Fit rings into the chain shirt' : 'Fit rivets into the buckle'));
      board.classList.remove('show-sockets');
      board.disabled = done || !!planning;
      pieces.hidden = !!planning && !order;
      trays.hidden = done || !!planning || planned;
      plan.hidden = !planning;
      finish.hidden = !done;
      for (const button of buttons) {
        button.setAttribute('aria-pressed', String(+button.dataset.size === selected));
        button.disabled = !mail && groups === 0 && +button.dataset.size !== 2;
      }
      benchPieces(newGroup);
    }

    function renderPlan(takeFocus = false) {
      if (!planning) return;
      const order = planning === 'buckles' ? buckleOrders[ordersDone] : null;
      plan.setAttribute('aria-label', order ? 'Choose the number of buckles' :
        planning === 'patches' ? 'Choose the number of full patches' : 'Choose the number of rings left');
      const choices = order ? order.choices : planning === 'patches' ? [2,3,4] : [0,1,2];
      const buttons = choices.map(value => {
        const btn = element('button', 'repair-tray');
        btn.type = 'button';
        btn.append(element('span', 'repair-tray-name', value + (order ? ' buckles' : planning === 'patches' ? ' patches' : ' left')));
        btn.addEventListener('click', () => {
          if (order) {
            if (planning !== 'buckles' || order !== buckleOrders[ordersDone]) return;
            if (value !== order.belts * order.each) {
              planHint = 'Try again. Count ' + order.each + ' buckles for each belt.'; render(); return;
            }
            ordersDone++; planHint = '';
            if (ordersDone === buckleOrders.length) planning = '';
            saveProgress();
            render();
            if (planning) renderPlan(true);
            else finish.focus({preventScroll:true});
          } else if (planning === 'patches' && value === fullPatches) {
            planning = 'remainder'; planHint = ''; saveProgress(); render(); renderPlan(true);
          } else if (planning === 'remainder' && value === spareRings) {
            planning = ''; planned = true; selected = fittedSize = patchSize; planHint = '';
            saveProgress();
            render(); board.focus({preventScroll:true});
          } else {
            planHint = planning === 'patches' ? 'Try again. Each full patch needs 4 rings.' : 'Try again. Subtract the 12 rings you used.';
            render();
          }
        });
        return btn;
      });
      plan.replaceChildren(...buttons);
      if (takeFocus) buttons[0].focus({preventScroll:true});
    }

    function choose(size) {
      if (complete() || planning || planned || (!mail && groups === 0 && size !== 2)) return;
      selected = size;
      mismatch = false;
      render();
    }

    function placeGroup() {
      if (complete() || planning) return;
      if (!selected) {
        instruction.textContent = mail ? 'Pick a handful below. Then tap the holes.' : 'Pick 2 rivets below. Then tap the holes.';
        buttons[0].focus({preventScroll: true});
        return;
      }
      if (fittedSize && selected !== fittedSize) {
        mismatch = true;
        render();
        return;
      }
      fittedSize = selected;
      const newGroup = groups++;
      mismatch = false;
      if (!mail && groups === 1) selected = 0; // The first pair was in Torren's hand.
      if (!mail && groups === maxGroups()) planning = 'buckles';
      render(newGroup);
      ringMetal([[mail ? 1110 : 690, .045, .13], [mail ? 1783 : 1103, .02, .09]]);
      saveProgress();
      if (planning) renderPlan(true);
      if (complete()) finish.focus({preventScroll: true});
    }

    function clearDrag() {
      drag?.ghost?.remove();
      drag = null;
      board.classList.remove('drop-ready');
    }

    function end(handoff) {
      if (finished || (handoff && !complete())) return;
      const afterSave = handoff ? onComplete?.() : null;
      if (afterSave === false) {
        instruction.textContent = 'Could not save the repair. Try again.';
        finish.textContent = 'Try saving again';
        finish.focus({preventScroll: true});
        return;
      }
      finished = true;
      clearDrag();
      dialog.close();
      dialog.remove();
      activeDialog = null;
      if (priorFocus?.isConnected && !priorFocus.hidden) priorFocus.focus({preventScroll: true});
      if (handoff) {
        if (mail) ringMetal([[436, .038, .9], [691, .012, .58], [1035, .007, .42]], .18);
        if (typeof afterSave === 'function') afterSave();
      } else onClose?.();
    }

    function overBoard(event) {
      const rect = board.getBoundingClientRect();
      return event.clientX >= rect.left && event.clientX <= rect.right && event.clientY >= rect.top && event.clientY <= rect.bottom;
    }

    // Treat the whole group as one generous drop target, including the space
    // between its holes. Keyboard and assistive clicks act on the named group.
    function landAt(event) {
      if (selected && event.detail !== 0) {
        const targets = [...pieces.querySelectorAll('.target')].map(socket => socket.getBoundingClientRect());
        if (targets.length) {
          const inside = targets.some(rect => {
            const centerX = rect.x + rect.width / 2;
            const centerY = rect.y + rect.height / 2;
            // At phone size a physical rivet can be smaller than a fingertip.
            return Math.abs(event.clientX - centerX) <= Math.max(23, rect.width * .72) &&
              Math.abs(event.clientY - centerY) <= Math.max(23, rect.height * .72);
          });
          if (!inside) {
            board.classList.remove('show-sockets');
            void board.offsetWidth; // Restart the short clue on a repeat miss.
            board.classList.add('show-sockets');
            instruction.textContent = 'Tap a glowing hole.';
            return;
          }
        }
      }
      placeGroup();
    }

    for (const size of (mail ? [3, 4] : [1, 2])) {
      const button = element('button', 'repair-tray');
      button.type = 'button';
      button.dataset.size = String(size);
      button.append(handful(kind, size), element('span', 'repair-tray-name', size + ' ' + kind + (size === 1 ? '' : 's')));
      if (mail) button.append(element('span', 'repair-direction', size === 3 ? 'Down ↓' : 'Across →'));
      // A real tap is committed on pointerup. Keyboard and assistive clicks
      // have no pointer sequence. A delayed touch click cannot re-select an
      // old handful after a drag or eat the next tap on a different tray.
      button.addEventListener('click', event => { if (event.detail === 0) choose(size); });
      button.addEventListener('pointerdown', event => {
        if (event.button !== 0 || drag) return;
        drag = {id: event.pointerId, startX: event.clientX, startY: event.clientY, ghost: null};
        button.setPointerCapture(event.pointerId);
      });
      button.addEventListener('pointermove', event => {
        if (drag?.id !== event.pointerId) return;
        if (!drag.ghost) {
          if (Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) < 7) return;
          choose(size);
          drag.ghost = handful(kind, size);
          drag.ghost.classList.add('repair-drag');
          dialog.append(drag.ghost);
        }
        drag.ghost.style.left = event.clientX + 'px';
        drag.ghost.style.top = event.clientY + 'px';
        board.classList.toggle('drop-ready', overBoard(event));
      });
      button.addEventListener('pointerup', event => {
        if (drag?.id !== event.pointerId) return;
        const moved = Boolean(drag.ghost);
        clearDrag();
        if (!moved) choose(size);
        else if (overBoard(event)) landAt({clientX: event.clientX, clientY: event.clientY, detail: 1});
      });
      button.addEventListener('pointercancel', clearDrag);
      button.addEventListener('lostpointercapture', clearDrag);
      trays.append(button);
      buttons.push(button);
    }

    board.addEventListener('click', landAt);
    find('.repair-close').addEventListener('click', () => end(false));
    finish.addEventListener('click', () => end(true));
    dialog.addEventListener('cancel', event => { event.preventDefault(); end(false); });
    dialog.addEventListener('keydown', event => {
      // The shop also responds to WASD, arrows and Escape.
      event.stopPropagation();
      if (event.key === 'Escape') { event.preventDefault(); end(false); }
    });
    dialog.addEventListener('close', () => { if (!finished) end(false); });

    render();
    renderPlan();
    activeDialog = dialog;
    document.body.append(dialog);
    dialog.showModal();
    title.focus({preventScroll: true});
    return true;
  }

  root.WillowmereRepairBench = {open, isOpen: () => Boolean(activeDialog)};
})(window);
