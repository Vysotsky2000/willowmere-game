/* The combat save owns each beat. This scene owns only the time spent looking at it. */
(function () {
  'use strict';
  const beats = {
    still: {ms: 1500, sound: 'still', description: 'The Memory Thief pauses. Its fingers slip past your guard.'},
    reach: {ms: 2400, sound: 'reach', description: 'It slowly opens a hand. Its long fingers reach for your temple.'},
    strands: {ms: 2700, sound: 'draw', description: 'You pull back. Pale threads unwind from your head and slip between its fingers.'},
    sister: {ms: 4300, sound: 'portrait', description: 'Your sister smiles at you. Her short sunlit hair, freckles, and eyes are clear. A brass compass rests in her hand.'},
    dissolve: {ms: 4100, sound: 'dissolve', description: 'Her features break into glints of light. They travel into the Shade’s chest.'},
    face: {ms: 1700, sound: 'loss', text: "The Shade has stolen the memory of your sister's face."},
    purpose: {ms: 1700, sound: 'loss', text: 'It has also stolen the memory of why you came to Willowmere.'},
    empowered: {ms: 2400, sound: 'empowered', description: 'The stolen light settles in the Shade. Its body darkens around it and it rises to its full height.'},
    compass: {ms: 1800, text: "“My sister gave me this. I remember that much. But her face… Why can't I remember her face?”"},
    reason: {ms: 1500, text: '“I came here for something important. What was it?”'}
  };
  const assets = {};
  let current = null;
  const smooth = value => {
    const n = Math.min(1, Math.max(0, value));
    return n * n * (3 - 2 * n);
  };
  function preload() {
    if (assets.before) return;
    for (const [name, path] of Object.entries({
      before: '/combat/memory-sister-before.svg',
      after: '/shop/compass-girl-memory-v1.svg',
      compass: '/combat/memory-compass-in-hand.svg'
    })) {
      const image = new Image();
      assets[name] = image;
      image.src = path;
    }
  }
  function drawable(image) {
    return image && (image.tagName === 'CANVAS' || image.complete && image.naturalWidth);
  }

  // The head follows the painted battle pose, including its lean around the feet.
  function hero(ctx, M, x, y, height, strain, time, quiet) {
    const art = M.BattleArt;
    const sprite = art.heroImage(M.battle);
    const braced = strain > .4;
    const rect = art.heroRect(braced ? 2 : 0, sprite);
    const width = height * rect[2] / rect[3];
    const tilt = -strain * (.16 + (quiet ? 0 : .045 * Math.sin(time / 146)));
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);
    if (drawable(sprite)) ctx.drawImage(sprite, ...rect, -width / 2, -height, width, height);
    ctx.restore();
    const templeX = width * (braced ? -.03 : .09), templeY = -height * (braced ? .655 : .815);
    return {
      x: x + templeX * Math.cos(tilt) - templeY * Math.sin(tilt),
      y: y + templeX * Math.sin(tilt) + templeY * Math.cos(tilt)
    };
  }
  function threads(ctx, from, to, time, quiet, strength) {
    if (!strength) return;
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    for (let i = 0; i < 4; i++) {
      const drift = quiet ? 0 : Math.sin(time / 690 + i * 1.8);
      const bend = Math.max(16, Math.abs(to.x - from.x) * .19);
      const c1 = {x: from.x + bend - i * 9 + drift * 3, y: from.y - 20 - i * 2 + drift * 5};
      const c2 = {x: to.x - bend + i * 6 + drift * 3, y: to.y + 12 + i * 2 - drift * 4};
      ctx.globalAlpha = strength * (i === 0 ? .8 : .48);
      ctx.strokeStyle = i % 2 ? '#c1e6e9' : '#f7d99d';
      ctx.lineWidth = i === 0 ? 1.7 : .85;
      ctx.beginPath();
      ctx.moveTo(from.x - i, from.y + i * 1.6);
      ctx.bezierCurveTo(c1.x, c1.y, c2.x, c2.y, to.x, to.y + i);
      ctx.stroke();
      const p = quiet ? .22 * i : (time / 1320 + i / 4) % 1;
      const q = 1 - p;
      const x = q**3 * from.x + 3*q*q*p*c1.x + 3*q*p*p*c2.x + p**3 * to.x;
      const y = q**3 * from.y + 3*q*q*p*c1.y + 3*q*p*p*c2.y + p**3 * to.y;
      ctx.fillStyle = '#fff9df';
      ctx.beginPath();
      ctx.ellipse(x,y,2.4,1.3,-.25,0,Math.PI*2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Tiny chips of the actual painted cheek, eyes and hair curl into the thief.
  const flakes = [
    [.50,.19], [.56,.19], [.47,.22], [.55,.23], [.58,.17], [.52,.26], [.58,.26],
    [.46,.25], [.51,.16], [.55,.28], [.60,.21], [.49,.27], [.53,.21], [.57,.24]
  ];
  function stolenFlakes(ctx, box, heart, progress, quiet) {
    if (!drawable(assets.before) || quiet) return;
    flakes.forEach(([u,v], i) => {
      const f = smooth((progress - (i % 5) * .065) / .64);
      if (f <= 0 || f >= 1) return;
      const startX = box.x + box.w * u, startY = box.y + box.h * v;
      const curl = Math.sin(f * Math.PI);
      const x = startX + (heart.x - startX) * f + curl * ((i % 4) - 1) * 11;
      const y = startY + (heart.y - startY) * f - curl * (26 + i);
      const size = (7 + i % 6) * (1 - f * .65);
      ctx.save();
      ctx.translate(x,y);
      ctx.rotate(f * (i % 2 ? 1.4 : -.9));
      ctx.globalAlpha = Math.min(1, curl * 2.4);
      ctx.beginPath();
      ctx.moveTo(-size,-size * .30); ctx.lineTo(size * .65,-size * .60);
      ctx.lineTo(size * .85,size * .12); ctx.lineTo(-size * .33,size * .6);
      ctx.closePath(); ctx.clip();
      ctx.drawImage(assets.before, u * 532 - 13,v * 650 - 8,26,16,-size,-size * .6,size * 2,size * 1.2);
      ctx.fillStyle = 'rgba(255,230,161,' + f * .85 + ')';
      ctx.fillRect(-size,-size,size * 2,size * 2);
      ctx.restore();
    });
  }
  function paint(scene) {
    const {ctx, M, phase, elapsed: t, quiet} = scene;
    const w = scene.w, h = scene.h;
    const p = quiet ? 1 : smooth(t / beats[phase].ms);
    const floor = h * .71;
    const unit = Math.min(w, h * .73);
    const pulling = ['strands','sister','dissolve','face','purpose'].includes(phase);
    const empowered = phase === 'empowered' || phase === 'face' || phase === 'purpose';
    ctx.clearRect(0,0,w,h);
    const glow = ctx.createLinearGradient(0,0,0,h);
    const dark = phase === 'purpose' ? .64 : .30;
    glow.addColorStop(0, 'rgba(5,12,22,.58)');
    glow.addColorStop(.54, 'rgba(6,15,23,' + dark + ')');
    glow.addColorStop(1, 'rgba(3,10,16,.91)');
    ctx.fillStyle = glow;
    ctx.fillRect(0,0,w,h);
    if (phase === 'compass' || phase === 'reason') return;

    const heroX = w * .5 - unit * .25;
    const thiefX = w * .5 + unit * .29;
    const thiefH = Math.min(h * .53, unit * 1.02);
    ctx.fillStyle = 'rgba(4,8,11,.48)';
    for (const x of [heroX, thiefX]) {
      ctx.beginPath(); ctx.ellipse(x,floor,unit * .115,unit * .013,0,0,Math.PI*2); ctx.fill();
    }
    const strain = phase === 'strands' ? p : pulling ? 1 : phase === 'empowered' ? 1-p : 0;
    const temple = hero(ctx,M,heroX,floor,unit * .61,strain,t,quiet);
    const reach = phase === 'reach' ? p : pulling ? 1 : phase === 'empowered' ? 1-p : 0;
    const thief = window.WillowmereMemoryThiefArt.draw(ctx, {
      x: thiefX, y: floor, height: thiefH * (phase === 'empowered' ? 1 + .07*p : 1),
      time: quiet ? 0 : scene.clock + t, reach, empowered, quiet
    });
    const strength = phase === 'strands' ? smooth(p/.35) : phase === 'sister' ? 1 : phase === 'dissolve' ? 1-p : 0;
    if (thief?.hand) threads(ctx,temple,thief.hand,t,quiet,strength);
    const memory = scene.portrait;
    if (['sister','dissolve','face','purpose'].includes(phase)) {
      const box = scene.memoryBox;
      const intro = phase === 'sister' ? (quiet ? 1 : smooth(t/580)) : 1;
      const presence = phase === 'purpose' ? .36 : phase === 'face' ? .82 : 1;
      memory.style.opacity = String(intro * presence);
      const erased = phase === 'sister' ? 0 : phase === 'dissolve' ? (quiet ? 1 : smooth((t-250)/2700)) : 1;
      scene.after.style.opacity = String(erased);
      if (phase === 'dissolve' && thief?.heart) {
        const layer=scene.lightCtx;
        layer.clearRect(0,0,w,h);
        stolenFlakes(layer, box, thief.heart, t/beats.dissolve.ms, quiet);
      }
    }
  }
  function resize(scene) {
    const box = scene.node.getBoundingClientRect();
    const {width:w, height:h} = box;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    scene.w = w; scene.h = h;
    for (const canvas of [scene.canvas, scene.light]) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.getContext('2d').setTransform(dpr,0,0,dpr,0,0);
    }
    const portrait = scene.portrait.getBoundingClientRect();
    scene.memoryBox = {x:portrait.x-box.x, y:portrait.y-box.y, w:portrait.width,h:portrait.height};
  }
  function close() {
    if (!current) return;
    const s = current;
    current = null;
    window.cancelAnimationFrame(s.frame);
    s.observer.disconnect();
    document.removeEventListener('visibilitychange',s.visibility);
    s.node.close();
    s.node.remove();
  }
  function mount(M) {
    const node = document.createElement('dialog');
    node.id = 'memory-thief-scene';
    node.setAttribute('aria-label','The Memory Thief');
    node.innerHTML = '<canvas class="memory-scene-stage" aria-hidden="true"></canvas>'+
      '<div class="memory-scene-portrait" aria-hidden="true"><img class="memory-scene-before" alt=""><img class="memory-scene-after" alt=""></div>'+
      '<canvas class="memory-scene-light" aria-hidden="true"></canvas>'+
      '<img class="memory-scene-compass" alt="Your gloved hand holds your sister’s open brass compass over the moonlit cobbles.">'+
      '<div class="memory-scene-caption" aria-live="polite" aria-atomic="true"><p></p></div>'+
      '<div class="memory-scene-action"><button type="button" class="memory-scene-next" hidden>Continue</button></div>';
    if(M.memoryReplay&&!M.memorySurprise){
      const leave=document.createElement('button');
      leave.type='button';leave.className='memory-replay-leave';leave.textContent='Leave replay';
      leave.onclick=M.leaveMemoryReplay;node.append(leave);
    }
    node.addEventListener('cancel',e => e.preventDefault());
    document.body.append(node);
    node.showModal();
    const s = {
      M, node,
      quiet: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
      canvas: node.querySelector('.memory-scene-stage'), light: node.querySelector('.memory-scene-light'),
      portrait: node.querySelector('.memory-scene-portrait'), after: node.querySelector('.memory-scene-after'),
      caption: node.querySelector('.memory-scene-caption p'), next: node.querySelector('button'),
      clock: 0, frame: 0
    };
    s.ctx = s.canvas.getContext('2d');
    s.lightCtx = s.light.getContext('2d');
    node.querySelector('.memory-scene-before').src = assets.before.src;
    s.after.src = assets.after.src;
    node.querySelector('.memory-scene-compass').src = assets.compass.src;
    s.observer = new ResizeObserver(() => {resize(s); if (s.phase) paint(s);});
    s.observer.observe(node);
    s.visibility = () => {s.last = null;};
    document.addEventListener('visibilitychange',s.visibility);
    resize(s);
    return s;
  }
  function play(M, phase, next) {
    const beat = beats[phase];
    if (!beat) throw Error('Unknown Memory Thief scene ' + phase);
    preload();
    const scene = current || (current = mount(M));
    window.cancelAnimationFrame(scene.frame);
    scene.clock += scene.elapsed || 0;
    scene.phase = phase;
    scene.elapsed = 0;
    scene.last = null;
    scene.node.dataset.phase = phase;
    scene.portrait.style.opacity = '0';
    scene.after.style.opacity = phase === 'face' || phase === 'purpose' ? '1' : '0';
    scene.lightCtx.clearRect(0,0,scene.w,scene.h);
    scene.caption.textContent = beat.text || beat.description;
    scene.next.hidden = true;
    scene.next.textContent = phase === 'reason' ? 'Put the compass away' : 'Continue';
    scene.node.focus({preventScroll:true});
    const acted = () => {
      if (scene !== current || scene.phase !== phase || scene.advanced) return;
      scene.advanced = true;
      if (phase === 'empowered') window.WillowmereBattleMusic?.memoryBeat('fight');
      next();
    };
    scene.advanced = false;
    scene.next.onclick = acted;
    if (beat.sound) window.WillowmereBattleMusic?.memoryBeat(beat.sound);
    function frame(now) {
      if (scene !== current || scene.phase !== phase) return;
      if (!document.hidden) {
        const waitForPortrait = phase === 'sister' && !assets.before.complete;
        if (scene.last !== null && !waitForPortrait) scene.elapsed += Math.min(100, now-scene.last);
        scene.last = now;
        paint(scene);
        if (scene.elapsed >= beat.ms) {
          if (!beat.text) {acted(); return;}
          if (scene.next.hidden) {
            scene.next.hidden = false;
            scene.next.focus({preventScroll:true});
          }
          // A reading beat holds a still picture until the reader continues.
          return;
        }
      }
      scene.frame = window.requestAnimationFrame(frame);
    }
    resize(scene);
    paint(scene);
    scene.frame = window.requestAnimationFrame(frame);
  }
  window.WillowmereThiefScene = Object.freeze({play, close, preload});
})();
