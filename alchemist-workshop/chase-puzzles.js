/* Close-up actions in the playable chase. Exploration, escape and rewards belong to the room. */
(() => {
  'use strict';
  const actions = {
    catch1: [{kind:'deflect', title:'Knock the leaking vial aside', math:'72 mL − 28 mL', choices:[34,44,54], answer:44, unit:'mL', hint:'28 mL spilled. How much is left?', result:'The vial shatters.'}],
    catch2: [{kind:'catch', title:'Catch both streams in one flask', math:'38 mL + 26 mL', choices:[54,74,64], answer:64, unit:'mL', hint:'Add the two streams.', result:'You catch the spill.'}],
    attic: [{kind:'brace', title:'Brace the falling rack', math:'7 trays × 8 bottles', choices:[54,56,63], answer:56, unit:'bottles', hint:'The brace must hold all seven trays.', result:'The rack holds.'}],
    cellar: [{kind:'drain', title:'Drain the pressure', math:'92 → 35', choices:[47,57,67], answer:57, unit:'bar', hint:'Leave 35 bar in the pipe.', result:'The water falls.'}],
    refuge: [
      {kind:'weights', title:'Lift the grate with two weights', math:'□ + □ = 85 kg', choices:[28,37,48,53], answer:85, unit:'kg', hint:'Find two weights that add to 85.', result:'The grate lifts.'},
      {kind:'pour', title:'Cool the smoking winch', math:'96 L ÷ 8 jars', choices:[8,10,12,14,16], answer:12, unit:'L', hint:'Share the water equally between eight jars.', result:'Steam clears the winch.'},
      {kind:'wind', title:'Wind in the loose chain', math:'7 × 9 − 18', answer:45, hint:'Seven coils of nine links. Eighteen are wound.', result:'The chain pulls clear.'}
    ]
  };
  const art = name => '/alchemist-workshop/chase-' + name + '.svg';
  const make = (tag, cls, text) => {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text !== undefined) el.textContent = text;
    return el;
  };
  function button(cls, label, fn) {
    const el = make('button', cls, label);
    el.type = 'button';
    el.addEventListener('click', fn);
    return el;
  }
  function prop(name, cls = '') {
    const el = make('img', 'ac-prop ' + cls);
    el.src = art(name);
    el.alt = '';
    el.draggable = false;
    return el;
  }
  function gate() {
    // Animate the iron grille inside its fixed timber frame; both layers use the original alpha.
    const unit = make('span','ac-gate');
    const slide = make('span','ac-gate-slot');
    slide.append(prop('grate','ac-iron'));
    unit.append(slide,prop('grate','ac-posts'));
    return unit;
  }
  let current = null;
  function open(beat, hooks = {}) {
    if (current || !Object.hasOwn(actions, beat)) return false;
    const series = actions[beat], origin = document.activeElement;
    let step = Number.isInteger(hooks.step) ? Math.min(Math.max(0, hooks.step), series.length - 1) : 0;
    let timer = 0, locked = false;
    const modal = make('dialog', 'ac-action');
    modal.setAttribute('aria-labelledby', 'ac-title');
    modal.dataset.beat = beat;
    document.body.append(modal);
    current = modal;
    function leave(finished = false) {
      if (current !== modal) return;
      clearTimeout(timer);
      current = null;
      modal.close();
      modal.remove();
      if (!finished) hooks.onExit?.();
      if (origin?.isConnected) origin.focus({preventScroll:true});
    }
    modal.addEventListener('cancel', e => { e.preventDefault(); if (!locked) leave(); });

    function render() {
      const t = series[step];
      modal.dataset.kind = t.kind;
      modal.dataset.step = String(step);
      modal.classList.remove('ac-solved');
      modal.replaceChildren();
      locked = false;
      const frame = make('section','ac-frame');
      const heading = make('h2','ac-title',t.title);
      heading.id = 'ac-title';
      heading.tabIndex = -1;
      const back = button('ac-back', '×', () => { if (!locked) leave(); });
      back.setAttribute('aria-label','Step back');
      const readout = make('div','ac-math',t.math);
      const stage = make('div','ac-stage');
      const controls = make('div','ac-choices');
      const feedback = make('div','ac-feedback');
      feedback.setAttribute('role','status');
      feedback.setAttribute('aria-live','polite');
      frame.append(back,heading,readout,stage,controls,feedback);
      modal.append(frame);

      const impact = correct => document.dispatchEvent(new CustomEvent('willowmere-chase-impact',{detail:{beat,step,correct}}));
      function miss(el, text = t.hint) {
        feedback.dataset.ok = 'false';
        feedback.textContent = text;
        el.animate?.([{translate:'0'},{translate:'-4px'},{translate:'4px'},{translate:'0'}],{duration:180});
        impact(false);
      }
      function succeed() {
        if (locked) return;
        const final = step + 1 === series.length;
        if (!final && hooks.onStep?.(step + 1) === false) {
          miss(controls,'Couldn’t save. Tap again.');
          return;
        }
        locked = true;
        back.disabled = true;
        feedback.dataset.ok = 'true';
        feedback.textContent = t.result;
        modal.classList.add('ac-solved');
        impact(true);
        const delay = matchMedia('(prefers-reduced-motion: reduce)').matches ? 320 : 860;
        timer = setTimeout(() => {
          if (current !== modal) return;
          if (!final) { step++; render(); return; }
          if (hooks.onSuccess?.() === false) {
            render();
            modal.querySelector('.ac-feedback').textContent = 'Couldn’t save. Try again.';
          } else leave(true);
        },delay);
      }
      function options(onPick) {
        for (const n of t.choices) {
          const key = button('ac-key',undefined,() => { if (!locked) onPick(n,key); });
          key.dataset.value = String(n);
          key.setAttribute('aria-label',n + ' ' + t.unit);
          key.append(make('strong','',n),make('small','',t.unit));
          controls.append(key);
        }
      }
      function ordinary(n,key) {
        if (n !== t.answer) { miss(key); return; }
        key.classList.add('ac-hit');
        succeed();
      }
      if (t.kind === 'deflect') {
        controls.classList.add('ac-flasks');
        stage.hidden = true;
        options(ordinary);
        for (const key of controls.children) {
          const bottle = make('span','ac-bottle');
          bottle.setAttribute('aria-hidden','true');
          bottle.append(prop('flask','ac-whole'));
          for (let n = 0; n < 4; n++) bottle.append(prop('flask','ac-shard s' + n));
          key.prepend(bottle);
        }
      } else if (t.kind === 'catch') {
        const streams = make('div','ac-mix');
        streams.append(prop('flask','ac-source-left'),prop('flask','ac-source-right'),
          make('i','ac-flow-left'),make('i','ac-flow-right'),prop('flask','ac-catch-pot'));
        stage.append(streams);
        options(ordinary);
      } else if (t.kind === 'brace') {
        const board = make('div','ac-rack-set');
        board.append(prop('rack','ac-rack'),make('i','ac-beam'));
        stage.append(board);
        options(ordinary);
      } else if (t.kind === 'drain') {
        const water = make('div','ac-water');
        const wheel = prop('wheel','ac-valve');
        const pressure = make('b','ac-gauge','92 bar');
        stage.append(water,wheel,pressure);
        options((n,key) => {
          if (n === t.answer) pressure.textContent = '35 bar';
          ordinary(n,key);
        });
      } else if (t.kind === 'weights') {
        stage.append(gate());
        const chosen = [];
        options((n,key) => {
          const ix = chosen.indexOf(n);
          if (ix >= 0) chosen.splice(ix,1); else chosen.push(n);
          for (const el of controls.children) el.setAttribute('aria-pressed',String(chosen.includes(+el.dataset.value)));
          readout.textContent = (chosen[0] ?? '□') + ' + ' + (chosen[1] ?? '□') + ' = 85 kg';
          if (chosen.length < 2) { feedback.textContent = ''; return; }
          const total = chosen[0] + chosen[1];
          if (total === t.answer) { succeed(); return; }
          miss(key,total + ' kg. ' + (total < t.answer ? 'Too light.' : 'Too heavy.'));
          chosen.length = 0;
          for (const el of controls.children) el.setAttribute('aria-pressed','false');
          readout.textContent = t.math;
        });
      } else if (t.kind === 'pour') {
        const bottle = prop('flask','ac-pour-bottle');
        stage.append(prop('grate','ac-winch'),make('div','ac-steam'),bottle,make('div','ac-pour-stream'));
        let mark = 0;
        const glass = make('output','ac-setting');
        glass.setAttribute('aria-label','Water per jar');
        const setMark = index => { mark = (index + t.choices.length) % t.choices.length; glass.textContent = t.choices[mark] + ' L'; };
        const less = button('ac-turn','−',() => { if (!locked) setMark(mark - 1); });
        const more = button('ac-turn','+',() => { if (!locked) setMark(mark + 1); });
        less.setAttribute('aria-label','Less water');
        more.setAttribute('aria-label','More water');
        const pour = button('ac-pour','Pour',() => {
          if (locked) return;
          if (t.choices[mark] === t.answer) succeed(); else miss(glass);
        });
        setMark(0);
        controls.classList.add('ac-water-dial');
        controls.append(less,glass,more,pour);
      } else if (t.kind === 'wind') {
        stage.append(gate());
        const entry = make('output','ac-entry','– –');
        entry.setAttribute('aria-label','Number of links');
        stage.append(entry);
        let digits = '';
        function enter(n) {
          if (locked) return;
          if (digits.length === 2) digits = '';
          digits += n;
          entry.textContent = digits.padEnd(2,'–');
          feedback.textContent = '';
          if (digits.length === 2) {
            if (+digits === t.answer) succeed(); else miss(entry,t.hint);
          }
        }
        controls.classList.add('ac-digits');
        for (const n of [1,2,3,4,5,6,7,8,9,0]) controls.append(button('ac-digit',String(n),() => enter(n)));
        frame.addEventListener('keydown',e => {
          if (/^\d$/.test(e.key) && !e.repeat) { e.preventDefault(); enter(e.key); }
        });
      }
      if (modal.open) heading.focus({preventScroll:true});
    }
    render();
    modal.showModal();
    modal.querySelector('h2').focus({preventScroll:true});
    return true;
  }
  window.WillowmereChasePuzzles = {open,get active() { return current !== null; }};
})();
