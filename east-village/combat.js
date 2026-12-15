/* East Village fights run on the room's own stage. The chapter controller
   settles a whole encounter in the active profile before this view offers Continue. */
(function (root) {
  'use strict';
  const gear = root.WillowmereInventory;
  const foes = {
    briar: {name:'Oven Briar', art:'/east-village/art/fight-oven-briar.svg', hp:5},
    stalker: {name:'Wellroot Stalker', art:'/east-village/art/fight-wellroot.svg', hp:5},
    guardian: {name:'Bellbound Root', art:'/east-village/art/fight-bellbound.svg', hp:14},
    thief:{name:'Memory Thief',art:'/combat/memory-thief-v1.svg',hp:9},
    toad:{name:'Briar Toad',art:'/combat/briar-toad-v1.svg',hp:5},
    pip:{name:'Culvert Shadow',art:'/combat/memory-thief-v1.svg',hp:3}
  };
  const arenas={toad:'Blackwater Row · Flooded walk',thief:'Lamplighter’s house · Shutters',street:'East Village · Night lane',oven:'Brina’s bakery · Oven room',guardian:'Beneath the well · Bell chamber',pip:'Blackwater Row · Lane drain'};
  const areas = [[7,8],[9,8],[8,8],[7,9],[6,8],[7,7],[6,9]];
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
    const offsets = shuffled([-step, step, -1, 1]);
    return shuffled([value, value + offsets[0], value + offsets[1]]);
  }
  function open({kind,save,onWin,onLeave,ringBell,onPipResult,streetIndex=0}) {
    const encounters = {toad:root.WillowmereNightFights,thief:root.WillowmereNightFights,oven:root.WillowmereOvenTrap, street:root.WillowmereLaneTrap, guardian:root.WillowmereCisternTrap};
    if (active || (kind!=='pip'&&!encounters[kind])) return false;
    const actors = kind==='street' ? ['briar','stalker'] : [kind==='oven' ? 'briar' : kind];
    // Every other lane encounter scatters the pair instead of knocking both out.
    const lanePair = kind==='street' && streetIndex%2===1 ? 2 : 1;
    const shield = gear.itemById(gear.wornId(save,'shield'));
    const bow = gear.itemById(gear.wornId(save,'weapon'))?.attackMode === 'ranged';
    const quiet = root.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const force = Math.min(3, 1 + gear.weaponDamage(save));
    let footing = 3, won = false, beat = 0, pipOutcome=null, cards = [], onRetreat = null, strideFrame=0;
    const stage = document.createElement('dialog');
    stage.id = 'east-combat'; stage.className = 'east-combat'; stage.dataset.kind = kind;
    stage.setAttribute('aria-labelledby','east-foe-title');
    stage.innerHTML = '<header class="east-fight-head"><div><small class="east-arena-name">'+arenas[kind]+'</small><h2 id="east-foe-title"></h2><p class="east-footing"></p></div><button type="button" class="east-withdraw">Step back</button></header>'+
      '<div class="east-fight-field" role="group" aria-label="Battlefield"><div class="east-fighter"><canvas width="290" height="270" aria-hidden="true"></canvas></div><div class="east-trap-props"></div><span class="east-strike-flare" aria-hidden="true"></span></div>'+
      '<section class="east-fight-controls"><p class="east-fight-tell" role="status"></p><div class="east-fight-actions"></div></section>';
    const el = selector => stage.querySelector(selector);
    const field = el('.east-fight-field'), actions = el('.east-fight-actions'), tell = el('.east-fight-tell'), title = el('h2');
    const slots = new Map(), heroCanvas = el('canvas'), props = el('.east-trap-props');
    const fightName = kind==='street' ? 'Roots in the lane' : foes[actors[0]].name;
    title.textContent = fightName;
    const view = {legacyUntimed:quiet};
    // The existing defense handles visibility, timing, gear pace and input.
    const host = {battle:view,battleDone:false,$:()=>actions,esc:s=>s,numberChoices:n=>options(n,2)};
    active = stage;
    document.body.append(stage);
    title.tabIndex=-1;
    tell.tabIndex=-1;
    stage.showModal();
    title.focus({preventScroll:true});
    const heroArt = new Image(), battleArt = new Image();
    const wooden = shield?.id==='wooden-shield';
    if (!bow) {
      battleArt.onload = paintHero;
      battleArt.src = wooden?'/assets/asset-7e8e866e56555c1b.webp':'/assets/hero-combat-unshielded-v1.svg';
    }
    const shieldArt = shield ? new Image() : null;
    if (shieldArt && (!wooden || bow)) { shieldArt.onload = paintHero; shieldArt.src = shield.picture; }
    heroArt.onload = paintHero;
    heroArt.src = '/assets/hero-walk-cloth-v2.webp';
    function paintHero(stride) {
      if (!stage.isConnected || !heroArt.naturalWidth&&!battleArt.naturalWidth) return;
      const ctx=heroCanvas.getContext('2d'),move=stage.dataset.move;
      ctx.clearRect(0,0,heroCanvas.width,heroCanvas.height);
      const defending = stage.dataset.windup==='lunge' || stage.dataset.windup==='flood';
      const ready = move==='block' || (defending && move==='ready');
      if(Number.isInteger(stride)&&heroArt.naturalWidth&&root.WillowmereAppearance?.draw(ctx,{
        x:115,y:246,row:1,frame:stride,face:'right',height:222,fallback:heroArt,grounded:true
      })) return;
      if(!bow&&battleArt.naturalWidth){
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
    function button(label, fn) {
      const node = document.createElement('button');
      node.type = 'button';
      node.textContent = label;
      node.addEventListener('click', () => {
        if (stage.open && node.isConnected && !node.disabled) fn();
      });
      return node;
    }
    function finish() {
      beat++;
      root.cancelAnimationFrame(strideFrame);
      host.battleDone = true;
      stage.close();
    }
    stage.addEventListener('close',()=>{
      active = null; host.battleDone = true; stage.remove();
      onLeave?.({won,pipOutcome});
    },{once:true});
    function retreat() {
      if (onRetreat && !won) onRetreat();
      else finish();
    }
    function allowRetreat(action) {
      onRetreat = action;
      el('.east-withdraw').hidden = !!action;
    }
    stage.addEventListener('cancel',e=>{ e.preventDefault(); retreat(); });
    el('.east-withdraw').onclick = retreat;

    function buildField() {
      field.dataset.size = actors.length;
      for (const [i,type] of actors.entries()) {
        const foe = foes[type];
        const node = document.createElement('div');
        node.className = 'east-foe';
        node.dataset.foe = type;
        node.dataset.lane = i ? 'far' : 'near';
        node.setAttribute('role','group');
        node.setAttribute('aria-label',foe.name);
        node.innerHTML = '<span class="east-foe-paint"><img alt="" draggable="false"><span class="east-impact" aria-hidden="true"></span></span>'+
          '<span class="east-foe-label"><b></b><small></small><meter></meter></span>';
        node.querySelector('img').src = foe.art;
        node.querySelector('b').textContent = foe.name;
        const meter = node.querySelector('meter');
        meter.max = foe.hp;
        meter.setAttribute('aria-label',foe.name+' health');
        slots.set(type, {node,meter});
        field.append(node);
      }
    }
    function syncFooting() {
      const gauge = el('.east-footing');
      gauge.textContent = 'Footing '+footing+' / 3';
      gauge.dataset.pips = '◆'.repeat(footing)+'◇'.repeat(3-footing);
    }
    function clearActions() {
      const current = document.activeElement;
      const usedKeyboard = current && actions.contains(current) && current.matches(':focus-visible');
      actions.replaceChildren();
      if (usedKeyboard) tell.focus({preventScroll:true});
    }
    function scene({foe,windup,move='ready',message='',labels={}}) {
      beat++;
      clearActions();
      stage.dataset.windup = windup;
      stage.dataset.move = move;
      for (const [type,{node}] of slots) {
        node.dataset.active = String(type===foe);
        node.querySelector('small').textContent = labels[type] || '';
      }
      tell.textContent = message;
      root.cancelAnimationFrame(strideFrame);
      paintHero();
      if(move==='chase'&&!quiet){
        const id=beat, start=root.performance.now();
        let painted=-1;
        const run=now=>{
          if(!stage.open||beat!==id) return;
          const time=now-start, pose=Math.floor(time/92)%4;
          if(time>=520){paintHero();return;}
          if(pose!==painted){painted=pose;paintHero(pose);}
          strideFrame=root.requestAnimationFrame(run);
        };
        strideFrame=root.requestAnimationFrame(run);
      }
    }
    function product() {
      if (!cards.length) {
        cards = shuffled(areas);
        // Lead most encounters with one of Platon’s upper-table facts.
        if (Math.random()<0.65) {
          const index = cards.indexOf(areas[Math.floor(Math.random()*2)]);
          cards.push(...cards.splice(index,1));
        }
      }
      const [a,b] = cards.pop();
      return {a,b,answer:a*b,text:a+' × '+b};
    }
    function defenseQuestion() {
      const q = root.WillowmereLegacyEncounters.defenseQuestion();
      return {...q,text:q.a+' − '+q.b};
    }
    function choices(q,unit,onPick) {
      const equation = document.createElement('p');
      equation.className = 'east-equation'; equation.textContent = q.text;
      const units = document.createElement('p');
      units.className = 'east-units'; units.textContent = unit;
      const picks = document.createElement('div');
      picks.className = 'east-picks';
      for (const n of options(q.answer,q.b)) {
        const pick = button(String(n),()=>onPick(n));
        pick.dataset.eastValue = n;
        picks.append(pick);
      }
      actions.append(equation,units,picks);
    }
    function defense(q,name,onSuccess,onMiss) {
      const id = beat;
      root.WillowmereLegacyEncounters.askShield(host,view,{
        regular:true,exercise:q,name,attack:'lunge',dodge:!shield,
        limit:shield?.id==='buckler'?7000:shield?.id==='runed-shield'?8000:11000
      }).then(result=>{
        if (!stage.open || won || beat!==id || result==='stale') return;
        if (result==='blocked') onSuccess();
        else onMiss(result);
      });
    }
    function wound(type,amount) {
      const {node,meter} = slots.get(type);
      const dealt = Math.min(meter.value,amount);
      meter.value -= dealt;
      if (dealt) {
        node.querySelector('.east-impact').textContent = '−'+dealt;
        node.classList.remove('east-foe-hit');
        void node.offsetWidth;
        node.classList.add('east-foe-hit');
        node.classList.toggle('east-foe-falling',meter.value===0);
        const sequence = node.dataset.hit = String(Number(node.dataset.hit||0)+1);
        root.setTimeout(()=>{
          if (node.dataset.hit!==sequence) return;
          node.classList.remove('east-foe-hit','east-foe-falling');
          node.hidden = meter.value===0;
        },quiet?120:stage.dataset.trapBeat==='caught'&&type==='stalker'?750:455);
      }
      return meter.value;
    }
    function miss(message,retry,onExhausted) {
      beat++;
      footing--;
      syncFooting();
      stage.dataset.move = 'miss';
      paintHero();
      tell.textContent = message;
      clearActions();
      const recover = button(footing?'Steady yourself':onExhausted?'Return to the lane':'Try again',footing?retry:onExhausted||restart);
      if (!footing && !onExhausted) title.textContent = 'You lose your footing';
      actions.append(recover);
      return footing;
    }
    function win(streetResult,revealDelay=0) {
      if (won || !stage.open) return;
      beat++;
      clearActions();
      const rewardCount = kind==='street' && streetResult!=='escaped' ? 2 : 1;
      const receipt = onWin({kind,count:rewardCount});
      if (!receipt) {
        tell.textContent = 'The win could not be saved.';
        actions.append(button('Save this win',()=>win(streetResult)));
        return;
      }
      won = true;
      if (revealDelay) root.setTimeout(()=>showPayout(streetResult,receipt),revealDelay);
      else showPayout(streetResult,receipt);
    }
    function showPayout(streetResult,receipt) {
      if (!stage.open) return;
      if(kind==='thief'||kind==='toad'){
        const release=kind==='thief';
        stage.dataset.trapBeat='won';
        title.textContent=release?'The cord breaks':'A clear crossing';
        tell.textContent=release?'Oren’s memory of Pip floats free.':'The current carries the toad off the boards.';
        el('.east-withdraw').hidden=true;
        const next=button(release?'Catch the memory':'Continue',finish);
        actions.append(next);next.focus({preventScroll:true});
        return;
      }
      if (streetResult==='escaped') stage.dataset.trapBeat = 'escaped';
      title.textContent = kind==='guardian' ? 'The bell breaks the roots' : kind==='oven' ? 'The oven burns bright' : 'The street clears';
      tell.textContent = kind==='guardian' ? 'Gold light runs through the cistern.' :
        kind==='oven' ? 'Warm light spills back over the bread.' : streetResult==='escaped' ? 'The Stalker is gone. The lane is clear.' :
        streetResult==='caught' ? 'You catch the Stalker before it reaches the drain.' : 'Both roots fall back from the steaming stones.';
      const reward = document.createElement('p');
      reward.className = 'east-payout';
      reward.textContent = '+'+receipt.silver+' silver';
      const next = button('Continue',finish);
      next.dataset.eastContinue = '';
      actions.append(reward);
      if(receipt.rootwood){
        const timber=document.createElement('p');
        timber.className='east-rootwood-payout';
        timber.textContent='+'+receipt.rootwood+' rootwood';
        actions.append(timber);
      }
      actions.append(next);
      next.focus({preventScroll:true});
    }
    function pipBattle(){
      const dog=document.createElement('span');
      dog.className='east-pip-battle-dog';
      dog.setAttribute('role','img');
      dog.setAttribute('aria-label','Pip crouches on a stone.');
      props.append(dog);
      function remember(result){
        if(pipOutcome!==null)return;
        beat++;
        clearActions();
        if(!onPipResult?.(result)){
          tell.textContent='That result could not be saved.';
          actions.append(button('Try saving again',()=>remember(result)));
          return;
        }
        pipOutcome=result;won=result;allowRetreat(null);
        if(!result){dog.classList.add('east-pip-flees');dog.setAttribute('aria-label','Pip runs from the drain.');}
        el('.east-withdraw').hidden=true;
        title.textContent=result?'Pip’s memory is safe':'Pip forgets Oren';
        tell.textContent=result?'The shadow breaks apart. At Oren’s name, Pip lifts his ears.':'The shadow takes the last thread. Pip turns and runs.';
        actions.append(button('Continue',finish));
        actions.firstChild.focus({preventScroll:true});
      }
      function loseFooting(){
        if(footing===1){
          footing=0;syncFooting();stage.dataset.move='miss';paintHero();remember(false);return;
        }
        miss('The shadow pulls the memory closer.',strike);
      }
      function strike(){
        scene({foe:'pip',windup:'reach',message:'Strike before the shadow takes Pip’s memory.'});
        const value=product();
        choices(value,'Find the product.',n=>{
          if(n!==value.answer){loseFooting();return;}
          if(wound('pip',1)===0)remember(true);
          else{
            scene({foe:'pip',windup:'reach',move:'ready',message:'The shadow lashes out.'});
            defense(defenseQuestion(),'The shadow lashes out',strike,loseFooting);
          }
        });
      }
      strike();
    }
    function restart() {
      title.textContent = fightName;
      footing = 3;
      allowRetreat(null);
      syncFooting();
      props.replaceChildren();
      for (const [type,{node,meter}] of slots) {
        node.hidden = false;
        node.classList.remove('east-foe-hit','east-foe-falling');
        delete node.dataset.hit;
        meter.value = foes[type].hp;
      }
      if(kind==='pip'){pipBattle();return;}
      encounters[kind].start({stage,field,props,actions,tell,shield,bow,force,quiet,lanePair,allowRetreat,
        button,product,defenseQuestion,choices,defense,options,scene,wound,miss,win,ringBell});
    }
    buildField();
    restart();
    return true;
  }
  root.WillowmereEastCombat = Object.freeze({open});
})(typeof globalThis !== 'undefined' ? globalThis : this);
