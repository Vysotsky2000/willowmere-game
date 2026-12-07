/* The Oven Briar armors itself from live embers. A fitted damp cloth cuts off its fuel. */
(function (root) {
  'use strict';

  // One small transparent particle layer. Its irregular coals carry no quantity information.
  function scatterEmbers(canvas) {
    const ink = canvas.getContext('2d');
    const {width:w, height:h} = canvas;
    const glow = (x,y,r,inner,outer) => {
      const light = ink.createRadialGradient(x,y,0,x,y,r);
      light.addColorStop(0,inner); light.addColorStop(1,outer);
      ink.fillStyle = light; ink.fillRect(x-r,y-r,2*r,2*r);
    };
    for (let i=0;i<60;i++) {
      const x = Math.random()*w, y = Math.random()*h, r = 3+Math.random()*18;
      glow(x,y,r,'rgba(246,90,24,.9)','rgba(126,35,7,0)');
    }
    for (let i=0;i<950;i++) {
      const x = Math.random()*w, y = Math.random()*h;
      const r = .6+Math.random()*2.2;
      ink.fillStyle = i%7 ? 'rgba(32,20,17,.7)' : 'rgba(156,139,112,.7)';
      ink.beginPath(); ink.moveTo(x-r,y+.5*r); ink.lineTo(x+.3*r,y-r);
      ink.lineTo(x+r,y-.4*r); ink.lineTo(x+.7*r,y+.7*r); ink.fill();
    }
    for (let i=0;i<90;i++) {
      const x = Math.random()*w, y=Math.random()*h;
      glow(x,y,1+Math.random()*2,'#ffe297','rgba(255,97,11,0)');
    }
  }

  function start(ctx) {
    const {stage, props, actions, tell} = ctx;
    const patch = ctx.button('', cover);
    patch.className = 'oven-ember-patch';
    patch.innerHTML = '<canvas class="oven-coals" width="180" height="100" aria-hidden="true"></canvas>' +
      '<span class="oven-spread-cloth" aria-hidden="true"></span><span class="oven-steam" aria-hidden="true"></span>' +
      '<span class="oven-dimension oven-width"></span><span class="oven-dimension oven-depth"></span>';
    scatterEmbers(patch.querySelector('canvas'));
    const sparks = document.createElement('span');
    sparks.className = 'oven-ember-fan';
    sparks.setAttribute('aria-hidden', 'true');
    props.append(sparks, patch);
    let q, selected, picks, ghost;

    function choose(n) {
      selected = n;
      for (const cloth of picks.children) {
        cloth.setAttribute('aria-pressed', String(Number(cloth.dataset.eastValue) === n));
      }
      tell.textContent = 'Tap the ember patch to lay your cloth.';
      patch.setAttribute('aria-label', 'Cover the ember patch with the ' + n + ' square foot cloth');
    }

    function removeGhost() {
      ghost?.remove();
      ghost = null;
    }

    function enableDrag(cloth, n) {
      let pointer = null, startX, startY, moved = false;
      cloth.addEventListener('pointerdown', e => {
        if (!e.isPrimary || e.button !== 0 || pointer !== null) return;
        pointer = e.pointerId;
        startX = e.clientX;
        startY = e.clientY;
        moved = false;
        cloth.setPointerCapture(pointer);
      });
      cloth.addEventListener('pointermove', e => {
        if (pointer !== e.pointerId || !cloth.isConnected) return;
        if (!moved && Math.hypot(e.clientX-startX, e.clientY-startY) < 6) return;
        if (!moved) {
          moved = true;
          choose(n);
          tell.textContent = 'Lay the cloth over the embers.';
          ghost = document.createElement('span');
          ghost.className = 'oven-cloth-ghost';
          ghost.textContent = n;
          ghost.setAttribute('aria-hidden', 'true');
          stage.append(ghost);
        }
        ghost.style.left = e.clientX+'px';
        ghost.style.top = e.clientY+'px';
      });
      cloth.addEventListener('pointerup', e => {
        if (pointer !== e.pointerId) return;
        pointer = null;
        if (!moved) return;
        removeGhost();
        const {left,right,top,bottom} = patch.getBoundingClientRect();
        if (e.clientX >= left && e.clientX <= right && e.clientY >= top && e.clientY <= bottom) {
          // Keep the source on the page through the touchend following this pointerup.
          root.requestAnimationFrame(() => { if (cloth.isConnected && stage.open && selected===n) cover(); });
        } else tell.textContent = 'Tap the ember patch to lay your cloth.';
      });
      cloth.addEventListener('lostpointercapture', () => {
        pointer = null;
        removeGhost();
      });
    }

    function measure(next) {
      q = next;
      selected = null;
      stage.dataset.trapBeat = 'cloth';
      ctx.scene({foe:'briar', windup:'fan', message:'Embers feed its armor. Cover the whole patch.',
        labels:{briar:'Fanning embers'}});
      patch.disabled = false;
      patch.setAttribute('aria-label', 'Ember patch, ' + q.a + ' feet by ' + q.b + ' feet');
      patch.querySelector('.oven-width').textContent = q.a + ' ft';
      patch.querySelector('.oven-depth').textContent = q.b + ' ft';
      patch.style.setProperty('--across', q.a);
      patch.style.setProperty('--deep', q.b);

      const equation = document.createElement('p');
      equation.className = 'east-equation'; equation.textContent = q.text;
      const units = document.createElement('p');
      units.className = 'east-units'; units.textContent = 'Drag a damp cloth, or tap a cloth then the patch.';
      picks = document.createElement('div');
      picks.className = 'east-picks oven-cloths';
      for (const n of ctx.options(q.answer, q.a)) {
        const cloth = ctx.button(String(n), () => choose(n));
        cloth.dataset.eastValue = n;
        cloth.setAttribute('aria-label', n + ' square foot cloth');
        cloth.setAttribute('aria-pressed', 'false');
        cloth.addEventListener('click', e => {
          if (e.detail === 0 && stage.open && cloth.isConnected) patch.focus({preventScroll:true});
        });
        enableDrag(cloth, n);
        picks.append(cloth);
      }
      actions.append(equation, units, picks);
    }

    function cover() {
      if (stage.dataset.trapBeat !== 'cloth') return;
      if (selected === null) {
        tell.textContent = 'Choose a damp cloth, then tap the patch.';
        return;
      }
      patch.disabled = true;
      if (selected !== q.answer) {
        const tooSmall = selected < q.answer;
        stage.dataset.trapBeat = tooSmall ? 'short-cloth' : 'snagged-cloth';
        ctx.miss(tooSmall ? 'The cloth leaves embers bare. Its armor grows back.' :
          'The loose hem catches on a thorn. Its armor grows back.', () => measure(q));
        return;
      }
      stage.dataset.trapBeat = 'steam';
      ctx.scene({foe:'briar', windup:'cracked', message:'Steam splits its armor. The crack is open!',
        labels:{briar:'Armor cracked'}});
      const strike = ctx.button(ctx.bow ? 'Shoot the crack' : 'Strike the crack', () => {
        if (stage.dataset.trapBeat !== 'steam') return;
        stage.dataset.trapBeat = 'struck';
        ctx.scene({foe:'briar', windup:'cracked', move:ctx.bow ? 'shoot' : 'strike',
          message:'The split bark breaks away.', labels:{briar:'Bark broken'}});
        const remaining = ctx.wound('briar', Math.max(2,ctx.force));
        if (!remaining) { ctx.win(); return; }
        root.setTimeout(() => {
          if (patch.isConnected && stage.open && stage.dataset.trapBeat === 'struck') measure(ctx.product());
        },ctx.quiet ? 0 : 350);
      });
      strike.dataset.ovenStrike = '';
      // Android can suppress the click immediately after a continuous cloth drag.
      // Keep that first deliberate tap on the opening, including its release bounds.
      strike.addEventListener('pointerup', e => {
        if (e.pointerType === 'touch' && e.isPrimary && document.elementFromPoint(e.clientX,e.clientY) === strike) {
          root.setTimeout(() => { if (strike.isConnected && stage.open) strike.click(); },0);
        }
      });
      actions.append(strike);
      strike.focus({preventScroll:true});
    }

    measure(ctx.product());
  }

  root.WillowmereOvenTrap = Object.freeze({start});
})(globalThis);
