// The bend's painting uses a fixed 760-unit square. Each plate carries its
// own crop and registration in that space, including its transparent margins.
const artURL = new URL('./art/layers.json', import.meta.url);
const wick = {x: 244, y: 114};
const postFeet = 217;
const clamp = t => Math.max(0, Math.min(1, t));
const overlaps = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

// The mobile torch can only reach the paving. Trace the near rail, its post
// tops, and the far verge once. This clip carries no image or terrain pixels.
const paving = new Path2D(
  'M0 199 Q63 187 101 153 Q150 90 205 66 Q232 33 267 37 ' +
  'Q269 76 331 103 Q383 128 444 116 L530 104 L537 106 L493 118 ' +
  'L490 113 L480 115 L476 121 L476 131 L427 149 L426 137 L417 133 ' +
  'L409 139 L409 155 L355 179 L353 166 L345 162 L336 166 L336 186 ' +
  'L255 219 L254 211 L246 207 L235 213 L235 225 L204 240 L202 233 ' +
  'L195 230 L188 235 L188 244 L153 261 L153 253 L146 249 L137 255 ' +
  'L137 267 L82 285 L81 277 L71 275 L65 282 L65 291 L28 304 L27 297 ' +
  'L19 294 L10 299 L10 310 L0 313 Z'
);

async function loadPlate(spec) {
  const img = new Image();
  img.src = new URL(spec.file, artURL).href;
  await img.decode();
  if (img.naturalWidth !== spec.w || img.naturalHeight !== spec.h) {
    throw new Error('The bend painting and its registration differ: ' + spec.file);
  }
  return {...spec, img};
}

// The lamp lights its own metal. When it occludes someone, restore only its
// dark cutout and the bits of lit metal that lie within that precise alpha.
function makeMetalLight(post, spill) {
  const image = document.createElement('canvas');
  image.width = post.w;
  image.height = post.h;
  const g = image.getContext('2d');
  g.drawImage(spill.img, spill.x - post.x, spill.y - post.y);
  g.globalCompositeOperation = 'destination-in';
  g.drawImage(post.img, 0, 0);
  return {...post, img: image};
}

