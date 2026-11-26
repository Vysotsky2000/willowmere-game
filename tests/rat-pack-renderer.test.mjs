import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

test('a streamed foe atlas is cropped once, after its pixels can be drawn', () => {
  const script = readFileSync(new URL('../combat/rat-pack-view.js', import.meta.url), 'utf8');
  const atlas = {naturalWidth: 1254, complete: false};
  let crops = 0;
  const document = {createElement(tag) {
    assert.equal(tag, 'canvas');
    crops++;
    const crop = {painted: false};
    crop.getContext = () => ({
      drawImage(source) { crop.painted = source.complete && source.naturalWidth > 0; },
      clearRect() {}
    });
    return crop;
  }};
  const window = {matchMedia: () => ({matches: false})};
  vm.runInNewContext(script, {window, document});
  const rendered = [];
  const B = {images: {foes: atlas}, ctx: {
    save() {}, restore() {}, drawImage(image) { rendered.push(image); }
  }};
  const draw = () => window.WillowmereRatPackView.drawRoadRat(B, 100, false);
  draw();
  draw();
  assert.equal(crops, 0);
  assert.equal(rendered.length, 0);
  atlas.complete = true;
  atlas.naturalWidth = 0; // Failed load.
  draw();
  assert.equal(crops, 0);
  atlas.naturalWidth = 1254;
  draw();
  draw();
  assert.equal(crops, 1);
  assert.equal(rendered.length, 2);
  assert.equal(rendered[0].painted, true);
  assert.equal(rendered[0], rendered[1]);
});
