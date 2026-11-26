import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readSceneRaster } from '../tools/assets/read-scene-raster.mjs';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { maps, raised } from '../west-forest/movement.mjs';

const url = (name) => new URL('../west-forest/' + name, import.meta.url);
function cutout(name) {
  const svg = readFileSync(url(name), 'utf8');
  const [, png] = /href="data:image\/png;base64,([^"]+)"/.exec(svg);
  return loadImage(Buffer.from(png, 'base64'));
}

function pixels(image, x, y, width, height) {
  const ctx = createCanvas(width, height).getContext('2d');
  ctx.drawImage(image, -x, -y);
  return ctx.getImageData(0, 0, width, height).data;
}

test('moonlit needles keep the original alpha and match the paint at the collision map coordinates', async () => {
  const prop = raised.forest.find((p) => p.asset === 'fork-pines');
  const [original, alternate, map] = await Promise.all([
    cutout(prop.asset + '.svg'), cutout('fork-pines-moonlit.svg'),
    loadImage(readSceneRaster(url('moonlit-art/scene-raster.json')))
  ]);
  assert.deepEqual([map.width, map.height], [maps.forest.width, maps.forest.height]);
  for (const image of [original, alternate]) {
    assert.deepEqual([image.width, image.height], [prop.w, prop.h]);
  }
  const old = pixels(original, 0, 0, prop.w, prop.h);
  const night = pixels(alternate, 0, 0, prop.w, prop.h);
  const background = pixels(map, prop.x, prop.y, prop.w, prop.h);
  let opaque = 0;
  for (let i = 0; i < old.length; i += 4) {
    assert.equal(night[i + 3], old[i + 3], 'changed pine silhouette at pixel ' + i / 4);
    const alpha = night[i + 3];
    if (alpha === 255) opaque++;
    for (let channel = 0; channel < 3; channel++) {
      const diff = Math.abs(night[i + channel] - background[i + channel]);
      if (alpha === 255) assert.equal(diff, 0, 'offset pine paint at pixel ' + i / 4);
      else assert.ok(diff * alpha / 255 <= 1, 'daytime fringe at pixel ' + i / 4);
    }
  }
  assert.ok(opaque > 0 && opaque < prop.w * prop.h);
});