export async function createPainter(canvas) {
  const response = await fetch(artURL);
  if (!response.ok) throw new Error('Culvert bend paint could not be loaded');
  const spec = await response.json();
  const plates = Object.fromEntries(await Promise.all(
    Object.entries(spec).map(async ([name, item]) => [name, await loadPlate(item)])
  ));
  const metalLight = makeMetalLight(plates.lampPost, plates.lampSpill);
  const ctx = canvas.getContext('2d', {alpha: false});

  return function paint({camera, hero, shade, left, right, lamp, lean, catching, seconds, reduced}) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const pixelWidth = Math.max(1, Math.round(canvas.clientWidth * dpr));
    const pixelHeight = Math.max(1, Math.round(canvas.clientHeight * dpr));
    if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
    if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
    const sx = pixelWidth / camera.width, sy = pixelHeight / camera.height;
    const visible = {x: camera.x, y: camera.y, w: camera.width, h: camera.height};
    const drawn = [];
    ctx.setTransform(sx, 0, 0, sy, -camera.x * sx, -camera.y * sy);
    ctx.globalAlpha = 1;

    function plate(name, amount) {
      const item = plates[name];
      if (amount <= 0 || !overlaps(item, visible)) return;
      ctx.globalAlpha = clamp(amount);
      ctx.drawImage(item.img, item.x, item.y);
      drawn.push(name);
    }

    // Modulate the painted ripples in short horizontal bands. Their source
    // coordinates never slide across a pier or drift onto the cottage.
    function water(name, amount, phase) {
      if (reduced) { plate(name, amount); return; }
      const item = plates[name];
      if (amount <= 0 || !overlaps(item, visible)) return;
      const start = Math.max(0, Math.floor((visible.y - item.y) / 12) * 12);
      const end = Math.min(item.h, visible.y + visible.h - item.y);
      for (let y = start; y < end; y += 12) {
        const h = Math.min(12, item.h - y);
        ctx.globalAlpha = clamp(amount * (.94 + .06 * Math.sin(seconds * 1.8 + y * .115 + phase)));
        ctx.drawImage(item.img, 0, y, item.w, h, item.x, item.y + y, item.w, h);
      }
      drawn.push(name);
    }

    plate('base', 1);
    for (const [prefix, heat, phase] of [['left', left, 0], ['right', right, 2]]) {
      plate(prefix + 'Spill', heat * heat);
      water(prefix + 'Water', heat * heat, phase);
      plate(prefix + 'Panes', heat);
    }
    const striking = catching !== null && catching !== undefined;
    const groundLight = striking && !reduced ? lamp * clamp((catching - .08) * 1.55) : lamp;
    plate('lampSpill', groundLight);
    water('lampWater', groundLight * groundLight, .8);

    // Flip about planted feet so the torch, hand and their moving pool change
    // sides together. A stride deforms the actor by a few pixels above the feet.
    const facing = hero.face === 'left' || hero.face === -1 ? -1 : 1;
    const reach = striking && catching < .85 && !hero.moving;
    const heroName = reach ? 'heroReach' : 'hero';
    const direction = reach ? (hero.x > wick.x ? -1 : 1) : facing;
    const stride = hero.moving && !reduced ? Math.sin(hero.step) : 0;
    function anchoredBounds(item, at, face) {
      return {
        x: at.x + (face > 0 ? item.x - item.anchor.x : item.anchor.x - item.x - item.w),
        y: at.y + item.y - item.anchor.y, w: item.w, h: item.h
      };
    }
    const heroBounds = anchoredBounds(plates[heroName], hero, direction);
    const pool = plates.torchSpill;
    const poolBounds = anchoredBounds(pool, hero, direction);
    if (overlaps(poolBounds, visible)) {
      ctx.save();
      ctx.clip(paving);
      ctx.translate(hero.x, hero.y);
      ctx.scale(direction, 1);
      // Soft light preserves the texture of the destination stone and its
      // mortar. The second warm glaze gives even blue-grey stone a little amber.
      ctx.globalCompositeOperation = 'hard-light';
      ctx.globalAlpha = .86;
      ctx.drawImage(pool.img, pool.x - pool.anchor.x, pool.y - pool.anchor.y);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = .42;
      ctx.drawImage(pool.img, pool.x - pool.anchor.x, pool.y - pool.anchor.y);
      ctx.restore();
      drawn.push('torchSpill');
    }

    function drawHero() {
      if (!overlaps(heroBounds, visible)) return;
      const item = plates[heroName];
      ctx.save();
      ctx.globalAlpha = 1;
      ctx.translate(hero.x, hero.y);
      ctx.transform(direction, 0, stride * .014, 1 - Math.abs(stride) * .014, 0, 0);
      ctx.drawImage(item.img, item.x - item.anchor.x, item.y - item.anchor.y);
      ctx.restore();
      drawn.push(heroName);
    }
    const shadeBounds = shade && anchoredBounds(plates.shade, shade, 1);
    function drawShade() {
      if (!shade || !overlaps(shadeBounds, visible)) return;
      ctx.globalAlpha = clamp(Math.min(shade.progress, 1 - shade.progress) * 16);
      ctx.drawImage(plates.shade.img, shadeBounds.x, shadeBounds.y);
      drawn.push('shade');
    }
    function drawLamp() {
      const post = plates.lampPost;
      const crosses = hero.y < postFeet && overlaps(heroBounds, post) ||
        shade && shade.y < postFeet && overlaps(shadeBounds, post);
      if (crosses && overlaps(post, visible)) {
        plate('lampPost', 1);
        ctx.globalAlpha = clamp(groundLight);
        if (groundLight > 0) ctx.drawImage(metalLight.img, post.x, post.y);
      }
      const fire = plates.lampFlame;
      if (lamp <= 0 || !overlaps(fire, visible)) return;
      if (lean <= 0 || reduced) { plate('lampFlame', lamp); return; }
      // The glass stays registered to the bracket. Only the bright inner
      // tongue tips towards the passing hand and shrinks back to the wick.
      plate('lampFlame', lamp * (1 - .7 * lean));
      ctx.save();
      ctx.globalAlpha = clamp(lamp * lean);
      ctx.translate(wick.x, wick.y);
      ctx.transform(1 - .50 * lean, 0, -.45 * lean, 1 - .47 * lean, 0, 0);
      const x = 238, y = 87, w = 17, h = 29;
      ctx.drawImage(fire.img, x - fire.x, y - fire.y, w, h, x - wick.x, y - wick.y, w, h);
      ctx.restore();
    }

    // Sort only the two actors and the one occluding iron post in this bend.
    const figures = [[hero.y, drawHero], [postFeet, drawLamp]];
    if (shade) figures.push([shade.y, drawShade]);
    figures.sort((a, b) => a[0] - b[0]);
    for (const [, draw] of figures) draw();

    if (shade && lean > 0 && lamp > 0 && !reduced) {
      const hand = plates.shade.hand, foot = plates.shade.anchor;
      const x = shade.x + hand.x - foot.x, y = shade.y + hand.y - foot.y;
      const thread = plates.wickPull;
      const start = thread.origin;
      const dx = x - start.x, dy = y - start.y;
      const width = Math.hypot(dx, dy);
      const target = {x: start.x - 6, y: Math.min(start.y, y) - 48, w: dx + 44, h: Math.abs(dy) + 60};
      if (dx > 1 && width < 110 && overlaps(target, visible)) {
        const sourceX = thread.tip.x - start.x, sourceY = thread.tip.y - start.y;
        ctx.save();
        ctx.globalAlpha = clamp(lean * Math.sqrt(lamp));
        ctx.translate(start.x, start.y);
        ctx.rotate(Math.atan2(dy, dx));
        ctx.scale(width / Math.hypot(sourceX, sourceY), 1);
        ctx.rotate(-Math.atan2(sourceY, sourceX));
        ctx.drawImage(thread.img, thread.x - start.x, thread.y - start.y);
        ctx.restore();
        drawn.push('wickPull');
      }
    }
    if (striking && !reduced && catching < 1.15 && overlaps({x: 225, y: 40, w: 50, h: 79}, visible)) {
      ctx.save();
      ctx.lineCap = 'round';
      for (let i = 0; i < 9; i++) {
        const age = catching - i * .048;
        if (age <= 0 || age > .72) continue;
        const arc = Math.sin(i * 2.4);
        const x = wick.x + arc * age * 45;
        const y = wick.y - 20 - (72 + (i % 3) * 28) * age;
        ctx.globalAlpha = clamp(Math.sin(Math.PI * age / .72) * 1.18);
        ctx.strokeStyle = i % 2 ? '#ffb84e' : '#ffe9ad';
        ctx.lineWidth = i % 3 === 0 ? 2.4 : 1.6;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + arc, y - 2.8);
        ctx.stroke();
      }
      ctx.restore();
      drawn.push('sparks');
    }
    ctx.globalAlpha = 1;
    return drawn;
  };
}
