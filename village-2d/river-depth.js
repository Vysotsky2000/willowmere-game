/* Only the waterborne actor goes behind the whole stone span. Mask a small
   personal layer so the weather, lamps and people already on the deck survive. */
(() => {
  'use strict';
  const span = new Image();
  let coverage;
  span.onload = () => {
    const sample = document.createElement('canvas');
    sample.width = span.naturalWidth;
    sample.height = span.naturalHeight;
    const g = sample.getContext('2d');
    g.drawImage(span, 0, 0);
    coverage = g.getImageData(0, 0, sample.width, sample.height).data;
  };
  span.src = './bridge-river-span.svg';
  const spanX = 1100, spanY = 575;
  const tile = document.createElement('canvas');
  const ink = tile.getContext('2d');

  // At this cross-section of the authored channel the entire swimmer and
  // trailing wake have cleared the arch. The route then bends in FRONT of
  // the west pier. The two downstream launch sites are already on that side.
  function behindSpan(hero, swim) {
    return hero.y < 774 && swim.status()?.index < 3;
  }

  function torchVisibility(x, y, hero, swim) {
    if (!coverage || !swim.isActive() || !behindSpan(hero, swim)) return 1;
    const cx = Math.round(x - spanX), cy = Math.round(y - spanY);
    let covered = 0;
    for (const dy of [-4, 0, 4]) for (const dx of [-4, 0, 4]) {
      const px = cx + dx, py = cy + dy;
      if (px >= 0 && py >= 0 && px < span.naturalWidth && py < span.naturalHeight)
        covered += coverage[4 * (py * span.naturalWidth + px) + 3];
    }
    return 1 - covered / (9 * 255);
  }

  function drawBodyAndWake(g, hero, now, drawHero, swim) {
    g.save();
    g.beginPath();
    g.rect(hero.x - 45, hero.y - 71, 90, 59);
    g.clip();
    drawHero(g, now);
    g.restore();
    swim.draw(g, now);
  }

  function draw(g, hero, now, drawHero, swim) {
    // Includes the upstream tail even as the current changes direction.
    const x = Math.floor(hero.x) - 64, y = Math.floor(hero.y) - 80;
    const width = 128, height = 144;
    if (!behindSpan(hero, swim) || !span.naturalWidth || x + width < spanX || y + height < spanY ||
        x > spanX + span.naturalWidth || y > spanY + span.naturalHeight) {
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

  window.WillowmereRiverDepth = {draw, torchVisibility};
})();
