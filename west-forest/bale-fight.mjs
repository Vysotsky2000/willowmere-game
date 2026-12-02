function rulers([length, width, height]) {
  // In the painting the near lower edge slopes down to the right. The end
  // recedes up-right; the left upright measures the third, vertical edge.
  return `<svg class="bale-rulers" viewBox="0 0 100 66" preserveAspectRatio="none" aria-hidden="true">
    <g style="--delay:0s"><path d="M7 58.8l-.5 2.8m.25-1.4 26.5 3.6m16 2.2 25.8 3.5m-.25 1.4.5-2.8"/><text x="41.5" y="68">${length}</text></g>
    <g style="--delay:.19s"><path d="m80.3 66.7 1.8 1.5m-.9-.75 6.4-6.2m6-6 5.6-5.7m-.9-.75 1.8 1.5"/><text x="92" y="61">${width}</text></g>
    <g style="--delay:.38s"><path d="M-2 22h3m-1.5 0 .3 10m.3 13.5.4 9.3m-1.5 0h3"/><text x="-.4" y="42.5">${height}</text></g>
  </svg>`;
}

function baleSound(snapped) {
  window.WillowmereBattleMusic?.effect((audio, bus) => {
    const now = audio.currentTime;
    function rustle(delay, duration, frequency, strength, type) {
      const buffer = audio.createBuffer(1, Math.ceil(audio.sampleRate * duration), audio.sampleRate);
      const samples = buffer.getChannelData(0);
      for (let i = 0; i < samples.length; i++) {
        const t = i / samples.length;
        samples[i] = (2 * Math.random() - 1) * Math.min(1, i / 38) *
          (1 - t) ** 2 * (.7 + .3 * Math.cos(t * (snapped ? 34 : 15)));
      }
      const source = audio.createBufferSource(), filter = audio.createBiquadFilter(), gain = audio.createGain();
      source.buffer = buffer;
      filter.type = type;
      filter.frequency.value = frequency;
      gain.gain.value = strength;
      source.connect(filter).connect(gain).connect(bus);
      source.onended = () => { source.disconnect(); filter.disconnect(); gain.disconnect(); };
      source.start(now + delay);
    }
    if (snapped) {
      rustle(0, .075, 3800, 1.05, 'highpass');
      rustle(.09, .10, 2300, 1.0, 'bandpass');
      rustle(.22, .43, 410, 1.4, 'lowpass');
      rustle(.31, .63, 2500, .78, 'bandpass');
    } else {
      rustle(0, .25, 950, .75, 'bandpass');
    }
  });
}

function scatter(canvas, body, reduced) {
  if (reduced) return () => {};
  const rect = canvas.getBoundingClientRect(), bale = body.getBoundingClientRect();
  const dpr = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.round(rect.width * dpr);
  canvas.height = Math.round(rect.height * dpr);
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  const w = bale.width, h = bale.height, x = bale.left - rect.left, y = bale.top - rect.top;
  const floor = y + .94 * h;
  const gold = ['#d39e4f','#f0c574','#997042','#ab803e','#d5a954'];
  const bits = Array.from({ length: 82 }, (_, i) => {
    const side = Math.random() * 2 - 1;
    return { x:x+w*(.5+side*.42), y:y+h*(.28+Math.random()*.59),
      vx:w*(side*.87+(Math.random()-.5)*.56), vy:-h*(.38+Math.random()*.85),
      ground:floor+h*(Math.random()-.34)*.27, len:w*(.009+Math.random()*.042),
      spin:Math.random()*14-7, angle:Math.random()*Math.PI, color:gold[i%gold.length] };
  });
  const start = performance.now();
  let frame;
  function draw(time) {
    const t = (time - start) / 1000;
    ctx.clearRect(0, 0, rect.width, rect.height);
    // Four broken cord ends whip away from the two ties before the sheaves fall.
    for (const [i, tie] of [.20,.20,.62,.62].entries()) {
      const delay = i < 2 ? 0 : .085, age = t - delay;
      if (age < 0 || age > .62) continue;
      const dir = i % 2 ? 1 : -1, k = age / .62;
      const px = x + w * (tie + dir * .25 * k), py = y + h * (.54 + .40*k*k);
      ctx.save();
      ctx.translate(px, py); ctx.rotate(dir * k * 3); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0,0);
      ctx.quadraticCurveTo(dir*w*(.07+.12*k), dir*h*.09, w*.04, dir*h*(.18+.06*k));
      ctx.strokeStyle = '#422b18'; ctx.lineWidth = 3.3; ctx.stroke();
      ctx.strokeStyle = '#c19b63'; ctx.lineWidth = .9; ctx.setLineDash([2,2]); ctx.stroke();
      ctx.restore();
    }
    const air = Math.max(0, t - .15), g = h * 3.9;
    for (const bit of bits) {
      if (!air) break;
      const land = (-bit.vy + Math.sqrt(bit.vy**2 + 2*g*(bit.ground-bit.y))) / g;
      const fly = Math.min(land, air), skid = Math.min(.16, Math.max(0, air-land));
      const bx = bit.x + bit.vx*(fly+skid*.26);
      const by = bit.y + bit.vy*fly + .5*g*fly*fly;
      const a = air < land ? bit.angle + bit.spin*fly : bit.angle*.26;
      ctx.beginPath(); ctx.moveTo(bx,by);
      ctx.lineTo(bx+Math.cos(a)*bit.len,by+Math.sin(a)*bit.len);
      ctx.strokeStyle=bit.color; ctx.lineWidth=1.05; ctx.stroke();
    }
    if (t < 1.65) frame=requestAnimationFrame(draw);
  }
  frame=requestAnimationFrame(draw);
  return () => cancelAnimationFrame(frame);
}

