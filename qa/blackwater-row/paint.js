// The cottage keeps its original registration. Ferry Steps extends the same
// painting to the west; all receivers have their own signed world bounds.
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

// The back edge includes the four stair treads. The near edge follows the
// upper rail, dipping out around each post. These coordinates refer to the
// ferry painting's left edge; the old culvert's origin is 680 units east.
paving.addPath(new Path2D(
  'M0 399 L30 394 77 386 120 379 133 373 133 348 149 343 150 328 ' +
  '165 322 166 312 180 309 182 298 197 296 200 287 329 285 337 286 ' +
  '337 300 358 300 358 316 380 316 380 337 402 337 402 320 431 310 ' +
  '469 299 510 285 548 265 590 249 629 229 660 209 680 199 680 313 ' +
  '631 318 628 316 622 312 615 313 613 317 613 324 559 344 558 335 ' +
  '551 330 542 334 541 347 470 370 469 356 459 350 447 355 447 377 ' +
  '356 405 355 392 341 386 327 391 327 413 236 443 235 429 221 423 ' +
  '206 429 205 450 115 478 114 465 99 459 83 464 82 487 0 510 Z'
), new DOMMatrix().translate(-680, 0));

function surface(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

async function loadPlate(spec) {
  const img = new Image();
  img.src = new URL(spec.file, artURL).href;
  await img.decode();
  if (img.naturalWidth !== spec.w || img.naturalHeight !== spec.h) {
    throw new Error('The bend painting and its registration differ: ' + spec.file);
  }
  // Resolve the embedded raster once. Mobile canvas otherwise re-rasterizes
  // its SVG envelope at different walking scales.
  const raster = surface(spec.w, spec.h);
  raster.getContext('2d').drawImage(img, 0, 0);
  return {...spec, img: raster};
}

// Keep only the material's receiver pixels that lie on the true foreground
// silhouette. Most of the near rail is outside any one light's crop.
function foregroundLight(prop, spill) {
  if (!overlaps(prop, spill)) return null;
  const x = Math.max(prop.x, spill.x), y = Math.max(prop.y, spill.y);
  const w = Math.min(prop.x + prop.w, spill.x + spill.w) - x;
  const h = Math.min(prop.y + prop.h, spill.y + spill.h) - y;
  const img = surface(w, h);
  const g = img.getContext('2d');
  g.drawImage(spill.img, spill.x - x, spill.y - y);
  g.globalCompositeOperation = 'destination-in';
  g.drawImage(prop.img, prop.x - x, prop.y - y);
  return {x, y, w, h, img};
}

// Convert the painted relief of the paving into a stationary receiver. Joints
// and recesses stay dark; the lips of the individual wet stones catch heat.
// At runtime the torch reveals a hand-sized piece of this field under the
// boots. No floor colors or ground shadows live on the character silhouette.
function torchPainter(backdrop, plates) {
  const west = plates.ferrySteps.x;
  const field = surface(backdrop.width, 530);
  const g = field.getContext('2d', {willReadFrequently: true});
  g.save();
  g.translate(-west, 0);
  g.clip(paving);
  g.drawImage(backdrop, west, 0);
  g.restore();
  g.globalCompositeOperation = 'destination-out';
  for (const prop of [plates.lampPost, plates.ferryRail]) {
    g.drawImage(prop.img, prop.x - west, prop.y);
  }
  g.globalCompositeOperation = 'source-over';
  const image = g.getImageData(0, 0, field.width, field.height);
  const rgb = image.data;
  const luminance = new Uint8Array(field.width * field.height);
  for (let i = 0; i < luminance.length; i++) {
    luminance[i] = rgb[i * 4] * .24 + rgb[i * 4 + 1] * .53 + rgb[i * 4 + 2] * .23;
  }
  for (let i = 0; i < luminance.length; i++) {
    const index = i * 4;
    if (!rgb[index + 3]) continue;
    const value = luminance[i];
    const lip = Math.max(0, value - (luminance[i + field.width * 2] || value));
    const wet = clamp((value - 13) / 55) * clamp(.14 + (value - 14) / 95 + lip / 42);
    rgb[index] = 192 + Math.min(42, lip);
    rgb[index + 1] = 92 + Math.min(52, value * .48 + lip * .3);
    rgb[index + 2] = 27 + Math.min(27, value * .16 + lip * .22);
    rgb[index + 3] *= wet * .93;
  }
  g.putImageData(image, 0, 0);

  const reach = plates.torchSpill;
  const aperture = surface(reach.w, reach.h);
  const mask = aperture.getContext('2d');
  // The old brush provides the falloff only. The stationary stone relief
  // above supplies every visible glint, even when the carrier turns around.
  for (let i = 0; i < 4; i++) mask.drawImage(reach.img, 0, 0);
  const patch = surface(144, 64);
  const brush = patch.getContext('2d');
  return (ctx, hero, facing, visible) => {
    const scale = hero.scale ?? 1;
    const w = Math.round(124 * scale), h = Math.round(52 * scale);
    const x = Math.round(hero.x - (facing > 0 ? 34 : 90) * scale);
    const y = Math.round(hero.y - 28 * scale);
    if (!overlaps({x, y, w, h}, visible)) return false;
    brush.clearRect(0, 0, patch.width, patch.height);
    brush.drawImage(field, west - x, -y);
    brush.globalCompositeOperation = 'destination-in';
    brush.save();
    if (facing < 0) { brush.translate(w, 0); brush.scale(-1, 1); }
    brush.drawImage(aperture, 0, 0, w, h);
    brush.restore();
    brush.globalCompositeOperation = 'source-over';
    ctx.save();
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'screen';
    ctx.drawImage(patch, 0, 0, w, h, x, y, w, h);
    ctx.restore();
    return true;
  };
}

function anchoredBounds(item, at, face, scale = 1) {
  return {
    x: at.x + scale * (face > 0 ? item.x - item.anchor.x : item.anchor.x - item.x - item.w),
    y: at.y + scale * (item.y - item.anchor.y), w: item.w * scale, h: item.h * scale
  };
}

export async function createPainter(canvas) {
  const response = await fetch(artURL);
  if (!response.ok) throw new Error('Culvert bend paint could not be loaded');
  const spec = await response.json();
  const plates = Object.fromEntries(await Promise.all(
    Object.entries(spec).map(async ([name, item]) => [name, await loadPlate(item)])
  ));
  const metalLight = foregroundLight(plates.lampPost, plates.lampSpill);
  const west = plates.ferrySteps;
  const backdrop = surface(plates.base.w - west.x, plates.base.h);
  const ground = backdrop.getContext('2d', {alpha: false});
  ground.drawImage(plates.base.img, -west.x, 0);
  ground.drawImage(west.img, 0, 0);
  const torch = torchPainter(backdrop, plates);
  const railLights = [plates.ferrySpill, plates.lampSpill].map(spill =>
    foregroundLight(plates.ferryRail, spill)
  );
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

    // Each water plate contains separate, irregular strokes. Breathe their
    // value gently without sliding one across a reed, pier or stone bank.
    function water(name, amount, phase) {
      const shimmer = reduced ? 1 : .966 + .034 * Math.sin(seconds * 1.8 + phase);
      plate(name, amount * shimmer);
    }

    // One cached painting through the join avoids independent interpolation
    // along the old edge. Lights are still culled by their individual bounds.
    ctx.drawImage(backdrop, west.x, 0);
    if (overlaps(plates.base, visible)) drawn.push('base');
    if (overlaps(west, visible)) drawn.push('ferrySteps');
    plate('ferrySpill', 1);
    water('ferryWater', 1, 4.3);
    plate('ferryFlame', 1);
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
    const scale = hero.scale ?? 1;
    const heroBounds = anchoredBounds(plates[heroName], hero, direction, scale);
    if (torch(ctx, hero, direction, visible)) drawn.push('torchSpill');

    function drawHero() {
      if (!overlaps(heroBounds, visible)) return;
      const item = plates[heroName];
      ctx.save();
      ctx.globalAlpha = 1;
      ctx.translate(hero.x, hero.y);
      ctx.scale(scale, scale);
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
        if (groundLight > 0 && metalLight) ctx.drawImage(metalLight.img, metalLight.x, metalLight.y);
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
    // Both actors walk inland of this near rail. Restore only its actual
    // painted slats and posts where a silhouette reaches them, followed by
    // the light that belonged to that same wood.
    const rail = plates.ferryRail;
    const crossings = [heroBounds, shadeBounds].filter(bounds =>
      bounds && overlaps(bounds, rail) && overlaps(bounds, visible)
    );
    if (crossings.length) {
      ctx.save();
      ctx.beginPath();
      for (const bounds of crossings) {
        ctx.rect(bounds.x - 3, bounds.y - 2, bounds.w + 6, bounds.h + 4);
      }
      ctx.clip();
      plate('ferryRail', 1);
      const strengths = [1, groundLight];
      railLights.forEach((lit, index) => {
        if (!lit || strengths[index] <= 0 || !overlaps(lit, visible)) return;
        ctx.globalAlpha = strengths[index];
        ctx.drawImage(lit.img, lit.x, lit.y);
      });
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    return drawn;
  };
}
