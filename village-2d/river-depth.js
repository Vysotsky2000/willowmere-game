/* Only the waterborne actor goes behind the whole stone span. Mask a small
   personal layer so the weather, lamps and people already on the deck survive. */
(() => {
  'use strict';
  // Lossless (run length, alpha) pairs from bridge-river-span.svg. The
  // compositor only consumes alpha. Install it synchronously so an image
  // request or SVG decoder cannot expose a swimmer through stone on first use.
  const span = document.createElement('canvas');
  span.width = 320;
  span.height = 245;
  const mask = span.getContext('2d');
  const pixels = mask.createImageData(span.width, span.height);
  const coverage = pixels.data;
  const runs = atob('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');
  let pixel = 0;
  for (let i = 0; i < runs.length; i += 2) {
    const end = pixel + runs.charCodeAt(i);
    const alpha = runs.charCodeAt(i + 1);
    for (; pixel < end; pixel++) coverage[pixel * 4 + 3] = alpha;
  }
  mask.putImageData(pixels, 0, 0);
  const spanX = 1100, spanY = 575;
  const tile = document.createElement('canvas');
  const ink = tile.getContext('2d');

  // At this cross-section of the authored channel the entire swimmer and
  // trailing wake have cleared the arch. The route then bends in FRONT of
  // the west pier. The two downstream launch sites are already on that side.
  function behindSpan(hero, swim) {
    return hero.y < 774 && swim.status()?.throughArch;
  }

  function cameraSubject(hero, swim) {
    if (!swim.status()?.throughArch) return hero;
    // Let the swimmer move through a stationary landmark. Ease back into
    // normal follow after the hero and wake have cleared the opening.
    const hold = Math.max(0, Math.min(1, (hero.y - 550) / 64, (841 - hero.y) / 60));
    return {x: hero.x + (1248 - hero.x) * hold, y: hero.y + (688 - hero.y) * hold};
  }

  function torchVisibility(x, y, hero, swim) {
    if (!swim.isActive() || !behindSpan(hero, swim)) return 1;
    const cx = Math.round(x - spanX), cy = Math.round(y - spanY);
    let covered = 0;
    for (const dy of [-4, 0, 4]) for (const dx of [-4, 0, 4]) {
      const px = cx + dx, py = cy + dy;
      if (px >= 0 && py >= 0 && px < span.width && py < span.height)
        covered += coverage[4 * (py * span.width + px) + 3];
    }
    return 1 - covered / (9 * 255);
  }

  function drawBodyAndWake(g, hero, now, drawHero, swim) {
    if(!swim.drawSwimmer?.(g,now)){
      g.save();
      g.beginPath();
      g.rect(hero.x - 45, hero.y - 71, 90, 59);
      g.clip();
      drawHero(g, now);
      g.restore();
    }
    swim.draw(g, now);
  }

  function draw(g, hero, now, drawHero, swim) {
    // Includes the upstream tail even as the current changes direction.
    const x = Math.floor(hero.x) - 64, y = Math.floor(hero.y) - 80;
    const width = 128, height = 144;
    if (!behindSpan(hero, swim) || x + width < spanX || y + height < spanY ||
        x > spanX + span.width || y > spanY + span.height) {
      drawBodyAndWake(g, hero, now, drawHero, swim);
      return;
    }

    const scale = Math.max(1, Math.ceil(g.getTransform().a));
    if (tile.width !== width * scale || tile.height !== height * scale) {
      tile.width = width * scale;
      tile.height = height * scale;
    }
    ink.setTransform(scale, 0, 0, scale, -x * scale, -y * scale);
    ink.clearRect(x, y, width, height);
    drawBodyAndWake(ink, hero, now, drawHero, swim);
    ink.save();
    ink.setTransform(scale, 0, 0, scale, 0, 0);
    ink.globalCompositeOperation = 'destination-out';
    ink.drawImage(span, spanX - x, spanY - y);
    ink.restore();
    g.drawImage(tile, x, y, width, height);
  }

  window.WillowmereRiverDepth = {draw, torchVisibility, cameraSubject};
})();
