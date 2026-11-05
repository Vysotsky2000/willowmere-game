import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const scene=JSON.parse(fs.readFileSync('public/preview/scene-build26.json','utf8'));

test('Build26 preview keeps bridge deck behind actor and sorts parapet by world depth',()=>{
  assert.equal(scene.sprites.length,100);
  const hero=scene.sprites.find(s=>s.layer==='actor');
  const back=scene.sprites.find(s=>s.id==='bridge-back');
  const front=scene.sprites.find(s=>s.id==='bridge-front');
  assert.ok(hero&&back&&front);
  assert.equal(back.layer,'bridge');assert.equal(front.layer,'overlay');
  assert.ok(front.depthY>front.worldPosition.y && front.depthY<=front.worldPosition.y+front.size.y, 'Front wall should sort at its visible foot');
  assert.ok(hero.depthY<front.depthY, 'Hero behind front wall is occluded');
  assert.ok(front.depthY<front.depthY+45, 'Actor on near bank can move ahead of wall');
  assert.ok(front.size.x>120&&front.size.x<400);
  assert.ok(back.size.x>front.size.x);
  assert.ok(back.worldPosition.x>=100&&back.worldPosition.y>=400);
  assert.ok(scene.sprites.filter(s=>s.layer==='terrain').length>=20);
  const teal=scene.lights.find(l=>l.id==='alchemist-window-teal');
  assert.ok(teal,'alchemist must have its own directional light');
  assert.equal(teal.color,0x63b3ae);
  assert.ok(teal.coneHalfAngle>=45&&teal.coneHalfAngle<=75);
  assert.equal(scene.lights.length,7,'six existing lanterns plus alchemist window');
});
