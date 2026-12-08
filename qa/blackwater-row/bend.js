import {createPainter} from './paint.js';
import {readLights, douseLamp, relightLamp, enterCottage} from './house.js';

const scene = document.querySelector('#scene');
const status = document.querySelector('#status');
const action = document.querySelector('#action');
const cottage = document.querySelector('#cottage');
const stretchName = document.querySelector('#stretch-name');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const ease = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

// World x=0 is the join. The feet corridor follows the back verge and the
// waterside rail, opening up the stair treads as far as the ferry threshold.
const edges = [
  [-595,394,485],[-550,378,474],[-527,357,467],[-512,331,462],
  [-498,310,457],[-474,289,450],[-384,288,422],[-354,292,413],
  [-340,311,409],[-321,330,402],[-297,349,395],[-277,349,390],
  [-251,308,380],[-205,288,363],[-155,265,349],[-87,236,326],
  [0,205,302],[17,208,296],[83,188,272],[135,155,251],[198,127,231],
  [253,114,208],[298,122,193],[352,127,171],[404,124,151],[470,120,133]
];
const landing = {x:146,y:226};
const lightReach = {x:184,y:224};
const wick = {x:243,y:102};
// At this footprint the reaching torch meets the glass. A nearby tap takes
// one short step into this pose. Distant taps only approach the post.
const torchRange = 56;
const hero = {...landing, face:'right', moving:false, step:0, scale:1};
function laneAt(x) {
  const high = edges.findIndex(point => point[0] >= x);
  if (high <= 0) return edges[high === 0 ? 0 : edges.length - 1].slice(1);
  const a = edges[high - 1], b = edges[high];
  const t = (x - a[0]) / (b[0] - a[0]);
  return [a[1] + t * (b[1] - a[1]), a[2] + t * (b[2] - a[2])];
}
function onLane(x, y) {
  x = clamp(x, edges[0][0], edges.at(-1)[0]);
  const [back, front] = laneAt(x);
  return {x, y:clamp(y, back, front)};
}
const distance = (a,b) => Math.hypot(a.x - b.x, a.y - b.y);
function cameraForHero() {
  const height = 760;
  const width = Math.min(760, height * scene.clientWidth / Math.max(1, scene.clientHeight));
  // At the landing, frame both windows and the glass together. Ease away from
  // that composition as the hero walks west, keeping his torch hand in view.
  const westLead = 170 * ease((hero.x + 320) / 452);
  const center = hero.x < 132 ? hero.x + westLead : 302 + Math.max(0, hero.x - 212);
  return {x:clamp(center - width / 2, -680, 760 - width), y:0, width, height};
}
const held = new Set();
const axes = {ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1],
  a:[-1,0],d:[1,0],w:[0,-1],s:[0,1]};
