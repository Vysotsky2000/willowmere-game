// The bounds register each independent alpha image to both original paintings.
// Depth is the foot of this plant, never the bottom of its rectangular image.
export const woodlandLayers = [
  ['hut-stump',474,208,77,58,250], ['hut-spruce',542,192,95,181,360],
  ['glade-spruce',313,248,88,134,361], ['east-sapling',1382,366,82,89,440],
  ['glade-blossom',273,353,140,112,450], ['oak-west-limb',597,49,262,421,425],
  ['oak-east-roots',860,335,154,130,431],
  ['split-oak',727,41,373,433,463],
  ['hut-birch-west',441,-6,119,183,171],
  ['hut-birch-east',539,17,117,176,186],
  ['lane-maple',1064,338,163,172,490], ['lane-fern',1167,440,82,75,499],
  ['west-blossom',30,530,98,84,605], ['slate-spruce',971,491,141,200,677],
  ['slate-fern',936,611,90,101,692], ['bank-bracken',1198,614,114,106,666],
  ['bank-fern',1198,614,114,106,701],
  ['lane-hazel',1222,333,105,125,445], ['glade-alder',-4,377,122,258,619],
  ['shelf-pine',1135,547,82,108,645], ['shelf-juniper',1107,569,81,90,649],
  ['shelf-juniper-east',1166,571,80,88,650], ['shelf-log',1137,641,101,38,666],
  ['fork-brush',378,373,70,82,440], ['fork-fern',418,397,67,61,449]
].map(([asset,x,y,w,h,depth]) => ({asset,x,y,w,h,depth}));

export function prepareWoodland(paint, masks, createCanvas) {
  const layers = {};
  for (const p of woodlandLayers) {
    const canvas = createCanvas(p.w, p.h);
    const brush = canvas.getContext('2d');
    brush.drawImage(masks[p.asset], 0, 0);
    brush.globalCompositeOperation = 'source-in';
    brush.drawImage(paint, p.x, p.y, p.w, p.h, 0, 0, p.w, p.h);
    brush.globalCompositeOperation = 'source-over';
    layers[p.asset] = canvas;
  }
  return layers;
}

// Blend the last few units of a lateral pass at a canopy lip. Solid trunk
// footprints keep the character on the correct side of the trunk itself.
export function coverAt(feet, base) {
  const behind = Math.min(1, Math.max(0, (base - feet) / 9));
  return behind * behind * (3 - 2 * behind);
}

export function drawWoodlandActor(screen, scratch, actor, layers) {
  const left = actor.x - 39, top = actor.y - 79, right = actor.x + 39, bottom = actor.y + 4;
  const depth = p => p.depthAt ? p.depthAt(actor.x) : p.depth;
  const cover = layers.filter(p => actor.y < depth(p) && left < p.x + p.w && right > p.x &&
    top < p.y + p.h && bottom > p.y);
  if (!cover.length) {
    actor.draw(screen);
    return;
  }
  const transform = screen.getTransform();
  const dx = Math.floor(left * transform.a + transform.e), dy = Math.floor(top * transform.d + transform.f);
  const w = Math.ceil((right - left) * transform.a) + 2, h = Math.ceil((bottom - top) * transform.d) + 2;
  if (scratch.width !== w || scratch.height !== h) {
    scratch.width = w;
    scratch.height = h;
  }
  const brush = scratch.getContext('2d');
  brush.setTransform(1, 0, 0, 1, 0, 0);
  brush.clearRect(0, 0, w, h);
  brush.setTransform(transform.a, 0, 0, transform.d, transform.e - dx, transform.f - dy);
  actor.draw(brush);
  // Restrict the actual prepared plant pixels to this actor. Empty ground and
  // other actors retain their original pixels, even at fractional camera zoom.
  brush.save();
  brush.globalCompositeOperation = 'source-atop';
  for (const p of cover) {
    brush.globalAlpha = coverAt(actor.y, depth(p));
    brush.drawImage(p.image, p.x, p.y, p.w, p.h);
  }
  brush.restore();
  screen.save();
  screen.setTransform(1, 0, 0, 1, 0, 0);
  screen.drawImage(scratch, dx, dy);
  screen.restore();
}
