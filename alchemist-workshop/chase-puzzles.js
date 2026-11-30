/* Close-up actions in the playable chase. Exploration, escape and rewards belong to the room. */
(() => {
  'use strict';
  const repairs = {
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
  // During the pursuit he is defending himself. These choices react to
  // attacks; the original hands-on workshop puzzles come after the rescue.
  const attacks = {
    catch1: [{kind:'fight',pattern:'venom',title:'Parry the blue vial',math:'72 − 28',choices:[34,44,54],answer:44,
      taunt:'Stay back!', hint:'Miss! Subtract the drops he spilled.',result:'You shatter his vial.'}],
    catch2: [{kind:'fight',pattern:'twins',title:'Block both vials',math:'38 + 26',choices:[54,74,64],answer:64,
      taunt:'Get away!',hint:'One got through. Add both hits.',result:'Both vials break against your guard.'}],
    attic: [{kind:'fight',pattern:'embers',title:'Dodge the ember volley',math:'7 × 8',choices:[54,56,63],answer:56,
      taunt:'You won’t get me!',hint:'The embers catch your sleeve. Count 7 groups of 8.',result:'You slip past the volley.'}],
    cellar: [{kind:'fight',pattern:'frost',title:'Break the frost blast',math:'92 − 35',choices:[47,57,67],answer:57,
      taunt:'Back, monster!',hint:'The ice drives you back. Subtract the frost you blocked.',result:'You break through the ice.'}],
    refuge: [
      {kind:'fight-pair',pattern:'twins',title:'Match two guards to block 85',math:'□ + □ = 85',choices:[28,37,48,53],answer:85,
        taunt:'Keep back!',hint:'Match his attack with two guards.',result:'Both blasts break.'},
      {kind:'fight',pattern:'frost',title:'Find the gap in the ice',math:'96 ÷ 8',choices:[16,12,10],answer:12,
        taunt:'Don’t come closer!',hint:'Ice closes the gap. Divide 96 by 8.',result:'You dash through the gap.'},
      {kind:'fight-digits',pattern:'embers',title:'Stop the last volley',math:'7 × 9 − 18',answer:45,
        taunt:'Stay away!',hint:'The last volley hits. Multiply first, then subtract 18.',result:'He can’t get past your guard.'}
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
    const mode = hooks.workshopHelp ? repairs : attacks;
    if (current || !Object.hasOwn(mode, beat)) return false;
    const series = mode[beat], origin = document.activeElement;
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
      const battle = !!t.pattern;
      modal.dataset.kind = t.kind;
      modal.dataset.phase = 'incoming';
      modal.classList.toggle('ac-fight', battle);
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

      const impact = correct => {
        if (hooks.workshopHelp) return;
        modal.dataset.phase = correct ? 'blocked' : 'hit';
        document.dispatchEvent(new CustomEvent('willowmere-chase-impact',{detail:{beat,step,correct}}));
      };
      if (battle){
        stage.classList.add('ac-battle-stage');
        stage.dataset.pattern = t.pattern;
        stage.dataset.defense = hooks.shield ? 'shield' : 'resist';
        stage.setAttribute('role','img');
        stage.setAttribute('aria-label','The alchemist launches an attack across the room.');
        const attacker = make('canvas','ac-attacker'), player = make('canvas','ac-player');
        for (const canvas of [attacker,player]) {canvas.width=160;canvas.height=160;}
        window.WillowmereChaseActors.paintAlchemist(attacker.getContext('2d'),
          {x:85,y:152,height:140,pose:'scared',flip:true});
        const atlas = new Image();
        atlas.onload = () => window.WillowmereAppearance?.draw(player.getContext('2d'),
          {x:73,y:151,face:'right',row:1,frame:1,height:136,fallback:atlas,grounded:true});
        atlas.src='/assets/hero-walk-painterly-v1.webp';
        const missiles = make('span','ac-missiles');
        const count = t.pattern === 'venom' ? 1 : t.pattern === 'twins' ? 2 : 3;
        for (let n=0;n<count;n++) missiles.append(prop('flask','ac-missile'));
        stage.append(player,attacker,missiles);
        if(hooks.shield){
          const shield=make('img','ac-shield');
          shield.src=hooks.shield.picture;shield.alt=hooks.shield.name;shield.draggable=false;
          stage.append(shield);
        }
        stage.append(make('span','ac-impact'),make('span','ac-taunt',t.taunt));
      }
      function miss(el, text = t.hint) {
        feedback.dataset.ok = 'false';
        feedback.textContent = text;
        el.animate?.([{translate:'0'},{translate:'-4px'},{translate:'4px'},{translate:'0'}],{duration:180});
        const splash = battle && hooks.onSplash?.(step);
        if (splash) feedback.textContent = text + " " + splash;
        impact(false);
      }
      function succeed() {
        if (locked) return;
        const final = step + 1 === series.length;
        const rune = battle && hooks.runeReady?.();
        if (!final && hooks.onStep?.(step + 1) === false) {
          feedback.textContent='Couldn’t save. Tap again.';
          return;
        }
        locked = true;
        back.disabled = true;
        feedback.dataset.ok = 'true';
        feedback.textContent = rune ? 'Runes lit. The next splash is weaker.' : t.result;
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
          key.setAttribute('aria-label',t.unit ? n + ' ' + t.unit : String(n));
          key.append(make('strong','',n));
          if (t.unit) key.append(make('small','',t.unit));
          controls.append(key);
        }
      }
      function ordinary(n,key) {
        if (n !== t.answer) { miss(key); return; }
        key.classList.add('ac-hit');
        succeed();
      }
      if (t.kind === 'fight') {
        options(ordinary);
      } else if (t.kind === 'deflect') {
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
      } else if (t.kind === 'weights' || t.kind === 'fight-pair') {
        if (!battle) stage.append(gate());
        const chosen = [];
        options((n,key) => {
          const ix = chosen.indexOf(n);
          if (ix >= 0) chosen.splice(ix,1); else chosen.push(n);
          for (const el of controls.children) el.setAttribute('aria-pressed',String(chosen.includes(+el.dataset.value)));
          readout.textContent = (chosen[0] ?? '□') + ' + ' + (chosen[1] ?? '□') + (battle ? ' = 85' : ' = 85 kg');
          if (chosen.length < 2) { feedback.textContent = ''; return; }
          const total = chosen[0] + chosen[1];
          if (total === t.answer) { succeed(); return; }
          miss(key,battle ? total + ' isn’t 85. Your guard breaks.' :
            total + ' kg. ' + (total < t.answer ? 'Too light.' : 'Too heavy.'));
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
      } else if (t.kind === 'wind' || t.kind === 'fight-digits') {
        if (!battle) stage.append(gate());
        const entry = make('output','ac-entry','– –');
        entry.setAttribute('aria-label',battle ? 'Hits to stop' : 'Number of links');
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
