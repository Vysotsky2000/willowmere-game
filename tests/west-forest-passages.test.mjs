import assert from 'node:assert/strict';
import test from 'node:test';
import { clearLine, ground, pathTo, places, resumeFeet } from '../west-forest/movement.mjs';

const forest = (x, y) => ground('forest', x, y);
const point = ([x, y]) => ({ x, y });

const passages = {
  oak: [[995,488],[1000,425],[970,397],[925,321],[870,293],[853,295],[840,250],[765,247],[691,284],[650,330],[673,425]],
  birch: [[552,250],[550,203],[542,171],[576,158],[609,176],[602,216]],
  glade: [[287,424],[292,389],[300,345],[311,316],[333,301],[369,288]],
  hazel: [[1466,444],[1444,411],[1400,386],[1340,388],[1282,399],[1242,423]],
  shelf: [[1220,547],[1226,579],[1206,606],[1180,628]],
  pool: [[1000,804],[1064,842],[1130,873],[1188,887],[1215,889],[1250,875]]
};

test('the oak opening and five connecting clearings permit uninterrupted foot movement both ways', () => {
  for (const [name, route] of Object.entries(passages)) {
    const points = route.map(point);
    assert.ok(pathTo('forest', places.home, points[0]), name + ' from the stable');
    assert.ok(pathTo('forest', points.at(-1), places.home), name + ' back to the stable');
    for (const [i, start] of points.slice(0, -1).entries()) {
      const end = points[i + 1];
      assert.ok(clearLine(start, end, forest) && clearLine(end, start, forest), name + ' at ' + route[i]);
    }
  }
});

test('the woodland passages retain two birch bases, solid roots, slate and deep brush', () => {
  for (const [x,y,rx,ry] of [[527,168,7,4],[590,183,6,4]]) {
    for (const [dx,dy] of [[0,0],[rx-1,0],[0,ry-1]]) assert.equal(forest(x+dx,y+dy),false);
    for (const [dx,dy] of [[rx+2,0],[-rx-2,0],[0,ry+2],[0,-ry-2]]) assert.equal(forest(x+dx,y+dy),true);
  }
  for (const at of [[855,410],[824,440],[1290,431],[251,380],[1184,658],[1245,855],[1150,788],
                    [403,222],[803,135],[176,392],[1444,320],[112,912]]) {
    assert.equal(forest(...at),false,'solid wood, stone, water or dense brush at '+at);
  }
  assert.deepEqual(resumeFeet('forest',853.4,294.9),{x:853.4,y:294.9});
});