export function faceBale({ fight, sheet, panel, show, close, settle, paint }) {
  const volume = fight.dims.reduce((a, b) => a*b, 1);
  sheet.classList.add('bale-dialog');
  sheet.setAttribute('aria-labelledby','bale-name');
  panel.onclick = null;
  show(`<section class="bale-fight">
    <div class="bale-heading"><h2 id="bale-name" tabindex="-1">Evil Hay Bale</h2>
    <div class="bale-rule" aria-hidden="true"><i></i></div><p>Find its volume.</p></div>
    <button type="button" class="bale-spot" aria-label="Evil Hay Bale. Length ${fight.dims[0]}, width ${fight.dims[1]}, height ${fight.dims[2]}">
    <img class="bale-fallen" src="bale-art/fallen.svg" alt=""><span class="bale-body">
    <img class="bale-skin" src="bale-art/bound.svg" alt="">${rulers(fight.dims)}</span></button>
    <canvas class="bale-scatter" aria-hidden="true"></canvas>
    <div class="bale-tray"><p class="bale-tap-cue" aria-hidden="true">Tap the bale</p><div class="bale-numbers">${fight.answers.map(n =>
      `<button type="button" aria-pressed="false" data-bale-answer="${n}">${n}</button>`).join('')}</div>
    <button type="button" class="bale-retreat"><span aria-hidden="true">↶</span>Retreat</button></div>
    <span class="bale-live" role="status"></span></section>`);
  const arena = panel.querySelector('.bale-fight'), target = arena.querySelector('.bale-spot');
  const buttons = [...arena.querySelectorAll('[data-bale-answer]')];
  arena.style.setProperty('--bale-room', 'url("' + paint + '")');
  const status = arena.querySelector('.bale-live');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const listeners = new AbortController(), options = {signal:listeners.signal};
  let selected = null, drag = null, won = false, disposed = false, suppressClick = null;
  let hintTimer, finishTimer, stopScatter, returning;
  function select(button, tap = false) {
    selected = button;
    arena.classList.toggle('bale-armed', !!button && tap);
    for (const b of buttons) b.setAttribute('aria-pressed', String(b === button));
    if (button && tap) status.textContent = 'Tap the bale.';
  }
  function release() {
    if (!drag) return;
    const {button, id} = drag;
    drag = null;
    if (button.hasPointerCapture(id)) button.releasePointerCapture(id);
    button.style.removeProperty('transform');
    button.classList.remove('moving');
  }
  function dispose() {
    if (disposed) return;
    disposed = true;
    listeners.abort();
    clearTimeout(hintTimer);
    clearTimeout(finishTimer);
    stopScatter?.(); returning?.cancel(); release();
    sheet.classList.remove('bale-dialog');
    sheet.removeAttribute('aria-labelledby');
    arena.remove();
  }
  function retreat() {
    if (won) return;
    try { settle(fight.id, 'retreated'); } catch { /* Leaving is always possible. */ }
    dispose(); close();
  }
  function drop(button, dx, dy) {
    if (won || !button || disposed) return;
    select(null);
    if (Number(button.dataset.baleAnswer) === volume) {
      let receipt;
      try {
        receipt=settle(fight.id, 'won');
        if (!receipt) { dispose(); close(); return; }
      } catch {
        status.textContent = 'Saving failed. Try again.';
        status.classList.add('bale-save-error');
        return;
      }
      won = true;
      status.classList.remove('bale-save-error');
      status.textContent = 'The twine snaps. The bale collapses.';
      if(typeof receipt==='object')arena.querySelector('.bale-tray').insertAdjacentHTML('afterend',window.WillowmereSixWin.panel(receipt));
      stopScatter = scatter(arena.querySelector('canvas'), arena.querySelector('.bale-body'), reduced);
      arena.classList.remove('bale-miss');
      arena.classList.add('bale-won');
      for (const b of [...buttons, target, arena.querySelector('.bale-retreat')]) b.disabled = true;
      baleSound(true);
      finishTimer = setTimeout(() => { dispose(); close(); }, 2450);
      return;
    }
    baleSound(false);
    status.textContent = 'The bale shudders. Check all three edges.';
    clearTimeout(hintTimer);
    arena.classList.remove('bale-miss'); void arena.offsetWidth;
    arena.classList.add('bale-miss');
    hintTimer = setTimeout(() => arena.classList.remove('bale-miss'), 1250);
    if (!reduced) returning = button.animate([
      {transform:`translate(${dx}px,${dy}px) rotate(-6deg) scale(.9)`},
      {transform:`translate(${dx*.42}px,${dy*.65-20}px) rotate(7deg)`,offset:.44},
      {transform:'none'}
    ], {duration:460,easing:'ease-out'});
  }
  function pointerDown(event) {
    const button = event.target.closest('[data-bale-answer]');
    if (!button || won || drag || !event.isPrimary || event.button !== 0) return;
    returning?.cancel(); suppressClick = null;
    drag = {button, id:event.pointerId, x:event.clientX, y:event.clientY, moved:false};
    button.setPointerCapture(event.pointerId);
  }
  function pointerMove(event) {
    if (drag?.id !== event.pointerId) return;
    const dx = event.clientX-drag.x, dy = event.clientY-drag.y;
    if (!drag.moved && Math.hypot(dx,dy) < 7) return;
    drag.moved = true;
    select(drag.button);
    drag.button.classList.add('moving');
    drag.button.style.transform = `translate(${dx}px,${dy}px) scale(1.05)`;
  }
  function pointerUp(event) {
    if (drag?.id !== event.pointerId) return;
    const {button, x, y, moved} = drag;
    release();
    if (!moved) return;
    suppressClick = button;
    const hit = target.getBoundingClientRect();
    if (event.clientX >= hit.left-5 && event.clientX <= hit.right+5 &&
        event.clientY >= hit.top-10 && event.clientY <= hit.bottom+10) {
      drop(button, event.clientX-x, event.clientY-y);
    } else select(null);
  }
  arena.addEventListener('pointerdown',pointerDown,options);
  arena.addEventListener('pointermove',pointerMove,options);
  arena.addEventListener('pointerup',pointerUp,options);
  function cancelDrag(event) {
    if (drag?.id === event.pointerId) { release(); select(null); }
  }
  arena.addEventListener('pointercancel',cancelDrag,options);
  arena.addEventListener('lostpointercapture',cancelDrag,options);
  arena.addEventListener('click',event => {
    if (won) return;
    const button = event.target.closest('[data-bale-answer]');
    if (suppressClick && button === suppressClick && event.detail) { suppressClick = null; return; }
    if (button) {
      select(button, true);
      if (!event.detail) target.focus({preventScroll:true});
    }
    else if (target.contains(event.target) && selected) {
      const choice = selected, a=target.getBoundingClientRect(), b=choice.getBoundingClientRect();
      drop(choice, (a.left+a.width/2)-(b.left+b.width/2), (a.top+a.height/2)-(b.top+b.height/2));
      if (!event.detail && !won && !disposed) choice.focus({preventScroll:true});
    } else if (event.target.closest('.bale-retreat')) retreat();
  },options);
  sheet.addEventListener('cancel',event => { event.preventDefault(); retreat(); },options);
  sheet.addEventListener('close', dispose, options);
  window.addEventListener('blur', () => { release(); select(null); }, options);
  arena.querySelector('h2').focus({preventScroll:true});
}
