/* Each half of Oren's grate has its own lifting chain and locks at the top. */
(() => {
  'use strict';
  const leaves = [
    {side: 'Left', caption: '7 iron bars · 8 kg each', equation: '7 × 8', choices: [64, 48, 56], slots: 1, needed: 7 * 8},
    {side: 'Right', caption: '72 kg grate · 28 kg already hung', equation: '72 − 28', choices: [18, 34, 16, 26], slots: 2, needed: 72 - 28}
  ];

  function open({stage = 0, onProgress, onComplete, onClose} = {}) {
    const previous = document.querySelector('dialog.well-weights');
    if (previous) return previous;
    let lifted = stage >= 2 ? 2 : stage === 1 ? 1 : 0;
    let selected = null;
    let hung = [];
    let drag = null;

    const dialog = document.createElement('dialog');
    dialog.className = 'well-weights';
    dialog.setAttribute('aria-labelledby', 'well-weights-heading');
    dialog.innerHTML = `
      <h2 id="well-weights-heading" tabindex="-1">The well grate</h2>
      <div class="ww-view" role="img">
        <svg class="ww-rig" viewBox="0 0 282 135" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
          <defs>
            <pattern id="ww-bars" width="8" height="9" patternUnits="userSpaceOnUse">
              <path d="M4 0v9" stroke="#151a16" stroke-width="5"/><path d="M3 0v9" stroke="#8c8d75" stroke-width="1.5"/>
            </pattern>
            <clipPath id="ww-arch"><path d="M85 124V51a56 41 0 0 1 112 0v73z"/></clipPath>
            <g id="ww-leaf"><rect width="57" height="61" fill="url(#ww-bars)"/><path d="M0 8h57M0 48h57" stroke="#222620" stroke-width="6"/><path d="M0 6h57M0 46h57" stroke="#a59975" stroke-width="1.5"/></g>
          </defs>
          <path d="M84 124V51a57 42 0 0 1 114 0v73" fill="#121713" stroke="#897c60" stroke-width="4"/>
          <path d="M76 124V51a65 50 0 0 1 130 0v73M80 120h123" fill="none" stroke="#b09b71" stroke-width="1.5"/>
          <g clip-path="url(#ww-arch)"><g class="ww-leaf ww-leaf-left"><use href="#ww-leaf" x="85" y="61"/></g>
          <g class="ww-leaf ww-leaf-right"><use href="#ww-leaf" x="142" y="61"/></g></g>
          <path d="M44 76V29a8 8 0 0 1 8-8h60v39m125 16V29a8 8 0 0 0-8-8h-59v39"
                stroke="#c4b391" fill="none" stroke-width="1.8"/>
          <g fill="#4b4838" stroke="#bbab82" stroke-width="1.5"><circle cx="51" cy="27" r="6"/><circle cx="230" cy="27" r="6"/></g>
          <g class="ww-scale ww-scale-left" transform="translate(44,76)"><path d="M0 0l-24 26h48z" fill="#242924" stroke="#b6a57d"/><path d="M-25 26h50l-5 5h-40z" fill="#79755d"/></g>
          <g class="ww-scale ww-scale-right" transform="translate(237,76)"><path d="M0 0l-24 26h48z" fill="#242924" stroke="#b6a57d"/><path d="M-25 26h50l-5 5h-40z" fill="#79755d"/><rect x="-15" y="14" width="30" height="13" rx="2" fill="#494c40" stroke="#a99b78"/><text x="0" y="24" fill="#f3e7c7" font-size="10" text-anchor="middle">28 kg</text></g>
        </svg>
      </div>
      <div class="ww-clue"><strong class="ww-equation"></strong><span class="ww-caption"></span></div>
      <p class="ww-status" role="status" aria-live="polite"></p>
      <button type="button" class="ww-pan"></button>
      <div class="ww-rack" role="group" aria-label="Loose iron weights"></div>
      <div class="ww-actions">
        <button type="button" class="ww-winch">Turn the winch</button>
        <button type="button" class="ww-close">Back to the well</button>
      </div>`;
    const el = selector => dialog.querySelector(selector);
    const pan = el('.ww-pan'), rack = el('.ww-rack'), status = el('.ww-status');
    const winch = el('.ww-winch'), heading = el('h2'), view = el('.ww-view');

    function refreshPan() {
      const leaf = leaves[lifted];
      if (!leaf) return;
      pan.replaceChildren();
      const label = document.createElement('span');
      label.textContent = leaf.side + ' pan';
      pan.append(label);
      for (let slot = 0; slot < leaf.slots; slot++) {
        const hook = document.createElement('b');
        hook.className = hung[slot] === undefined ? 'ww-hook' : 'ww-hook ww-loaded';
        hook.textContent = hung[slot] === undefined ? '+' : hung[slot] + ' kg';
        pan.append(hook);
      }
      pan.setAttribute('aria-label', 'Hang selected weight on ' + leaf.side.toLowerCase() + ' pan. ' +
        (hung.length ? hung.join(' and ') + ' kg hung.' : 'Empty.'));
      pan.classList.toggle('ww-ready', selected !== null);
      winch.disabled = hung.length !== leaf.slots;
      for (const weight of rack.querySelectorAll('button')) {
        const value = Number(weight.dataset.weight);
        weight.setAttribute('aria-pressed', String(selected === value));
        weight.classList.toggle('ww-hung', hung.includes(value));
        weight.setAttribute('aria-label', (hung.includes(value) ? 'Remove ' : 'Select ') + value + ' kg weight');
      }
    }

    function hang(value) {
      const leaf = leaves[lifted];
      if (!leaf || !leaf.choices.includes(value) || hung.includes(value)) return;
      if (hung.length === leaf.slots) {
        status.textContent = 'The pan is full. Tap a hung weight to take it off.';
        return;
      }
      delete dialog.dataset.tilt;
      hung.push(value);
      selected = null;
      status.textContent = hung.length === leaf.slots ? 'The weights are hung. Turn the winch.' : 'Hang one more weight beside it.';
      refreshPan();
    }

    function showLeaf(message) {
      dialog.dataset.lifted = String(lifted);
      delete dialog.dataset.tilt;
      const leaf = leaves[lifted];
      el('.ww-clue').hidden = pan.hidden = rack.hidden = winch.hidden = !leaf;
      rack.replaceChildren();
      selected = null;
      hung = [];
      view.setAttribute('aria-label', ['Two iron grates cover the steps. Each has a lifting pan.',
        'The left grate is raised. The right pan has a fixed weight.', 'Both grates are raised. The steps are open.'][lifted]);
      if (!leaf) {
        status.textContent = 'Both chains hold. The steps are clear.';
        return;
      }
      el('.ww-equation').textContent = leaf.equation;
      el('.ww-caption').textContent = leaf.caption;
      for (const value of leaf.choices) {
        const weight = document.createElement('button');
        weight.type = 'button';
        weight.className = 'ww-weight';
        weight.dataset.weight = String(value);
        weight.innerHTML = '<strong>' + value + '</strong><small>kg</small>';
        rack.append(weight);
      }
      status.textContent = message || (lifted ? 'Hang two weights to balance the right grate.' : 'Hang one weight to balance the left grate.');
      refreshPan();
    }

    rack.addEventListener('click', event => {
      const weight = event.target.closest('.ww-weight');
      if (!weight) return;
      const value = Number(weight.dataset.weight);
      if (hung.includes(value)) {
        delete dialog.dataset.tilt;
        hung = hung.filter(mass => mass !== value);
        selected = null;
        status.textContent = 'The weight is back on the rack.';
      } else {
        selected = selected === value ? null : value;
        status.textContent = selected === null ? 'Choose a weight.' : 'Tap the pan to hang ' + value + ' kg.';
      }
      refreshPan();
    });
    pan.addEventListener('click', () => {
      if (selected === null) status.textContent = 'Choose a loose weight, then tap the pan.';
      else hang(selected);
    });

    rack.addEventListener('pointerdown', event => {
      const weight = event.target.closest('.ww-weight');
      if (!event.isPrimary || event.button !== 0 || !weight || hung.includes(Number(weight.dataset.weight))) return;
      drag = {id: event.pointerId, weight, x: event.clientX, y: event.clientY, moving: false};
      weight.setPointerCapture(event.pointerId);
    });
    rack.addEventListener('pointermove', event => {
      if (!drag || drag.id !== event.pointerId) return;
      const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
      if (!drag.moving && Math.hypot(dx, dy) < 7) return;
      drag.moving = true;
      drag.weight.style.transform = 'translate(' + dx + 'px, ' + dy + 'px)';
      drag.weight.classList.add('ww-drag');
      pan.classList.add('ww-ready');
    });
    function endDrag(event) {
      if (!drag || drag.id !== event.pointerId) return;
      const {weight, moving} = drag;
      drag = null;
      weight.style.transform = '';
      weight.classList.remove('ww-drag');
      if (!moving) return;
      const bounds = pan.getBoundingClientRect();
      if (event.type === 'pointerup' && event.clientX >= bounds.left && event.clientX <= bounds.right &&
          event.clientY >= bounds.top && event.clientY <= bounds.bottom) hang(Number(weight.dataset.weight));
      // Pointer capture also directs the following compatibility click to the rack.
      if (event.type === 'pointerup') {
        const eatClick = click => click.stopImmediatePropagation();
        weight.addEventListener('click', eatClick, {once:true});
        setTimeout(() => weight.removeEventListener('click', eatClick), 0);
      }
      refreshPan();
    }
    rack.addEventListener('pointerup', endDrag);
    rack.addEventListener('pointercancel', endDrag);
    winch.addEventListener('click', () => {
      const leaf = leaves[lifted];
      if (!leaf || hung.length !== leaf.slots) return;
      const mass = hung.reduce((sum, weight) => sum + weight, 0);
      if (mass !== leaf.needed) {
        dialog.dataset.tilt = mass < leaf.needed ? 'light' : 'heavy';
        status.textContent = mass < leaf.needed ? 'Too light. Swap a weight on the rack.' : 'Too heavy. Swap a weight on the rack.';
        return;
      }
      const saved = lifted === 0 ? onProgress?.(1) : onComplete?.();
      if (saved === false) {
        status.textContent = 'Couldn’t save. Turn the winch again.';
        return;
      }
      lifted++;
      showLeaf(lifted === 1 ? 'The left grate lifts. Balance the right with two weights.' : '');
      (lifted === 1 ? rack.querySelector('button') : el('.ww-close')).focus({preventScroll:true});
    });
    el('.ww-close').addEventListener('click', () => dialog.close());
    dialog.addEventListener('keydown', event => event.stopPropagation());
    dialog.addEventListener('close', () => { dialog.remove(); onClose?.(); }, {once:true});
    document.body.append(dialog);
    showLeaf();
    dialog.showModal();
    heading.focus({preventScroll:true});
    return dialog;
  }
  window.WillowmereCounterweight = {open};
})();
