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

export function drawWoodlandActor(screen, scratch, actor, layers) {
  const {x:left, y:top, w:spanX, h:spanY} = actor.bounds ?? {x:actor.x-39, y:actor.y-79, w:78, h:83};
  const right = left+spanX, bottom = top+spanY;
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
  // Remove only covered actor pixels. The already-lit painting (or a nearer
  // actor) shows through, with no colour seam at a fractional camera position.
  brush.save();
  brush.setTransform(1, 0, 0, 1, 0, 0);
  brush.globalCompositeOperation = 'destination-out';
  for (const p of cover) {
    // Sample only the overlapping native texels, with a pixel for filtering.
    const x = Math.max(p.x, Math.floor(left) - 1);
    const y = Math.max(p.y, Math.floor(top) - 1);
    const w = Math.min(p.x + p.w, Math.ceil(right) + 1) - x;
    const h = Math.min(p.y + p.h, Math.ceil(bottom) + 1) - y;
    brush.drawImage(p.image, x - p.x, y - p.y, w, h,
      x * transform.a + transform.e - dx, y * transform.d + transform.f - dy,
      w * transform.a, h * transform.d);
  }
  brush.restore();
  screen.save();
  screen.setTransform(1, 0, 0, 1, 0, 0);
  screen.drawImage(scratch, dx, dy);
  screen.restore();
}
