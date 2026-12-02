/* The pack uses the ordinary battle atlas and moonlit road. Tap regions stay
 * anchored at each rat's feet while its painted silhouette moves independently. */
(function (root) {
  'use strict';
  const api = root.WillowmereRatPack;
  const hero = {x: .18, y: .69};
  // Every slot keeps space for a 44px tap and its health/range label after
  // an approach. Leave the lower quarter free for the open shield prompt.
  const duoPlaces = {
    biter:  {near:{x:.50, y:.655, width:.31}},
    runner: {far:{x:.65, y:.505, width:.24}, near:{x:.805, y:.598, width:.285}}
  };
  const fourPlaces = {
    biter:  {near:{x:.49, y:.655, width:.29}},
    runner: {far:{x:.52, y:.479, width:.22}, near:{x:.46, y:.492, width:.255}},
    lurker: {far:{x:.835, y:.479, width:.215}, near:{x:.785, y:.502, width:.25}},
    brute:  {far:{x:.845, y:.637, width:.232}, near:{x:.81, y:.661, width:.287}}
  };
  const trioPlaces = {
    biter:fourPlaces.biter,
    runner:fourPlaces.lurker,
    lurker:{far:fourPlaces.runner.far, near:fourPlaces.brute.near}
  };
  const formations = {2:duoPlaces, 3:trioPlaces, 4:fourPlaces};
  const attackNames = {lean:'Scratch', big:'Bite', sickly:'Venom bite'};
  const roleArt = new Map();
  function fieldPlace(pack, rat, lane = rat.lane) {
    const slots = formations[pack.members.length];
    return slots[rat.id][lane] || slots[rat.id].near;
  }
  function loadRatArt(role) {
    if (!['lean', 'sickly'].includes(role) || roleArt.has(role)) return;
    const sprite = new Image();
    sprite.src = '/combat/' + role + '-road-rat.svg';
    roleArt.set(role, sprite);
  }
  const heroRects = [[0,0,350,490],[390,0,445,490],[835,0,290,490],[1180,0,356,490]];
  const quiet = root.matchMedia('(prefers-reduced-motion: reduce)');
  const buttons = new Map();
  let current, ui, ratImage, archer, bow, lastCue;

  function getUI(M) {
    if (ui) return ui;
    ui = {
      stage:M.$('battle'), field:M.$('rat-pack-field'), question:M.$('combat-question'), hud:M.$('rat-pack-hud'), cue:M.$('rat-pack-cue'),
      tell:M.$('rat-pack-tell'), hint:M.$('rat-pack-hint'), hp:M.$('rat-hero-hp'), count:M.$('rat-alive'),
      pace:document.querySelector('[data-rat-pace]'), track:document.querySelector('.pack-rush-track i')
    };
    ui.pace.addEventListener('click', () => {
      if (current) M.setRatUntimed(!current.untimed);
    });
    return ui;
  }

  function mount(M, pack) {
    current = pack;
    // Positions, names and math are ready independently of the portrait.
    lastCue = null;
    buttons.clear();
    ui.field.replaceChildren();
    ui.field.dataset.packSize = String(pack.members.length);
    for (const rat of pack.members) {
      loadRatArt(rat.role);
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'pack-target';
      button.dataset.ratTarget = rat.id;
      button.dataset.role = rat.role || 'big';
      button.addEventListener('click', () => {
        if (!button.disabled) M.aimRat(rat.id);
      });
      button.innerHTML = '<span class="pack-tag"><b></b><small></small><span class="pack-pips" aria-hidden="true"></span></span>';
      button.querySelector('b').textContent = rat.name;
      const pips = button.querySelector('.pack-pips');
      for (let i = 0; i < rat.maxHp; i++) pips.appendChild(document.createElement('i'));
      buttons.set(rat.id, button);
      ui.field.appendChild(button);
    }
    if (pack.bow) loadBowArt();
  }

  function loadBowArt() {
    if (bow) return;
    archer = new Image();
    archer.src = '/assets/hero-walk-painterly-v1.webp';
    bow = new Image();
    bow.src = '/assets/field-shortbow-v1.svg';
  }

  function cue(battle, now, busy) {
    const pack = battle.pack;
    const rush = pack.members.find(rat => rat.id === pack.chargeId && rat.hp > 0);
    const left = api.remaining(pack, now);
    const active = !!rush && left > 0 && !busy;
    const timed = active && !pack.practice && !pack.untimed;
    let tell = 'Tap a rat to aim';
    if (pack.practice) tell = 'Practice · Tap a rat to aim';
    else if (active) tell = rush.name + ' crouches to rush';
    else if (rush && !busy && !left) tell = 'Rush passed';
    const target = api.target(pack);
    let hint = api.hint(pack, now);
    const attacker = pack.members.find(rat => rat.id === pack.attackerId);
    const defending = !!attacker && ['shield-ready', 'dodge-ready', 'enemy-attack', 'hero-hit', 'hero-block', 'hero-dodge', 'con-save'].includes(battle.anim);
    if (busy) {
      if (defending) {
        const name = attackNames[attacker.role] || 'Bite';
        tell = attacker.name + ' · ' + name;
        hint = battle.anim === 'shield-ready' ? 'Raise your shield.' :
          battle.anim === 'dodge-ready' ? 'Dodge the ' + name.toLowerCase() + '.' :
          battle.anim === 'con-save' ? 'Constitution save' : 'Watch ' + attacker.name + '.';
      } else {
        tell = 'Your turn';
        hint = (pack.bow ? 'Shooting ' : 'Striking ') + target.name + '.';
      }
      if (battle.anim === 'victory') hint = 'The road is clear.';
      if (battle.anim === 'defeat') hint = 'You retreat.';
    }
    if (pack.message) hint = pack.message;
    if (busy && !pack.message) {
      const feedback = document.getElementById('battle-message');
      if (feedback.classList.contains('is-visible') && feedback.textContent !== 'Tap a rat to aim.') hint = feedback.textContent;
    }
    const key = [tell, hint, pack.chargeId, active, timed, defending && attacker.id].join('|');
    if (key !== lastCue) {
      ui.tell.textContent = tell;
      ui.hint.textContent = hint;
      ui.cue.dataset.timed = String(timed);
      ui.field.dataset.defending = String(defending);
      for (const [id, button] of buttons) {
        button.dataset.charge = String(active && id === pack.chargeId);
        button.dataset.incoming = defending && id === attacker.id ? attackNames[attacker.role] || 'Bite' : '';
      }
      lastCue = key;
    }
    if (timed) ui.track.style.transform = 'scaleX(' + left / api.WINDOW_MS + ')';
  }

  function update(M) {
    const pack = M.battle?.pack;
    if (!pack && !ui) return;
    getUI(M);
    ui.stage.classList.toggle('is-rat-pack', !!pack);
    ui.hud.hidden = ui.field.hidden = ui.cue.hidden = !pack;
    if (!pack) { current = null; return; }
    if (current !== pack) mount(M, pack);
    const live = pack.members.filter(rat => rat.hp > 0).length;
    ui.hp.textContent = M.s.hp + ' / ' + M.s.maxHp + ' HP';
    ui.hp.setAttribute('aria-label', 'Health ' + ui.hp.textContent);
    ui.count.textContent = live + ' left';
    ui.pace.textContent = pack.untimed ? 'Use timer' : 'Use untimed';
    ui.pace.setAttribute('aria-pressed', String(pack.untimed));
    ui.pace.disabled = M.battle.busy || M.battleDone;
    for (const rat of pack.members) {
      const button = buttons.get(rat.id), pos = fieldPlace(pack, rat);
      const reachable = pack.bow || rat.lane === 'near';
      const reachText = pack.bow ? 'Bow reach' : reachable ? 'Sword reach' : 'Step closer';
      button.hidden = rat.hp <= 0;
      button.disabled = M.battle.busy || M.battleDone || rat.hp <= 0;
      button.dataset.lane = rat.lane;
      button.dataset.reachable = String(reachable);
      button.setAttribute('aria-pressed', String(pack.targetId === rat.id));
      button.setAttribute('aria-label', rat.name + ', ' + rat.lane + ', ' + reachText + ', ' + rat.hp + ' of ' + rat.maxHp + ' health. Aim.');
      button.querySelector('small').textContent = reachText;
      button.querySelectorAll('i').forEach((pip, i) => pip.classList.toggle('full', rat.hp > i));
      button.style.left = pos.x * 100 + '%';
      button.style.top = pos.y * 100 + '%';
      button.style.setProperty('--tap-width', 'min(' + pos.width * 100 + 'vw, ' + pos.width * 82 + 'dvh)');
      button.style.setProperty('--tap-height', 'min(' + pos.width * 65 + 'vw, ' + pos.width * 53.3 + 'dvh)');
    }
    const victim = api.target(pack);
    const damaged = ['hero-hit','hero-block','hero-dodge'].includes(M.battle.anim) ? hero : fieldPlace(pack, victim);
    ui.stage.style.setProperty('--pack-damage-x', damaged.x * 100 + '%');
    ui.stage.style.setProperty('--pack-damage-y', (damaged.y - .09) * 100 + '%');
    cue(M.battle, performance.now(), M.battle.busy || M.battleDone);
  }

  function cutRat(atlas) {
    // A streamed WebP can report its dimensions before drawImage can paint.
    // An early crop would stay transparent even after the atlas finishes.
    if (ratImage || !atlas?.complete || !atlas.naturalWidth) return ratImage;
    // The slime's edge enters the lower left of this atlas cell. In the
    // transparent gap at source x=439 no rat pixels touch the removed corner.
    const crop = document.createElement('canvas');
    crop.width = 478;
    crop.height = 307;
    const c = crop.getContext('2d');
    c.drawImage(atlas, 375, 255, 478, 307, 0, 0, 478, 307);
    c.clearRect(0, 210, 65, 97);
    ratImage = crop;
    return ratImage;
  }

  function roadRatImage(B) {
    if (ratImage) return ratImage;
    const sprite = B.images.roadRat;
    if (!sprite?.complete || !sprite.naturalWidth) return cutRat(B.images.foes);
    // Keep the original raster-to-canvas sampling before scaling on the field.
    const crop = document.createElement('canvas');
    crop.width = sprite.naturalWidth;
    crop.height = sprite.naturalHeight;
    crop.getContext('2d').drawImage(sprite, 0, 0);
    ratImage = crop;
    return ratImage;
  }

  function ease(t) {
    t = Math.min(1, Math.max(0, t));
    return t * t * (3 - 2 * t);
  }

  function ground(c, x, y, size, selected) {
    c.save();
    c.translate(x, y - size * .015);
    c.scale(size, size);
    c.beginPath();
    c.ellipse(0, 0, .36, .047, 0, 0, Math.PI * 2);
    c.fillStyle = '#06101696';
    c.fill();
    if (selected) {
      c.strokeStyle = '#f8db98';
      c.lineWidth = .012;
      c.beginPath();
      c.ellipse(0, 0, .47, .072, 0, .12, Math.PI - .12);
      c.stroke();
    }
    c.restore();
  }

  function drawArcher(M, c, x, y, height, drawBack) {
    // The walking atlas has an upright, right-facing torch pose. Keep the
    // original hand, replace the torch above its knuckles with the equipped bow.
    const atlas = root.WillowmereAppearance?.atlas(M.s, archer) || archer;
    if (!atlas?.naturalWidth || !bow?.naturalWidth) return;
    const sw = atlas.naturalWidth / 4, sh = atlas.naturalHeight / 3;
    c.save();
    c.translate(x, y);
    c.scale(height, height);
    c.rotate(-.035 * drawBack);
    c.save();
    c.beginPath();
    c.moveTo(-.5, -1); c.lineTo(.147, -1); c.lineTo(.147, -.735);
    c.lineTo(.218, -.735); c.lineTo(.218, 0); c.lineTo(-.5, 0);
    c.closePath();
    c.clip();
    c.drawImage(atlas, sw, sh, sw, sh, -.5, -1, 1, 1);
    c.restore();
    const bh = .67, bw = bh * bow.naturalWidth / bow.naturalHeight;
    c.drawImage(bow, .19 - bw * .885, -.70 - bh * .5, bw, bh);
    c.restore();
  }

  function arrow(c, fromX, fromY, toX, toY, progress, scale) {
    const x = fromX + (toX - fromX) * progress;
    const y = fromY + (toY - fromY) * progress;
    c.save(); c.translate(x, y); c.rotate(Math.atan2(toY - fromY, toX - fromX));
    c.scale(scale, scale);
    c.strokeStyle = '#f6d5a0'; c.lineWidth = .005;
    c.beginPath(); c.moveTo(-.055, 0); c.lineTo(0, 0); c.stroke();
    c.fillStyle = '#d7e2de'; c.beginPath();
    c.moveTo(.013, 0); c.lineTo(-.004, -.007); c.lineTo(-.004, .007); c.fill();
    c.restore();
  }

  function frame(M, B, now) {
    const b = M.battle, pack = b.pack;
    if (current !== pack) update(M);
    const c = B.ctx, w = B.w, h = B.h, scale = Math.min(w, h * .82);
    const image = roadRatImage(B);
    c.clearRect(0, 0, w, h);
    c.imageSmoothingEnabled = true;
    const still = quiet.matches, anim = b.anim || 'idle', age = Math.max(0, now - b.animAt);
    const aim = api.target(pack), pos = fieldPlace(pack, aim);
    const hx = hero.x * w, hy = hero.y * h, heroW = scale * .33;
    const tx = pos.x * w, ty = pos.y * h - pos.width * scale * .34;
    const travel = anim === 'attack' ? ease(age / (b.impactForce >= 3 ? 245 : 185))
      : anim === 'enemy-hit' ? 1 - ease(age / 235) : 0;
    const startled = anim === 'hero-hit' && !still ? Math.sin(Math.PI * Math.min(1, age / 310)) : 0;
    const melee = pack.bow || still ? 0 : travel;
    const step = anim === 'step' && !still ? Math.sin(Math.PI * Math.min(1, age / 500)) : 0;
    const heroX = hx + (tx - heroW * .61 - hx) * melee - startled * scale * .024 + step * scale * .07;
    const heroY = hy + (ty + heroW * .76 - hy) * melee;
    const ready=anim==='shield-ready',blocked=anim==='hero-block',dodge=anim==='hero-dodge';
    const dodgeReady = anim === 'dodge-ready';
    const brace = ready || dodgeReady ? ease(age / 240) : 0;
    const pose = anim === 'defeat' ? 3 : ready || blocked || (anim === 'enemy-attack' && b.shieldRaised) ? 2 : travel > .12 && !pack.bow ? 1 : 0;
    function paintHero() {
      ground(c, heroX, heroY, heroW, false);
      if (pack.bow && pose !== 3 && !ready && !b.shieldRaised && !blocked) {
        drawArcher(M, c, heroX, heroY, heroW * 1.36, travel);
      } else {
        const heroImage=B.heroImage?.(b)||B.images.combat;
        if (!(heroImage?.tagName==='CANVAS' || heroImage?.naturalWidth)) return;
        const r = B.heroRect?.(pose,heroImage)||heroRects[pose], width = heroW * (pose === 1 ? 1.28 : 1);
        const height = width * r[3] / r[2];
        const leanBack=dodge&&!still?Math.sin(Math.PI*Math.min(1,age/440))*scale*.07:0;
        c.drawImage(heroImage, ...r, heroX - width / 2 - leanBack, heroY - height, width, height);
      }
    }
    let heroDrawn = false;
    // Depth-sort at the painted feet. Each active rat has its own breathing
    // rhythm; the rush tell crouches the body without moving its tap region.
    const actors = pack.members.map((rat, index) => {
      const p = fieldPlace(pack, rat);
      const t = still || rat.approachAt == null ? 1 : ease((now - rat.approachAt) / 360);
      const start = fieldPlace(pack, rat, 'far');
      return {rat, index, x:(start.x + (p.x - start.x) * t) * w, y:(start.y + (p.y - start.y) * t) * h,
        size:(start.width + (p.width - start.width) * t) * scale};
    }).sort((a, d) => a.y - d.y);
    for (const actor of actors) {
      const {rat, index, size} = actor;
      const hit = rat.id === aim.id && anim === 'enemy-hit';
      if (!rat.hp && (!hit || age > 285)) continue;
      if (!heroDrawn && heroY < actor.y) { paintHero(); heroDrawn = true; }
      const rush = rat.id === pack.chargeId && api.remaining(pack, now) > 0 && !b.busy;
      const beat = still ? 0 : Math.sin(now / (rush ? 112 : 380 + index * 95) + index);
      const recoil = hit && !still ? 1 - ease(age / 270) : 0;
      const attacker = pack.attackerId === rat.id;
      const moving = attacker && !still;
      const scratch = rat.role === 'lean';
      const contact = anim === 'hero-hit' || blocked || dodge;
      const lunge = !moving ? 0 : anim === 'enemy-attack' ? ease(age / (scratch ? 150 : 220)) :
        contact ? 1 - ease(age / 280) : 0;
      // The scratch cuts sideways on a curved, low path. A biting rat gathers
      // itself on its haunches, then bounds straight towards the raised guard.
      const windback = moving ? brace * scale * (scratch ? .055 : .027) : 0;
      const arc = Math.sin(lunge * Math.PI);
      const guardedBite = !scratch && (b.shieldRaised || blocked);
      const contactX = hx + (guardedBite ? heroW * .26 + size * .41 : scale * .13);
      const x = actor.x + recoil * size * .16 + (contactX - actor.x) * lunge + windback;
      const y = actor.y + (hy - actor.y) * lunge + (scratch ? arc * scale * .095 : 0);
      ground(c, x, y, size, rat.id === aim.id);
      const variant = roleArt.get(rat.role);
      const sprite = variant?.complete && variant.naturalWidth ? variant : image;
      if (!sprite) continue;
      c.save();
      // Line the painted muzzle up with the shield rim, independently of
      // its contact shadow. Pale Fang carries its nose lower than the biter.
      const muzzleHeight = size * (rat.role === 'sickly' ? .19 : .38);
      const guardLift = guardedBite ? (heroW * .96 - muzzleHeight) * lunge : 0;
      const lift = scratch ? 0 : arc * size * .14 + guardLift;
      c.translate(x, y - lift);
      c.globalAlpha = rat.hp ? 1 : 1 - Math.min(1, age / 285);
      const crouch = rush ? .91 + .025 * beat : moving && brace ? 1 - (scratch ? .12 : .08) * brace : 1 + .012 * beat;
      c.rotate(-.13 * recoil + (scratch ? -.04 : .06) * lunge + (blocked && attacker ? .14 * (1 - ease(age / 280)) : 0));
      c.scale(1 + recoil * .06, crouch);
      const height = size * sprite.height / sprite.width;
      c.drawImage(sprite, -size / 2, -height, size, height);
      c.restore();
    }
    if (!heroDrawn) paintHero();
    if(blocked&&age<175){
      const light=1-age/175,x=hx+heroW*.26,y=hy-heroW*.96;
      c.save();c.strokeStyle='#ffe3ac';c.globalAlpha=light;c.lineWidth=Math.max(1.5,w*.003);
      for(let i=0;i<5;i++){
        const a=i*2.51,reach=scale*.025*(1-light*.4);
        c.beginPath();c.moveTo(x,y);c.lineTo(x+Math.cos(a)*reach,y+Math.sin(a)*reach);c.stroke();
      }
      c.restore();
    }
    if (pack.bow && anim === 'attack') arrow(c, hx + heroW * .26, hy - heroW * .94, tx, ty, travel, scale);
    cue(b, now, b.busy || M.battleDone);
  }
  function drawSoloBow(M, B, x, floor, width, targetX, targetY, progress) {
    loadBowArt();
    drawArcher(M, B.ctx, x, floor, width * 1.36, progress);
    if (M.battle.anim === 'attack') arrow(B.ctx, x + width * .26, floor - width * .94,
      targetX, targetY, progress, Math.min(B.w, B.h * .82));
  }

  function drawRoadRat(B, size, defeated) {
    const image = roadRatImage(B);
    if (!image) return;
    const c = B.ctx, height = size * image.height / image.width;
    c.save();
    if (defeated) { c.rotate(-.22); c.globalAlpha = .35; }
    c.drawImage(image, -size / 2, -height, size, height);
    c.restore();
  }

  root.WillowmereRatPackView = Object.freeze({update, frame, drawSoloBow, drawRoadRat});
})(window);
