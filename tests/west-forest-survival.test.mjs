import assert from 'node:assert/strict';
import test from 'node:test';
import { brushAt, passages, allPassages, openedPassages, crossingEnd } from '../west-forest/brush.mjs';
import { clearLine, ground, pathTo, places, resumeFeet } from '../west-forest/movement.mjs';
import { herd } from '../west-forest/herd.mjs';

test('a cleared passage admits feet from both sides without clearing its neighbour or any tree', () => {
  for (const [i, p] of passages.entries()) {
    const open = new Set([p.id]);
    const x = (p.a[0]+p.b[0])/2, y = (p.a[1]+p.b[1])/2;
    assert.equal(brushAt(x,y),p);
    assert.equal(ground('forest',x,y),false);
    assert.equal(ground('forest',x,y,open),true);
    assert.equal(brushAt(...passages[1-i].a,open),passages[1-i]);
    for (const sign of [-1,1]) {
      const start = {x, y:y + sign*(p.radius+1)};
      const free = (x,y) => ground('forest',x,y,open);
      const end = crossingEnd(start,{x:0,y:-sign},p,free);
      assert.ok(end && (end.y-y)*sign < -p.radius);
      assert.ok(clearLine(start,end,free));
    }
    const saved = resumeFeet('forest',x,y);
    assert.ok(saved && !brushAt(saved.x,saved.y));
    assert.deepEqual(resumeFeet('forest',x,y,open),{x,y});
  }
  for (const [x,y] of [[843,410],[853,465],[726,468],[950,423],[590,183],[1208,646],[1152,485]]) {
    assert.equal(ground('forest',x,y,allPassages),false,'permanent wood at '+[x,y]);
  }
});

test('a hero with both checks failed can find each horse, and return to the road', () => {
  for (const h of herd) {
    const landing = {x:h.x+20,y:h.y+8};
    const hooves = [{...h, rx:19, ry:6}];
    assert.ok(pathTo('forest', places.home, landing, hooves), h.name);
    assert.ok(pathTo('forest', landing, places.home, hooves), h.name);
  }
  assert.deepEqual([...openedPassages({story:{healerRescued:true}})], []);
  assert.deepEqual([...openedPassages({story:{westForestPassages:['slate-windfall','unknown','slate-windfall']}})], ['slate-windfall']);
  for (const [x,y] of [[272,673],[1411,354],[743,225]]) assert.ok(ground('forest',x,y));
});
