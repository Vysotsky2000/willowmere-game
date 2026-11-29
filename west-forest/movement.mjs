import { brushAt, allPassages } from './brush.mjs';
import { buildForestGround, woodlandClearings } from './woodland-ground.mjs?v=survival1';
import { stableRoom, roomForeground, stallOpenings } from './stable-room.mjs';
/* Map coordinates follow the dry painted ground. Actors are placed by their feet. */
export const maps = {
  inside: stableRoom,
  stable: {
    width: 768,
    height: 512,
    image: 'stable-art/scene-raster.json',
    lanes: [
      {
        radius: 12,
        points: [
          [8, 354],
          [104, 356],
          [236, 353],
          [385, 355],
          [536, 355],
          [680, 354],
          [759, 354]
        ]
      }
    ],
    clearings: [
      [
        [78, 345],
        [83, 309],
        [95, 273],
        [133, 222],
        [159, 204],
        [218, 192],
        [552, 192],
        [566, 202],
        [608, 208],
        [652, 244],
        [668, 299],
        [683, 339],
        [661, 357],
        [81, 357]
      ],
      ...stallOpenings.map(([west, east]) => [[west, 175], [east, 175], [east, 201], [west, 201]]),
      [
        [10, 353], [756, 352], [756, 363], [713, 368], [683, 374],
        [664, 387], [652, 401], [627, 411], [610, 421], [574, 438],
        [548, 440], [535, 426], [519, 422], [500, 431], [477, 437],
        [445, 435], [419, 437], [400, 448], [372, 448], [352, 439],
        [340, 426], [321, 429], [301, 423], [277, 423], [249, 423],
        [226, 416], [206, 410], [185, 413], [166, 418], [147, 413],
        [124, 402], [110, 400], [100, 388], [91, 380], [72, 374],
        [42, 369], [10, 365]
      ]
    ]
  },
  forest: {
    width: 1536,
    height: 1024,
    image: 'forest-art/scene-raster.json',
    lanes: [
      {
        radius: 16,
        points: [
          [1527, 484],
          [1450, 482],
          [1384, 480],
          [1328, 499],
          [1260, 531],
          [1198, 545],
          [1150, 533],
          [1085, 507],
          [1033, 487],
          [989, 487],
          [942, 505],
          [909, 538],
          [864, 573],
          [816, 580],
          [762, 577],
          [704, 560],
          [644, 539],
          [596, 510],
          [558, 477],
          [536, 448],
          [506, 420],
          [462, 396],
          [418, 377],
          [406, 346],
          [415, 316],
          [440, 283],
          [453, 256],
          [431, 237],
          [403, 235]
        ]
      },
      {
        radius: 13,
        points: [
          [536, 448],
          [511, 455],
          [462, 463],
          [430, 474],
          [410, 495],
          [407, 524],
          [406, 549],
          [380, 561],
          [335, 562]
        ]
      },
      {
        radius: 14,
        points: [
          [864, 573],
          [880, 599],
          [905, 625],
          [924, 650],
          [924, 688],
          [926, 724],
          [937, 749],
          [963, 768],
          [996, 785],
          [1014, 811]
        ]
      }
    ],
    clearings: [
      [
        [83, 500],
        [137, 470],
        [230, 452],
        [301, 460],
        [364, 485],
        [398, 515],
        [384, 556],
        [355, 590],
        [294, 616],
        [217, 625],
        [158, 601],
        [100, 592]
      ]
    ]
  }
};
export const places = {
  doorway: { map: 'stable', x: 283, y: 184, name: 'Stable doorway' },
  innerStalls: { map: 'inside', x: 384, y: 222, name: 'Stable stalls' },
  roomExit: { map: 'inside', x: 382, y: 468, name: 'Stable yard' },
  village: { map: 'stable', x: 745, y: 354, name: 'Village lane' },
  gate: { map: 'stable', x: 22, y: 354, name: 'West forest' },
  stalls: { map: 'stable', x: 381, y: 220, name: 'Stable stalls' },
  practice: { map: 'stable', x: 255, y: 274, name: 'Practice rail' },
  home: { map: 'forest', x: 1515, y: 484, name: 'Stable yard' },
  oak: { map: 'forest', x: 995, y: 488, name: 'Split oak' },
  pool: { map: 'forest', x: 976, y: 778, name: 'Slate pool' },
  glade: { map: 'forest', x: 313, y: 553, name: 'Fern glade' },
  hut: { map: 'forest', x: 418, y: 239, name: 'Forester’s hut' }
};
export function roadCrossing(map, x, y, dx) {
  if (map === 'stable' && x <= 10 && Math.abs(y - 354) <= 12 && dx < 0) return 'gate';
  // The return opening widens north of the lane; use its actual walkable apron.
  if (map === 'forest' && x >= 1524 && dx > 0 && feetFree(map, x, y)) return 'home';
  return null;
}
export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
function inside(x, y, polygon) {
  let result = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [ax, ay] = polygon[i],
      [bx, by] = polygon[j];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) result = !result;
  }
  return result;
}
function onLane(x, y, lane) {
  for (let i = 1; i < lane.points.length; i++) {
    const [ax, ay] = lane.points[i - 1],
      [bx, by] = lane.points[i],
      dx = bx - ax,
      dy = by - ay;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
    if ((ax + t * dx - x) ** 2 + (ay + t * dy - y) ** 2 <= lane.radius ** 2) return true;
  }
  return false;
}
export const raised = {
  inside: roomForeground,
  stable: [
    {
      asset: 'lower-west-rail',
      x: 85, y: 365, w: 162, h: 38,
      base: [[101, 395], [145, 398], [189, 397], [233, 397]],
      thickness: 3
    },
    {
      asset: 'lower-east-rail',
      x: 487, y: 364, w: 190, h: 39,
      base: [[496, 397], [540, 398], [583, 397], [621, 396], [666, 395]],
      thickness: 3
    },
    {
      asset: 'west-rail',
      x: 70,
      y: 294.5,
      w: 147,
      h: 45,
      base: [
        [87, 322],
        [126, 329],
        [168, 331],
        [208, 330]
      ],
      thickness: 3
    },
    {
      asset: 'east-rail',
      x: 535,
      y: 292,
      w: 147,
      h: 45,
      base: [
        [546, 332],
        [584, 331],
        [628, 328],
        [673, 324]
      ],
      thickness: 3
    }
  ],
  forest: [
    {
      asset: 'fork-pines',
      x: 438,
      y: 444,
      w: 125,
      h: 125,
      base: [
        [473, 559],
        [522, 548]
      ],
      thickness: 6
    }
  ]
};
export function baseAt(prop, x) {
  for (let i = 1; i < prop.base.length; i++) {
    const [ax, ay] = prop.base[i - 1],
      [bx, by] = prop.base[i];
    if (x <= bx) return ay + (by - ay) * Math.max(0, (x - ax) / (bx - ax));
  }
  return prop.base.at(-1)[1];
}
let forestGround;
export function ground(id, x, y, opened) {
  if (id === 'forest') {
    forestGround ??= buildForestGround(maps.forest);
    return forestGround(x, y) && !brushAt(x, y, opened);
  }
  const m = maps[id];
  if (
    raised[id].some(
      (p) =>
        x >= p.base[0][0] - 2 && x <= p.base.at(-1)[0] + 2 && Math.abs(y - baseAt(p, x)) <= p.thickness
    )
  )
    return false;
  return (
    x >= 5 &&
    y >= 5 &&
    x < m.width - 5 &&
    y < m.height - 5 &&
    (m.clearings.some((p) => inside(x, y, p)) || m.lanes.some((l) => onLane(x, y, l)))
  );
}
export function resumeFeet(id, x, y, opened, props = []) {
  if (!Object.hasOwn(maps, id) || !Number.isFinite(x) || !Number.isFinite(y)) return null;
  if (feetFree(id, x, y, props, opened)) return { x, y };
  if (id !== 'forest') return null;
  const { clearings, lanes } = maps.forest;
  if (![...clearings, ...woodlandClearings].some(p => inside(x, y, p)) && !lanes.some(l => onLane(x, y, l))) return null;
  // Older saves can sit inside a revised tree base, a hoof or a closed passage.
  // Settle on the closest dry foot position without touching the profile.
  let nearest = null, best = Infinity;
  for (let dy = -24; dy <= 24; dy++) for (let dx = -24; dx <= 24; dx++) {
    const squared = dx * dx + dy * dy;
    if (squared < best && feetFree(id, x + dx, y + dy, props, opened)) {
      best = squared;
      nearest = { x: x + dx, y: y + dy };
    }
  }
  return nearest;
}
export function feetFree(id, x, y, props = [], opened) {
  return ground(id, x, y, opened) && !props.some((p) => ((x - p.x) / p.rx) ** 2 + ((y - p.y) / p.ry) ** 2 < 1);
}
export function clearLine(a, b, free) {
  const n = Math.max(1, Math.ceil(distance(a, b) / 2));
  for (let i = 1; i <= n; i++) {
    const t = i / n,
      x = a.x + (b.x - a.x) * t,
      y = a.y + (b.y - a.y) * t;
    if (!free(x, y)) return false;
    // Keep smoothed chords clear of corners between timestep samples.
    if (i < n && (!free(x - 0.9, y) || !free(x + 0.9, y) || !free(x, y - 0.9) || !free(x, y + 0.9)))
      return false;
  }
  return true;
}
const grids = new Map();
const step = 8;
function grid(id) {
  if (grids.has(id)) return grids.get(id);
  const cols = Math.ceil(maps[id].width / step),
    rows = Math.ceil(maps[id].height / step),
    open = new Uint8Array(cols * rows);
  for (let i = 0; i < open.length; i++)
    open[i] = ground(id, (i % cols) * step, Math.floor(i / cols) * step, allPassages);
  const data = { cols, open };
  grids.set(id, data);
  return data;
}
export function pathTo(id, start, goal, props = [], opened) {
  const free = (x, y) => feetFree(id, x, y, props, opened);
  if (!free(goal.x, goal.y)) return null;
  if (clearLine(start, goal, free)) return [goal];
  const { cols, open } = grid(id),
    point = (i) => ({ x: (i % cols) * step, y: Math.floor(i / cols) * step });
  function anchor(p) {
    let best = -1,
      score = Infinity;
    for (let yy = -2; yy <= 2; yy++)
      for (let xx = -2; xx <= 2; xx++) {
        const i = (Math.round(p.y / step) + yy) * cols + Math.round(p.x / step) + xx,
          q = point(i),
          d = distance(p, q);
        if (open[i] && d < score && clearLine(p, q, free)) {
          best = i;
          score = d;
        }
      }
    return best;
  }
  const first = anchor(start),
    last = anchor(goal);
  if (first < 0 || last < 0) return null;
  const prev = new Int32Array(open.length).fill(-1),
    queue = [first];
  prev[first] = first;
  for (let n = 0; n < queue.length && prev[last] < 0; n++) {
    const i = queue[n],
      a = point(i);
    for (const offset of [1, -1, cols, -cols, cols - 1, cols + 1, -cols - 1, -cols + 1]) {
      const j = i + offset;
      if (open[j] && prev[j] < 0 && clearLine(a, point(j), free)) {
        prev[j] = i;
        queue.push(j);
      }
    }
  }
  if (prev[last] < 0) return null;
  const back = [goal];
  for (let j = last; j !== first; j = prev[j]) back.push(point(j));
  back.push(point(first));
  const stops = [];
  let a = start;
  for (let i = back.length - 1; i >= 0; i--) {
    while (i > 0 && clearLine(a, back[i - 1], free)) i--;
    a = back[i];
    stops.push(a);
  }
  return stops;
}
