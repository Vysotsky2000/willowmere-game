import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import test from 'node:test';
import vm from 'node:vm';

const {createCanvas, loadImage} = createRequire(import.meta.url)('@napi-rs/canvas');
const asset = name => new URL('../village-2d/' + name, import.meta.url);

test('the painted river span removes both personal layers and releases the swimmer in front of the downstream pier', async () => {
  const svg = readFileSync(asset('bridge-river-span.svg'), 'utf8');
  const span = await loadImage(Buffer.from(svg.match(/base64,([^"]+)/)[1], 'base64'));
  const window = {};
  const canvases = [];
  const document = {createElement() {
    const canvas = createCanvas(1, 1);
    canvases.push(canvas);
    return canvas;
  }};
  const script = readFileSync(asset('river-depth.js'), 'utf8');
  vm.runInNewContext(script, {window, atob, document});
  const [mask] = canvases;
  const gSource = createCanvas(span.width, span.height).getContext('2d');
  gSource.drawImage(span, 0, 0);
  const alpha = g => g.getImageData(0, 0, span.width, span.height).data.filter((_, i) => i % 4 === 3);
  assert.deepEqual(alpha(mask.getContext('2d')), alpha(gSource), 'all alpha samples match the inspected painted cutout');
  const depth = window.WillowmereRiverDepth;
  const g = createCanvas(1536, 1024).getContext('2d');
  let entry = 1;
  const hero = {x:1324, y:711};
  const swim = {
    status:() => ({throughArch:entry < 3}), isActive:() => true,
    draw(ink) {
      ink.fillStyle = 'white';
      ink.fillRect(hero.x + 2, hero.y - 10, 4, 3);
    }
  };
  function probe(x, y) {
    hero.x = x; hero.y = y;
    g.clearRect(0, 0, 1536, 1024);
    depth.draw(g, hero, 500, ink => {
      ink.fillStyle = 'red';
      ink.fillRect(x - 2, y - 30, 4, 4);
    }, swim);
    return [g.getImageData(x, y - 29, 1, 1).data[3],
      g.getImageData(x + 3, y - 9, 1, 1).data[3]];
  }
  assert.deepEqual(probe(1367, 610), [255, 255], 'open upstream water');
  assert.deepEqual(probe(1324, 711), [0, 0], 'opaque deck');
  swim.drawSwimmer=ink=>{
    // Deliberately draw separate sleeves, not the world walking sprite.
    ink.fillStyle='blue';
    ink.fillRect(hero.x-16,hero.y-30,24,4);
    return true;
  };
  assert.deepEqual(probe(1367,610),[255,255],'animated swimmer in open water');
  assert.deepEqual(probe(1324,711),[0,0],'painted span masks the animated swimmer and its wake');
  assert.deepEqual(probe(1242,754),[255,255],'animated swimmer visible through the opening');
  delete swim.drawSwimmer;

  assert.equal(depth.torchVisibility(1324, 680, hero, swim), 0);
  assert.deepEqual(probe(1242, 754), [255, 255], 'through the opening');
  assert.deepEqual(probe(1164, 801), [255, 255], 'in front of the west pier');
  entry = 3;
  assert.deepEqual(probe(1174, 773), [255, 255], 'downstream launch');
});