let destination = null, stickX = 0, stickY = 0;
const stick = window.WillowmereIndoorJoystick.attach(document.querySelector('#stick'), (x,y) => {
  stickX = x; stickY = y;
  if (x || y) destination = null;
});
function stopWalking() {
  held.clear(); destination = null; hero.moving = false; stick.reset();
}
let saved = readLights();
let room = 'bend', onScreen = true, paint, frame = 0, last = null, clock = 0;
let windowsAt = null, patrolAt = null, shade = null, snuffAt = null, catchAt = null;
let lamp = saved.lampOut ? 'out' : 'lit';
let camera = cameraForHero(), painted = 0, notice = '', noticeUntil = 0;
const place = (p, arrival) => { destination = {point:p, arrival}; };
function say(text, duration = 2.4) {
  notice = text; noticeUntil = clock + duration;
}
function canShow() {
  return room === 'bend' && onScreen && !document.hidden;
}
function schedule() {
  if (paint && canShow() && !frame) frame = requestAnimationFrame(tick);
}
function suspend() {
  cancelAnimationFrame(frame); frame = 0; last = null; stopWalking();
}
function move(dt) {
  let x = stickX, y = stickY;
  for (const key of held) { x += axes[key][0]; y += axes[key][1]; }
  if (x || y) destination = null;
  let remaining = Infinity;
  if (destination) {
    x = destination.point.x - hero.x; y = destination.point.y - hero.y;
    remaining = Math.hypot(x,y);
  }
  const length = Math.hypot(x,y);
  if (length > 0) {
    const stride = Math.min(dt * 115 * Math.min(1,length), remaining);
    const next = onLane(hero.x + x / length * stride, hero.y + y / length * stride);
    const moved = distance(next,hero);
    if (Math.abs(next.x - hero.x) > .05) hero.face = x > 0 ? 'right' : 'left';
    Object.assign(hero,next);
    hero.step += moved / 12;
    hero.moving = moved > .01;
  } else hero.moving = false;
  if (destination && distance(destination.point,hero) < 1.2) {
    const arrive = destination.arrival;
    Object.assign(hero, destination.point);
    destination = null; hero.moving = false;
    arrive?.();
  }
}
function refreshPersistentLights() {
  saved = readLights();
  lamp = saved.lampOut ? 'out' : 'lit';
  windowsAt = patrolAt = snuffAt = catchAt = shade = null;
}
function openCottage() {
  suspend(); room = 'house'; scene.dataset.room = room;
  enterCottage(({newRescue}) => {
    refreshPersistentLights();
    room = 'bend'; scene.dataset.room = room; hero.face = 'right';
    if (newRescue) {
      windowsAt = clock;
      say('A light comes on inside.', 2.25);
    }
    schedule();
  });
}
function startCatch() {
  if (room !== 'bend' || lamp !== 'out' || distance(hero,lightReach) > 3) return;
  if (!relightLamp()) { say('Tap the lamp again to save its light.'); return; }
  hero.face = 'right'; saved = readLights();
  lamp = 'catching'; catchAt = clock;
  say('The wick catches.', 2);
}
function approachLamp() {
  if (lamp !== 'out') return;
  if (distance(hero,lightReach) <= torchRange) {
    place(lightReach, startCatch);
  } else {
    place(lightReach, () => say('Tap the lamp to relight it.'));
    say('Walk up to the lamp.');
  }
}
function showControl() {
  const canRelight = lamp === 'out' && distance(hero,lightReach) <= torchRange;
  action.hidden = !canRelight;
  if (canRelight && action.textContent !== 'Relight lamp') action.textContent = 'Relight lamp';
  const atSteps = hero.x < -56;
  const title = atSteps ? 'Ferry steps' : 'Culvert bend';
  if (stretchName.textContent !== title) stretchName.textContent = title;
  const entry = distance(hero,landing) < 20 ? 'Enter cottage' : 'Walk to cottage';
  if (cottage.textContent !== entry) cottage.textContent = entry;
  let text = saved.rescued ? 'The cottage windows shine across the water.' : 'The waterside cottage is dark.';
  if (atSteps) text = hero.x < -390 && hero.y < 325
    ? 'The ferryman’s door is shut.' : 'Stone steps lead up to the ferryman’s door.';
  if (lamp === 'out') text = canRelight ? 'Touch the wick with your torch.' :
    atSteps ? 'Follow the lane east to the dark lamp.' : 'Walk close enough to light the wick.';
  if (clock < noticeUntil) text = notice;
  if (status.textContent !== text) status.textContent = text;
}
function updateLights() {
  const age = windowsAt == null ? Infinity : clock - windowsAt;
  // Reduced motion still shows the two separate houseside beats.
  const left = saved.rescued ? (reduced.matches ? Number(age >= .06) : ease((age - .1) / .55)) : 0;
  const right = saved.rescued ? (reduced.matches ? Number(age >= .38) : ease((age - .85) / .6)) : 0;
  if (saved.rescued && right === 1 && lamp === 'lit' && !saved.shadeSeen && !shade) {
    if (patrolAt === null) patrolAt = clock + 2.6;
    else if (clock >= patrolAt) shade = {started:clock,x:639,y:124,progress:0,attempted:false};
  }
  if (shade) {
    const age = clock - shade.started;
    // The hand is registered 82 units left and 94 units above the Shade's
    // feet in the painted plate. Its arc crosses the glass in world space.
    shade.x = age < 2.55 ? 639 - 100 * age
      : age < 4.25 ? 384 - (age - 2.55) * 62
      : 278.6 - (age - 4.25) * 102;
    shade.y = 196 - (shade.x - 326) * .15;
    shade.progress = clamp(age / 7.7, 0, 1);
    const hand = {x:shade.x - 82, y:shade.y - 94};
    if (!shade.attempted && lamp === 'lit' && distance(hand, wick) <= 40) {
      shade.attempted = true;
      if (douseLamp()) {
        saved = readLights(); snuffAt = clock; lamp = 'snuffing';
        say('The Shade drinks the flame.', 1.6);
      } else say('The lamp flickers, then holds.');
    }
    if (shade.progress === 1) { shade = null; patrolAt = null; }
  }
  let strength = lamp === 'out' ? 0 : 1, lean = 0;
  if (lamp === 'snuffing') {
    const t = (clock - snuffAt) / (reduced.matches ? .15 : .76);
    lean = Math.sin(clamp(t,0,1) * Math.PI) * .98;
    strength = 1 - ease((t - .12) / .85);
    if (t >= 1) { lamp = 'out'; strength = 0; }
  }
  let catching = null;
  if (lamp === 'catching') {
    const elapsed = clock - catchAt;
    strength = ease(elapsed / (reduced.matches ? .12 : .66));
    if (elapsed < (reduced.matches ? .15 : .86)) catching = elapsed;
    else lamp = 'lit';
  }
  return {left,right,lean,lamp:strength,catching};
}
function writeState(key,value) {
  const text = String(value);
  if (scene.dataset[key] !== text) scene.dataset[key] = text;
}
function tick(now) {
  frame = 0;
  if (!canShow()) { last = null; return; }
  const dt = last === null ? 0 : Math.min(.09,(now - last) / 1000);
  last = now; clock += dt;
  move(dt);
  if (!canShow()) return;
  hero.scale = clamp(1 + (hero.y - 224) * .0032, .65, 1.06);
  camera = cameraForHero();
  const lights = updateLights();
  const drawn = paint({camera,hero,shade,...lights,seconds:clock,reduced:reduced.matches});
  showControl();
  writeState('camera',JSON.stringify(camera)); writeState('drawn',drawn.join(','));
  writeState('lamp',lamp); writeState('left',lights.left.toFixed(3)); writeState('right',lights.right.toFixed(3));
  writeState('heroX',Math.round(hero.x)); writeState('heroY',Math.round(hero.y));
  writeState('shadeX',shade ? Math.round(shade.x) : ''); writeState('drawCount',++painted);
  writeState('ready','true'); schedule();
}
scene.addEventListener('pointerdown', e => {
  if (room !== 'bend' || !paint) return;
  const box = scene.getBoundingClientRect();
  const x = camera.x + (e.clientX - box.left) * camera.width / box.width;
  const y = camera.y + (e.clientY - box.top) * camera.height / box.height;
  if (distance({x,y},wick) < 38 || (Math.abs(x - 292) < 20 && y > 115 && y < 225)) {
    if (lamp === 'out') approachLamp();
    else place(lightReach);
  } else if (x >= -476 && x <= -382 && y >= 130 && y < 286) {
    const threshold = {x:-432,y:290};
    const climb = () => place(threshold, () => say('The ferryman’s door is shut.'));
    if (hero.x >= -485 && hero.x <= -363 && hero.y < 378) climb();
    else place({x:threshold.x,y:378}, climb);
  } else if (x > 145 && x < 565 && y > 270 && y < 541) place(landing,openCottage);
  else if (x >= edges[0][0] - 25 && x <= edges.at(-1)[0] + 25) {
    const [back, front] = laneAt(x);
    if (y >= back - 24 && y <= front + 20) place(onLane(x,y));
  }
});
document.addEventListener('keydown', e => {
  if (room !== 'bend' || !axes[e.key] || e.target.closest('#stick') || e.altKey || e.ctrlKey || e.metaKey) return;
  e.preventDefault(); held.add(e.key);
});
document.addEventListener('keyup', e => held.delete(e.key));
window.addEventListener('blur',stopWalking);
cottage.onclick = () => { if (paint && room === 'bend') place(landing,openCottage); };
action.onclick = approachLamp;
document.addEventListener('blackwater-map', ({detail}) => {
  room = detail.open ? 'map' : 'bend'; scene.dataset.room = room;
  if (detail.open) suspend(); else schedule();
});
document.addEventListener('visibilitychange', () => { if (document.hidden) suspend(); else schedule(); });
new IntersectionObserver(([entry]) => {
  onScreen = entry.isIntersecting;
  if (!onScreen) suspend(); else schedule();
}).observe(scene);
window.addEventListener('storage', e => {
  if (room === 'bend' && (e.key === null || e.key.startsWith('willowmere-qa-blackwater-row-v1'))) {
    refreshPersistentLights(); schedule();
  }
});
scene.dataset.room = room;
status.textContent = 'Opening the culvert path…';
async function load() {
  try {
    paint = await createPainter(scene); schedule();
  } catch {
    status.textContent = 'The painting could not open.';
    action.textContent = 'Retry painting'; action.hidden = false;
    action.onclick = () => { action.hidden = true; action.onclick = approachLamp; load(); };
  }
}
load();
