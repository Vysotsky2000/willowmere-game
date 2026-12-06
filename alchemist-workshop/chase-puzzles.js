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
  // Combat uses the two actors in the room. Only arithmetic and touch targets live in the HUD.
  const attacks = {
    catch1: [{pattern:'venom',input:'parry',title:'Deflect the leaking vial.',math:'72 − 28',sourceLabels:['72','−28'],
      choices:[34,44,54],answer:44,taunt:'Stay back!',miss:'The vial grazes you.',win:'Vial deflected.'}],
    catch2: [{pattern:'twins',input:'combine',title:'Deflect with tens and ones.',math:'38 + 26',sourceLabels:['38','26'],
      choices:[50,60,70,2,4,6],answer:64,taunt:'Get away!',miss:'One vial gets through.',win:'Both vials break.'}],
    attic: [{pattern:'embers',input:'target',title:'Tap the burst to dodge.',math:'7 × 8 embers',sourceLabels:['7 × 8'],
      choices:[54,56,63],answer:56,taunt:'You won’t get me!',miss:'Sparks catch your sleeve.',win:'You slip past the embers.'}],
    cellar: [{pattern:'frost',input:'target',title:'Step through the ice.',math:'84 shards ÷ 6 waves',sourceLabels:['84 ÷ 6'],
      choices:[12,16,14],answer:14,taunt:'Back, monster!',miss:'Ice shuts the path.',win:'You clear the ice.'}],
    refuge: [
      {pattern:'twins',input:'pair',title:'Split the blast in two.',math:'□ + □ = 85',sourceLabels:['85'],
        choices:[28,37,48,53],answer:85,taunt:'Keep back!',miss:'The blast hits you.',win:'Both blasts break.'},
      {pattern:'frost',input:'target',title:'Find the path through the ice.',math:'96 shards ÷ 8 waves',sourceLabels:['96 ÷ 8'],
        choices:[16,12,10],answer:12,taunt:'Don’t come closer!',miss:'Frost seals the gap.',win:'You dash through.'},
      {pattern:'embers',input:'digits',title:'Stop the last volley.',math:'7 × 9 − 18',sourceLabels:['7 × 9','−18'],
        choices:[],answer:45,taunt:'Stay away!',miss:'Embers slip past.',win:'The last volley breaks.'}
    ]
  };
  let fight = null;
  let worldButtons = [];
  function combatState(){
    if (!fight) return null;
    const {action,beat,step,phase,stamp,choice,lane,shield,pausedAt} = fight;
    return {beat,step,phase,choice,lane,shield,elapsed:(pausedAt ?? performance.now())-stamp,
      pattern:action.pattern,input:action.input,sourceLabels:action.sourceLabels,choices:action.choices,taunt:action.taunt};
  }
  function positionTargets(points){
    if (!worldButtons.length) return;
    const arriving=fight.phase==='incoming' && combatState().elapsed<720;
    worldButtons.forEach((key,i)=>{
      const p=points?.[i];
      key.hidden=arriving || !p || !Number.isFinite(p.x) || !Number.isFinite(p.y);
      if (!key.hidden){
        key.style.left=Math.round(p.x)+'px';
        key.style.top=Math.round(p.y)+'px';
      }
    });
  }
  function startFight(beat,hooks){
    if (!Object.hasOwn(attacks,beat)) return false;
    const series=attacks[beat], hud=make('section','ac-combat');
    hud.id='ac-combat';
    hud.setAttribute('role','group');
    hud.setAttribute('aria-labelledby','ac-order');
    hud.dataset.beat=beat;
    hud.dataset.defense=hooks.shield?'shield':'resist';
    if(hooks.shield?.id) hud.dataset.shield=hooks.shield.id;
    const strip=make('div','ac-strip'), heading=make('div','ac-order'), formula=make('div','ac-formula');
    const choices=make('div','ac-responses'), feedback=make('div','ac-feedback'), air=make('div','ac-air');
    heading.id='ac-order';
    feedback.setAttribute('role','status');
    feedback.setAttribute('aria-live','polite');
    strip.append(heading,formula,choices,feedback);
    hud.append(air,strip);
    document.body.append(hud);
    current=hud;
    let step=Number.isInteger(hooks.step)?Math.max(0,Math.min(series.length-1,hooks.step)):0;
    let timer=0, due=0, pending=null, locked=false;

    // Suspend the same clock used by the windup, projectile and answer commit when the page is hidden.
    function cancelTimer(){clearTimeout(timer);pending=null;}
    function schedule(delay,fn){
      cancelTimer();
      pending=fn;
      due=(fight.pausedAt ?? performance.now())+delay;
      if (!document.hidden) timer=setTimeout(()=>{pending=null;fn();},Math.max(0,delay));
    }
    function visibility(){
      if (!fight) return;
      const now=performance.now();
      if (document.hidden){fight.pausedAt=now;clearTimeout(timer);}
      else if (fight.pausedAt!=null){
        const lost=now-fight.pausedAt;
        fight.stamp+=lost;fight.pausedAt=null;
        if (pending) schedule(Math.max(0,due+lost-now),pending);
      }
    }
    document.addEventListener('visibilitychange',visibility);
    function close(){
      cancelTimer();document.removeEventListener('visibilitychange',visibility);
      worldButtons=[];current=null;fight=null;hud.remove();
    }
    function phase(value){
      fight.phase=value;fight.stamp=fight.pausedAt ?? performance.now();
      hud.dataset.phase=value;
    }
    function round(){
      const t=series[step];
      let picked=[], digits='';
      locked=false;
      worldButtons=[];
      fight={beat,step,action:t,choice:null,lane:null,shield:!!hooks.shield,pausedAt:document.hidden?performance.now():null};
      phase('incoming');
      hud.dataset.input=t.input;
      hud.dataset.pattern=t.pattern;
      hud.dataset.step=String(step);
      heading.textContent=t.title;
      heading.tabIndex=-1;heading.focus({preventScroll:true});
      formula.textContent=t.math;
      feedback.textContent='';
      choices.replaceChildren();air.replaceChildren();
      function clearPicks(){
        picked=[];digits='';
        for(const el of hud.querySelectorAll('[data-value]'))el.removeAttribute('aria-pressed');
        formula.textContent=t.math;
      }
      function resolve(total){
        const ok=total===t.answer, last=step+1===series.length;
        const blocked=!!hooks.shield && t.input!=='target';
        if(ok && (last ? hooks.saveWin?.(blocked) : hooks.onStep?.(step+1,blocked))===false){
          clearPicks();locked=false;feedback.textContent='Couldn’t save. Try again.';return;
        }
        phase(ok?'blocked':'hit');
        feedback.dataset.ok=String(ok);
        const guard=ok && blocked && hooks.runeReady?.();
        const splash=!ok && hooks.onSplash?.(step);
        feedback.textContent=ok ? (guard?'Runes lit. The next splash is weaker.':t.win) : t.miss+' '+(splash || 'Try again.');
        if(ok && last && hooks.streakPanel){
          const result=hooks.streakPanel();
          if(result)feedback.insertAdjacentHTML('afterend',result);
        }
        document.dispatchEvent(new CustomEvent('willowmere-chase-impact',{detail:{beat,step,correct:ok}}));
        if(!ok){
          clearPicks();locked=false;
          schedule(660,()=>{fight.choice=null;fight.lane=null;phase('incoming');});
          return;
        }
        schedule(880,()=>{
          if(!last){step++;round();return;}
          if(hooks.onSuccess?.()===false){round();feedback.textContent='Couldn’t save. Try again.';return;}
          close();
        });
      }
      function submit(total,lane=null){
        if(locked)return;
        locked=true;
        cancelTimer();
        function accepted(){
          if(fight.phase==='hit')phase('incoming');
          fight.choice=total;fight.lane=lane;
          const wait=870-combatState().elapsed;
          if(wait>0)schedule(wait,()=>resolve(total));else resolve(total);
        }
        const stagger=fight.phase==='hit'?230-combatState().elapsed:0;
        if(stagger>0)schedule(stagger,accepted);else accepted();
      }
      function enterDigit(n){
        if(locked)return;
        digits+=String(n);
        formula.textContent=t.math+' = '+digits.padEnd(2,'_');
        feedback.textContent='';
        if(digits.length===2) submit(Number(digits));
      }
      if(t.input==='digits'){
        for(const n of [1,2,3,4,5,6,7,8,9,0]){
          const key=button('ac-number',String(n),()=>enterDigit(n));key.dataset.digit=String(n);choices.append(key);
        }
        hud.onkeydown=e=>{
          if(/^\d$/.test(e.key) && !e.repeat){e.preventDefault();enterDigit(+e.key);}
        };
        return;
      }
      hud.onkeydown=null;
      const keys=t.choices.map((n,i)=>{
        const key=button(t.input==='target'?'ac-world-number':'ac-number',String(n),()=>{
          if(locked)return;
          if(t.input==='pair' || t.input==='combine'){
            if(picked.includes(n))picked=picked.filter(value=>value!==n);
            else if(t.input==='combine'){picked=picked.filter(value=>(value<10)!==(n<10));picked.push(n);}
            else picked.push(n);
            for(const el of keys) el.setAttribute('aria-pressed',String(picked.includes(+el.dataset.value)));
            feedback.textContent='';
            if(t.input==='pair')formula.textContent=(picked[0]??'□')+' + '+(picked[1]??'□')+' = 85';
            else {
              const tens=picked.find(value=>value>=10),ones=picked.find(value=>value<10);
              formula.textContent=t.math+' = '+(tens===undefined?'□':tens/10)+(ones??'□');
            }
            if(picked.length===2)submit(picked[0]+picked[1]);
          } else {
            key.setAttribute('aria-pressed','true');submit(n,i);
          }
        });
        key.setAttribute('aria-label',String(n));key.dataset.value=String(n);
        if(t.input==='target'){key.hidden=true;air.append(key);}else choices.append(key);
        return key;
      });
      if(t.input==='target')worldButtons=keys;
      if(t.input==='combine')formula.textContent=t.math+' = □□';
    }
    round();return true;
  }
  let current = null;
  function open(beat, hooks = {}) {
    if (current) return false;
    if (!hooks.workshopHelp) return startFight(beat,hooks);
    if (!Object.hasOwn(repairs,beat)) return false;
    const series = repairs[beat], origin = document.activeElement;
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
    modal.addEventListener('cancel', e => { e.preventDefault(); if (!locked||modal.dataset.saveRetry) leave(); });

    function render() {
      const t = series[step];
      delete modal.dataset.saveRetry;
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

      function miss(el, text = t.hint) {
        feedback.dataset.ok = 'false';
        feedback.textContent = text;
        el.animate?.([{translate:'0'},{translate:'-4px'},{translate:'4px'},{translate:'0'}],{duration:180});
      }
      function succeed() {
        if (locked) return;
        const final = step + 1 === series.length;
        if (!final && hooks.onStep?.(step + 1) === false) {
          miss(controls,'Couldn’t save. Tap again.');
          return;
        }
        if(final&&hooks.commitRepair&&hooks.commitRepair()===false){
          locked=true;
          back.disabled=false;
          modal.dataset.saveRetry='1';
          back.onclick=()=>leave();
          feedback.dataset.ok='false';feedback.textContent='The repair couldn’t save.';
          const retry=button('ac-pour','Try saving again',()=>{locked=false;succeed();});
          controls.replaceChildren(retry);retry.focus({preventScroll:true});
          return;
        }
        locked = true;
        back.disabled = true;
        feedback.dataset.ok = 'true';
        feedback.textContent = final&&hooks.resultText?hooks.resultText:t.result;
        delete modal.dataset.saveRetry;
        if(final&&hooks.onRepairSettled){
          readout.hidden=true;
          controls.classList.add('ac-repair-finished');
          heading.textContent='Repair complete';
          feedback.classList.add('ac-result');
        }
        modal.classList.add('ac-solved');
        const delay = matchMedia('(prefers-reduced-motion: reduce)').matches ? 320 : (final&&hooks.onRepairSettled?1080:860);
        timer = setTimeout(() => {
          if (current !== modal) return;
          if (!final) { step++; render(); return; }
          if(hooks.onRepairSettled){leave(true);hooks.onRepairSettled();return;}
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
  window.WillowmereChasePuzzles = {open,positionTargets,get combat() {return combatState();},get active() { return current !== null; }};
})();
