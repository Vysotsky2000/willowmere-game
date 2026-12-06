/* East Village fights run on the room's own stage. The chapter controller
   settles a whole encounter in the active profile before this view offers Continue. */
(function (root) {
  'use strict';
  const formation = root.WillowmereRatPack;
  const gear = root.WillowmereInventory;
  const foes = {
    briar: {name:'Oven Briar', art:'/east-village/art/fight-oven-briar.svg', hp:5},
    stalker: {name:'Wellroot Stalker', art:'/east-village/art/fight-wellroot.svg', hp:5},
    guardian: {name:'Bellbound Root', art:'/east-village/art/fight-bellbound.svg', hp:14}
  };
  const streets = [['stalker'], ['briar','stalker'], ['briar'], ['stalker','briar']];
  const arenas={street:'East Village · Night lane',oven:'Brina’s bakery · Oven room',guardian:'Beneath the well · Bell chamber'};
  const areas = [[7,8],[9,7],[8,8],[9,8],[6,9],[7,7],[8,6]];
  let active = null;

  function shuffled(list) {
    const copy = [...list];
    for (let i=copy.length-1;i>0;i--) {
      const j = Math.floor(Math.random()*(i+1));
      [copy[i],copy[j]] = [copy[j],copy[i]];
    }
    return copy;
  }
  function options(value, step) {
    return shuffled([value, value-step, value+step]);
  }
  function makePack(kind, save, serial) {
    const family = kind === 'street' ? streets[Math.abs(serial)%streets.length] : [kind === 'oven' ? 'briar' : 'guardian'];
    const members = family.map((type,i) => ({
      ...foes[type], type, id:'foe-'+i, lane:i ? 'far' : 'near', maxHp:foes[type].hp,
      turns:0, areaCards:shuffled(areas), defense:null
    }));
    return {members, targetId:members[0].id, chargeId:null,
      bow:gear.itemById(gear.wornId(save,'weapon'))?.attackMode === 'ranged'};
  }
  function exercise(foe) {
    const exposed = foe.type === 'guardian' && foe.hp <= foe.maxHp/2;
    const subtract = foe.type === 'stalker' || exposed && !foe.rang;
    if (subtract) {
      // Retrying or reselecting a foe keeps its clue and its answer together.
      foe.defense ||= root.WillowmereLegacyEncounters.defenseQuestion();
      const {a,b} = foe.defense;
      return {...foe.defense,subtract,exposed,text:a+' − '+b};
    }
    const [a,b] = foe.areaCards[foe.turns % foe.areaCards.length];
    return {a,b,subtract,exposed,answer:a*b,text:a+' × '+b};
  }
  function button(label, fn) {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = label;
    b.addEventListener('click',fn);
    return b;
  }
  function open({kind,save,onWin,onLeave,streetIndex=0}) {
    if (active || !['oven','street','guardian'].includes(kind)) return false;
    const shield = gear.itemById(gear.wornId(save,'shield'));
    const quiet = root.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const force = Math.min(3, 1 + gear.weaponDamage(save));
    let pack = makePack(kind,save,streetIndex), footing = 3, won = false, beat = 0, pending, frozen = false;
    const stage = document.createElement('dialog');
    stage.id = 'east-combat'; stage.className = 'east-combat'; stage.dataset.kind = kind;
    stage.setAttribute('aria-labelledby','east-foe-title');
    stage.innerHTML = '<header class="east-fight-head"><div><small class="east-arena-name">'+arenas[kind]+'</small><h2 id="east-foe-title"></h2><p class="east-footing"></p></div><button type="button" class="east-withdraw">Step back</button></header>'+
      '<div class="east-fight-field" role="group" aria-label="Choose a foe"><div class="east-fighter"><canvas width="290" height="270" aria-hidden="true"></canvas></div><span class="east-strike-flare" aria-hidden="true"></span></div>'+
      '<section class="east-fight-controls"><p class="east-fight-tell" role="status"></p><div class="east-fight-actions"></div></section>';
    const el = selector => stage.querySelector(selector);
    const field = el('.east-fight-field'), actions = el('.east-fight-actions'), tell = el('.east-fight-tell'), title = el('h2');
    const slots = new Map(), heroCanvas = el('canvas');
    const view = {legacyUntimed:quiet};
    // The existing defense handles visibility, timing, gear pace and input.
    const host = {battle:view,battleDone:false,$:()=>actions,esc:s=>s,numberChoices:n=>options(n,2)};
    active = stage;
    document.body.append(stage);
    title.tabIndex=-1;
    stage.showModal();
    title.focus({preventScroll:true});
    const heroArt = new Image(), battleArt = new Image();
    const wooden = shield?.id==='wooden-shield';
    if (!pack.bow) {
      battleArt.onload = paintHero;
      battleArt.src = wooden?'/assets/asset-7e8e866e56555c1b.webp':'/assets/hero-combat-unshielded-v1.svg';
    }
    const shieldArt = shield ? new Image() : null;
    if (shieldArt && !wooden) { shieldArt.onload = paintHero; shieldArt.src = shield.picture; }
    heroArt.onload = paintHero;
    heroArt.src = '/assets/hero-walk-cloth-v2.webp';
    function paintHero() {
      if (!stage.isConnected || !heroArt.naturalWidth&&!battleArt.naturalWidth) return;
      const ctx=heroCanvas.getContext('2d'),move=stage.dataset.move;
      ctx.clearRect(0,0,heroCanvas.width,heroCanvas.height);
      const ready=move==='block'||(stage.dataset.windup==='lunge'&&move==='ready');
      if(!pack.bow&&battleArt.naturalWidth){
        // Reuse Willowmere's battle-painted stances, planting all frames on one floor line.
        const pose=footing===0?3:move==='strike'||move==='advance'?1:ready||move==='dodge'||move==='miss'?2:0;
        const atlas=[ [25,31,300,453], [402,78,420,410], wooden?[843,100,277,384]:[847,120,296,364], [1186,89,338,395] ];
        const [sx,sy,sw,sh]=atlas[pose],scale=.53;
        const w=sw*scale,h=sh*scale,x=pose===1?52:115-w/2;
        ctx.drawImage(battleArt,sx,sy,sw,sh,x,246-h,w,h);
      } else {
        root.WillowmereAppearance?.draw(ctx,{x:108,y:246,row:1,frame:1,face:'right',height:192,fallback:heroArt,grounded:true});
      }
      if(ready&&shieldArt?.complete&&shieldArt.naturalWidth){
        const h=shield.id==='buckler'?48:67;
        ctx.drawImage(shieldArt,123,128,h*shieldArt.naturalWidth/shieldArt.naturalHeight,h);
      }
    }
    function finish() {
      beat++; frozen = true; host.battleDone = true;
      stage.close();
    }
    stage.addEventListener('close',()=>{
      active = null; host.battleDone = true; stage.remove();
      onLeave?.({won});
    },{once:true});
    stage.addEventListener('cancel',e=>{ e.preventDefault(); finish(); });
    el('.east-withdraw').onclick = finish;

    function buildField() {
      field.querySelectorAll('.east-foe').forEach(node=>node.remove());
      slots.clear();
      field.dataset.size = pack.members.length;
      for (const foe of pack.members) {
        const node = button('',()=>{
          if (frozen || pack.targetId===foe.id || !formation.aim(pack,foe.id)) return;
          turn();
        });
        node.className = 'east-foe'; node.dataset.foe = foe.type;
        node.innerHTML = '<span class="east-foe-paint"><img alt="" draggable="false"><i aria-hidden="true"></i><span class="east-impact" aria-hidden="true"></span></span>'+
          '<span class="east-foe-label"><b></b><small></small><meter></meter></span>';
        node.querySelector('img').src = foe.art;
        node.querySelector('b').textContent = foe.name;
        const hp = node.querySelector('meter'); hp.max = foe.maxHp; hp.setAttribute('aria-label',foe.name+' health');
        slots.set(foe.id,node); field.append(node);
      }
    }
    function syncField() {
      for (const foe of pack.members) {
        const node = slots.get(foe.id), selected = foe.id===pack.targetId;
        node.hidden = !foe.hp && !node.classList.contains('east-foe-hit');
        node.dataset.lane = foe.lane;
        node.setAttribute('aria-pressed',String(selected));
        node.disabled = frozen || pack.members.length===1;
        const reach = pack.bow ? 'Bow reach' : foe.lane==='far' ? 'Sword · step closer' : 'Sword reach';
        node.querySelector('small').textContent = pack.members.length>1 ? reach : foe.hp+' / '+foe.maxHp+' HP';
        node.querySelector('meter').value = foe.hp;
        node.setAttribute('aria-label',foe.name+', '+foe.lane+', '+reach+', '+foe.hp+' HP');
      }
      const gauge=el('.east-footing');
      gauge.textContent='Footing '+footing+' / 3';
      gauge.dataset.pips='◆'.repeat(footing)+'◇'.repeat(3-footing);
    }
    function settle() {
      frozen = true;
      syncField();
      actions.replaceChildren();
      const receipt = onWin({kind,count:pack.members.length});
      if (!receipt) {
        tell.textContent = 'The win could not be saved.';
        actions.append(button('Save this win',settle));
        return;
      }
      won = true;
      title.textContent = kind==='guardian' ? 'The bell falls silent' : kind==='oven' ? 'The oven burns bright' : 'The street clears';
      tell.textContent = kind==='guardian' ? 'Sunlight shines between the broken roots.' :
        kind==='oven' ? 'Warm light spills back over the bread.' : 'The last root pulls away from the stones.';
      const reward = document.createElement('p');
      reward.className = 'east-payout';
      reward.textContent = '+'+receipt.silver+' silver';
      const next = button('Continue',finish); next.dataset.eastContinue = '';
      actions.append(reward,next); next.focus({preventScroll:true});
    }
    function miss(q, message) {
      --footing; beat++; frozen = true; syncField(); actions.replaceChildren();
      stage.dataset.move = 'miss';paintHero();
      tell.textContent = message+' '+q.text+' = '+q.answer+'.';
      if (footing) {
        actions.append(button('Steady yourself',()=>turn()));
      } else {
        title.textContent = 'You lose your footing';
        actions.append(button('Try again',()=>{
          footing = 3; pack = makePack(kind,save,streetIndex); buildField(); turn();
        }));
      }
    }
    function hit(foe, q) {
      const action = formation.correctAction(pack,performance.now());
      const wasExposed = q.exposed;
      const stepped = action==='step';
      const dealt = stepped ? 0 : formation.hit(pack,force);
      foe.turns++;
      foe.defense = null;
      if (!stepped && foe.type==='guardian' && wasExposed) foe.rang = !foe.rang;
      const remain = pack.members.filter(member=>member.hp>0);
      if (!foe.hp && remain.length) {
        pack.targetId = remain[0].id;
        if (remain.length===1) remain[0].lane = 'near';
      }
      const impact=slots.get(foe.id);
      if(dealt) {
        const label=impact.querySelector('.east-impact');
        label.textContent='−'+dealt;
        impact.classList.remove('east-foe-hit');void impact.offsetWidth;
        impact.classList.add('east-foe-hit');
        if(!foe.hp)impact.classList.add('east-foe-falling');
        root.setTimeout(()=>{
          impact.classList.remove('east-foe-hit','east-foe-falling');
          if(!foe.hp)impact.hidden=true;
        },quiet?100:455);
      }
      frozen = true; syncField(); actions.replaceChildren();
      stage.dataset.move = stepped ? 'advance' : q.subtract ? (shield ? 'block' : 'dodge') : pack.bow ? 'shoot' : 'strike';
      paintHero();
      tell.textContent = stepped ? 'You step within sword reach.' : !foe.hp ? foe.name+' falls back.' :
        foe.type==='briar' ? 'The flour smothers the glow. −'+dealt+' HP.' :
        q.subtract ? (shield ? 'Your shield catches it.' : 'You slip past it.')+' Counterstrike! −'+dealt+' HP.' :
        'A root binding snaps. −'+dealt+' HP.';
      if (!remain.length) { settle(); return; }
      const id = ++beat;
      root.setTimeout(()=>{if(active===stage && !host.battleDone && beat===id)turn();},quiet?600:820);
    }
    function turn() {
      const id = ++beat;
      const foe = formation.target(pack), q = exercise(foe);
      pending = q; frozen = false;
      actions.replaceChildren();
      stage.dataset.move = 'ready'; stage.dataset.phase = q.exposed ? '2' : '1';
      const patch = slots.get(foe.id).querySelector('.east-foe-paint i');
      patch.style.setProperty('--across',JSON.stringify(String(q.a)));
      patch.style.setProperty('--down',JSON.stringify(String(q.b)));
      stage.dataset.windup = q.subtract ? 'lunge' : foe.type==='briar' ? 'glow' : q.exposed ? 'ring' : 'lash';
      title.textContent = pack.members.length===1 ? foe.name : 'Roots in the lane';
      syncField(); paintHero();
      const close = !pack.bow && foe.lane==='far';
      const activeBeat = () => active===stage && !host.battleDone && id===beat && !won;
      const solve = value => {
        if (!activeBeat() || pending!==q) return;
        pending = null;
        if (value!==q.answer) miss(q,foe.type==='briar'?'The edge still glows.':'The root catches your boot.');
        else hit(foe,q);
      };
      if (q.subtract) {
        tell.textContent = foe.type==='guardian' ? 'The bell swings! '+q.a+' links, '+q.b+' pulled tight. How many are loose?' :
          'It lunges! Roots cover '+q.b+' of '+q.a+' stones. How many are clear?';
        if (close) tell.textContent = 'How many stones are clear? Find a path within sword reach.';
        const defense = close ? 'Step closer' : shield ? 'Raise your '+shield.name.toLowerCase() : foe.type==='guardian' ? 'Dodge the bell' : 'Dodge the lunge';
        root.WillowmereLegacyEncounters.askShield(host,view,{regular:true,exercise:q,name:defense,attack:'lunge',dodge:!shield,
          limit:shield?.id==='buckler'?7000:shield?.id==='runed-shield'?8000:11000}).then(result=>{
          if (!activeBeat() || result==='stale') return;
          if (result==='expired') { miss(q,'The lunge reached you.'); return; }
          solve(result==='blocked'?q.answer:NaN);
        });
      } else {
        tell.textContent = foe.type==='briar' ? 'Smother the ember patch with a flour cloth.' : q.exposed ?
          'The bell hangs loose. Cut the last rows of root knots.' : 'The roots lift the bell. Cut the rows of binding knots.';
        if (close) tell.textContent = 'Smother the glow to step within sword reach.';
        const prompt = document.createElement('p');
        prompt.className = 'east-equation'; prompt.textContent = q.text;
        const desc = document.createElement('p');
        desc.className = 'east-units'; desc.textContent = foe.type==='briar' ? 'squares to cover' : 'knots to cut';
        const picks = document.createElement('div'); picks.className = 'east-picks';
        for (const n of options(q.answer,q.a)) {
          const btn = button(String(n),()=>solve(n)); btn.dataset.eastValue = n;
          picks.append(btn);
        }
        actions.append(prompt,desc,picks);
      }
    }
    buildField(); turn();
    return true;
  }
  root.WillowmereEastCombat = Object.freeze({open});
})(typeof globalThis !== 'undefined' ? globalThis : this);
