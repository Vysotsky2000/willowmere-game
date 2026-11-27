// A contact strip follows the wood lying on the ground. Its illustration and
// overhanging twigs can be much taller than this strip.
export const hawthorn = {
  id: 'oak-hawthorn', a: [1000, 414], b: [1072, 410], radius: 4,
  art: {x: 993, y: 385, w: 88, h: 33}, depth: 416,
  view: [975, 371, 126, 61], words: 'Thorns block the way.',
  passed: 'The thorns bend aside.', failed: 'The thorns hold. Try going around.',
  action: 'Push through', factors: [7, 8]
};
export const fallenLog = {
  id: 'slate-windfall', a: [1158, 655], b: [1206, 662], radius: 4,
  view: [1120, 620, 124, 60], words: 'A fallen log bars the way.',
  passed: 'You find a foothold.', failed: 'The bark slips. Try going around.',
  action: 'Climb over', factors: [9, 6]
};
export const passages = [hawthorn, fallenLog];
export const allPassages = new Set(passages.map(p => p.id));

export function openedPassages(save) {
  const saved = save?.story?.westForestPassages;
  return new Set(Array.isArray(saved) ? saved.filter(id => allPassages.has(id)) : []);
}

export function brushAt(x, y, opened, padding = 0) {
  for (const p of passages) {
    const r = p.radius + padding;
    if (x < p.a[0]-r || x > p.b[0]+r || y < Math.min(p.a[1], p.b[1])-r ||
        y > Math.max(p.a[1], p.b[1])+r || opened?.has(p.id)) continue;
    const dx = p.b[0] - p.a[0], dy = p.b[1] - p.a[1];
    const t = Math.max(0, Math.min(1, ((x-p.a[0])*dx + (y-p.a[1])*dy) / (dx*dx + dy*dy)));
    if ((x-p.a[0]-t*dx)**2 + (y-p.a[1]-t*dy)**2 <= r*r) return p;
  }
  return null;
}

// Find the first stretch of clear footing beyond the touched wood. Check
// every pixel against terrain, other closed passages and nearby hooves.
export function crossingEnd(start, direction, passage, free) {
  const angle = Math.atan2(direction.y, direction.x);
  for (const offset of [0, .28, -.28, .62, -.62, 1.05, -1.05]) {
    const dx = Math.cos(angle + offset), dy = Math.sin(angle + offset);
    let touched = false, beyond = 0;
    for (let step = 1; step <= 115; step++) {
      const x = start.x + dx*step, y = start.y + dy*step;
      if (!free(x, y)) break;
      if (brushAt(x, y) === passage) { touched = true; beyond = 0; }
      else if (touched && ++beyond >= 9) return {x, y};
    }
  }
  return null;
}

export function drawHawthorn(ctx, image, opening) {
  const {x, y, w, h} = hawthorn.art;
  if (!opening) { ctx.drawImage(image, x, y, w, h); return; }
  // The two halves fold down and out, leaving the visible gap on this save.
  const half = w/2 * (1 - .45*opening), height = h*(1 - .48*opening);
  const sw = image.width/2;
  ctx.drawImage(image, 0, 0, sw, image.height, x, y+h-height, half, height);
  ctx.drawImage(image, sw, 0, sw, image.height, x+w-half, y+h-height, half, height);
}
