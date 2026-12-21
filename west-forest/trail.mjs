import { makeRoamSchedule } from './roam-schedule.mjs?v=more-math1';
import { woodlandLayers, drawWoodlandActor } from './woodland-layers.mjs?v=survival1';
import { brushAt, allPassages, openedPassages, crossingEnd, drawHawthorn, hawthorn } from './brush.mjs';
import { showSurvival } from './survival.mjs?v=oak1';
import { clearLine, ground, maps, places as trailPlaces, distance, feetFree, resumeFeet, pathTo, raised, baseAt, roadCrossing } from './movement.mjs?v=return-apron1';
import { stallOpenings, openingAt, returnToYard, roomSpawn, atRoomExit } from './stable-room.mjs';
import { baleFoot, balePlace, baleForVisit, finishBale, drawRoomBale } from './stable-bale.mjs?v=persistence1';
import { rowanHay, rowanBase, hitsRowan, rowanArt, rowanStage, advanceRowan, horseLead, rowanDuel } from './stable-boy.mjs?v=loft1';
import { drawLoft, drawRowan, drawThrow } from './rowan-loft.mjs?v=loft1';
import { workshop, shedDoor, prints, trackNote, shoeState, advanceShoe, shoeObjective, horseNote,
  nextLead, farrierLead, fitBracken } from './farrier-story.mjs?v=bracken-shoe1';
import { paintEave } from './farrier-paint.mjs?v=shoe1';
import { herd, progress, nextHorse, objective, advance, canBeginLesson } from './herd.mjs?v=bracken-shoe1';
import { showStalls, meetHorse } from './encounters.mjs?v=bracken-shoe1';
import { firstRide, advanceRide, perHorse, spare, choices, reward } from './first-ride.mjs?v=feed-count1';
import { watchSites } from './west-watch-rules.mjs?v=root-arithmetic1';
import { nightGrades, nightCanvas, stableLight, paintStableTorch } from './night-palette.mjs?v=grounded1';
import { westScene, westBattle, westSoundSettings, refreshWestSound } from './west-music.mjs?v=roam1';
const places = { ...trailPlaces, ...watchSites, mosswood:{map:"forest",name:"Mosswood path",x:92,y:555}, rowanHay,
  farrier:workshop, prints };
const forestAnchors=Object.values(places).filter(p=>p.map==='forest');
const $ = (id) => document.getElementById(id);
const canvas = $('trail'),
  ctx = canvas.getContext('2d'),
  sheet = $('sheet'),
  panel = $('panel'),
  go = $('go'),
  stickControl = $('stick'),
  stickLabel = stickControl.querySelector('.wm-joystick-label');
const profiles = window.WillowmereProfiles,
  slot = profiles.activeSlot(),
  key = profiles.saveKey(slot);
if (!profiles.readSlot(slot) || !profiles.selectedExplicitly()) location.replace('/village-2d/');
const read = () => profiles.readSlot(slot);
const startingSave = read();
let rowanStatus = rowanStage(startingSave), rowanSearching = false, rowanSession = null;
let shoe = shoeState(startingSave), lessonReady = canBeginLesson(startingSave), farrierSession = null, insideWorkshop = false;
const roamKey=key+'-west-roam-v1';
let roamHistory={};
try { roamHistory=JSON.parse(localStorage.getItem(roamKey)||'{}')||{}; } catch {}
const roam=makeRoamSchedule({history:roamHistory});
const trailParams=new URLSearchParams(location.search);
const roamQuiet=trailParams.has('debug')||trailParams.get('qa')==='1';
let liveRoam=null;

let opened = openedPassages(startingSave),
  quest = progress(startingSave),
  delivery = firstRide(startingSave),
  scene = 'stable',
  hero = { x: 729, y: 354, face: 'left' },
  mounted = false,
  parkedMount = false,
  entryOpening = 0,
  lesson = false;
const rideReduced=matchMedia('(prefers-reduced-motion: reduce)');
let rideStats=startingSave, rideBreath=1, cantering=false, hoofDistance=0;
const rideContact=window.WillowmereWoodlandTravel.contact();
const hoofTrail=[];
const positionKey = key + '-west-trail-v1';
const baleKey = key + '-west-stable-bale-v1';
let roomBale = null, savedBaleId = null;
const fromVillage = new URL(location.href).searchParams.has('from');
if (fromVillage) {
  mounted = quest.trained && startingSave?.villagePosition?.mounted === true;
  history.replaceState(null, '', '/west-forest/');
}
else {
  try {
    const draft = JSON.parse(localStorage.getItem(positionKey));
    const wild = draft?.scene === 'forest' && quest.started && nextHorse(quest);
    const position = draft && resumeFeet(draft.scene, draft.x, draft.y, opened, wild ? [{...wild, rx:19, ry:6}] : []);
    if (position) {
      scene = draft.scene;
      insideWorkshop = scene === 'forest' && draft.workshop === true && distance(position,workshop) <= 26;
      if (scene === 'inside') savedBaleId = draft.baleId;
      hero = { ...position, face: draft.face || 'left' };
      entryOpening = Number.isInteger(draft.entryOpening) && stallOpenings[draft.entryOpening] ? draft.entryOpening : 0;
      lesson = draft.lesson === true && lessonReady && scene !== 'forest';
      mounted = scene !== 'inside' && draft.mounted === true && (quest.trained || lesson);
      parkedMount = scene === 'inside' && draft.parkedMount === true && (quest.trained || lesson);
    }
  } catch {}
}
function remember() {
  if (profiles.activeSlot() !== slot) return;
  try {
    localStorage.setItem(positionKey, JSON.stringify({ ...hero, scene, lesson, mounted, parkedMount, entryOpening, workshop:insideWorkshop || undefined, baleId: scene === 'inside' ? roomBale?.id ?? savedBaleId : undefined }));
  } catch {}
}
function refreshShoe(save) {
  shoe = shoeState(save);
  lessonReady = canBeginLesson(save);
  if (lesson && !lessonReady) {
    lesson = false;
    if (!quest.trained) mounted = parkedMount = false;
  }
}
function record(action, id) {
  if (profiles.activeSlot() !== slot) {
    location.replace('/village-2d/');
    return false;
  }
  const save = read();
  if (!save) return false;
  const changed = action === 'pack-ride' || action === 'deliver-ride' ? advanceRide(save, action, id) : advance(save, action, id);
  if (!changed) {
    quest = progress(save);
    refreshShoe(save);
    delivery = firstRide(save);
    sync();
    return false;
  }
  try {
    localStorage.setItem(key, JSON.stringify(save));

  } catch {
    notice('Saving failed. Try again here.');
    return false;
  }
  quest = progress(save);
  refreshShoe(save);
  delivery = firstRide(save);
  remember();
  sync();
  return true;
}
const travel = window.WillowmereWoodlandTravel;
const lightKey = key + '-west-forest-light-v1';
let lighting = 'torchlit';

let lightRequest = 0;
let lightLoading = false;
const images = {}, nightPaint = {};
const woodlandMasks = {};
const actorCanvas = document.createElement('canvas');
let foliage;
async function image(name, src, collection = images, grade, layout) {
  const bitmap = new Image();
  bitmap.src = src;
  await bitmap.decode();
  collection[name] = bitmap;
  if (grade) nightPaint[name] = nightCanvas(bitmap, grade, layout);
}
async function sceneImage(name, manifest) {
  const bitmap = new Image();
  await new Promise((resolve, reject) => {
    bitmap.onload = resolve;
    bitmap.onerror = reject;
    window.WillowmereSceneRaster.load(bitmap, manifest, true);
  });
  images[name] = bitmap;
  if (nightGrades[name]) nightPaint[name] = nightCanvas(bitmap, nightGrades[name], {scene:name, x:0, y:0, w:maps[name].width, h:maps[name].height});
}
let roomArt;
function loadRoom() {
  if (!roomArt) {
    const overlays = raised.inside.map((p) => image(p.asset, p.asset + '.svg', images, nightGrades.inside, {...p, scene:'inside'}));
    roomArt = Promise.all([sceneImage('inside', maps.inside.image), ...overlays]).catch((error) => {
      roomArt = null;
      throw error;
    });
  }
  return roomArt;
}
let rowanPictures;
function loadRowan() {
  return rowanPictures ??= Promise.all([
    image('rowan', rowanArt),
    image('rowanRun', 'rowan-moves-v1.svg'),
    image('rowanProps', 'rowan-timber-v1.svg'),
    import('../assets/willowmere-inventory.js').then(() => {
      const gear = window.WillowmereInventory;
      const worn = gear.itemById(gear.wornId(read(), 'shield'));
      return image('rowanShield', worn?.picture || '/assets/wooden-shield-v1.svg');
    })
  ]).catch(() => { rowanPictures = null; });
}
let kitArt, cottageArt;
function loadKit() {
  return kitArt ??= image('kit','farrier-kit-v1.svg').catch(() => {kitArt=null;});
}
async function visitFarrier() {
  if (farrierSession || scene!=='forest' || !nearby(workshop) || sheet.open || liveRoam) return;
  stop();
  cantering=false;
  try {
    const [room] = await (cottageArt ??= Promise.all([
      import('./farrier-room.mjs?v=bracken-shoe1'),loadKit(),
      image('hearth','farrier-hearth-v1.svg'),image('company','farrier-company-v1.svg')
    ]));
    if (!images.kit) throw Error('Workshop tools unavailable');
    if (farrierSession || scene!=='forest' || !nearby(workshop) || sheet.open ||
        liveRoam || profiles.saveKey()!==key) return;
    stop();
    clearTimeout(noticeTimer);
    $('notice').textContent='';
    const state=read();
    quest=progress(state);
    refreshShoe(state);
    farrierSession=room.openWorkshop({
      images,shoe,quest,lessonReady,
      save(action,width) {
        if(!farrierSession || profiles.saveKey()!==key) return false;
        const state=read();
        if(!(action==='bracken' ? fitBracken(state) : advanceShoe(state,action,width))) return false;
        try {localStorage.setItem(key,JSON.stringify(state));} catch {return false;}
        refreshShoe(state);
        return true;
      },
      exit(follow) {
        farrierSession=null;
        insideWorkshop=false;
        selected=null;
        stop();
        remember();
        sync();
        if (follow) navigate('prints');
        else go.focus({preventScroll:true});
      }
    });
    insideWorkshop=true;
    remember();
    sync();
  } catch {
    cottageArt=null;
    insideWorkshop=false;
    remember();
    notice('The cottage could not open. Tap the old door to try again.');
  }
}

function journal() {
  const lead=nextLead(quest);
  return '<section class="horse-journal" aria-label="Horse journal"><h3>Horse journal</h3><p>'+
    horseNote(quest,shoe)+'</p>'+(shoe?.fitted?'<p>'+lead.hint+'</p>'+
      (lead.id && scene==='forest'?'<button type="button" data-follow>'+lead.label+'</button>':''):'')+'</section>';
}

function followTracks() {
  const lead=nextLead(quest);
  close();
  if(!shoe?.fitted || scene!=='forest' || !lead.id) return;
  if(!lead.horse) return navigate(lead.id);
  // Stop beside the existing wild horse. Keep all of the original brush,
  // hoof and trunk checks, and leave taming to the usual Approach action.
  const h=lead.horse;
  const free=(x,y)=>ground('forest',x,y,opened);
  for (let i=0;i<12;i++) {
    const angle=i*Math.PI/6, end={x:h.x+31*Math.cos(angle),y:h.y+31*Math.sin(angle)};
    if(!clearLine(end,h,free)) continue;
    const walk=pathTo(scene,hero,end,footprints(),opened);
    if(walk?.length) {
      selected=null;
      route=walk;
      notice(lead.hint);
      sync();
      return;
    }
  }
  navigate(lead.id);
}

let baleArt;
function setBale(fight) {
  roomBale = fight?.status === 'ready' || fight?.status === 'won' ? fight : null;
  savedBaleId = roomBale?.id;
  if (roomBale?.status === 'ready') {
    places.hayBale = balePlace;
    // Older visits could save the hero on the empty patch where the bale returns.
    if (!feetFree('inside', hero.x, hero.y, [baleFoot])) {
      hero.x = balePlace.x;
      hero.y = balePlace.y;
    }
  } else {
    delete places.hayBale;
    if (selected === 'hayBale') selected = null;
  }
}
function readBale() {
  return JSON.parse(localStorage.getItem(baleKey));
}
let baleVisit = 0;
async function prepareBale(entering = false) {
  if (scene !== 'inside' || profiles.saveKey() !== key) return;
  const visit = ++baleVisit;
  try {
    const previous = readBale();
    const record = baleForVisit(previous, { entering, savedId: savedBaleId });
    if (!record) {
      setBale(null);
      return;
    }
    if (record !== previous) localStorage.setItem(baleKey, JSON.stringify(record));
    savedBaleId = record.fight.id;
    baleArt ??= Promise.all(['bound','fallen'].map(name => image('bale-' + name, 'bale-art/' + name + '.svg')))
      .catch(error => { baleArt = null; throw error; });
    await baleArt;
    if (visit !== baleVisit || scene !== 'inside' || profiles.saveKey() !== key) return;
    // Another tab may have finished or spawned a fight while this art decoded.
    setBale(baleForVisit(readBale(), { savedId: savedBaleId })?.fight);
    remember();
    sync();
  } catch { /* The stable and all horse actions remain usable if this optional art or storage fails. */ }
}
function recordWestVictory(id){
  if(roamQuiet || !window.WillowmereSixWin?.gameMode(location.search) || profiles.saveKey()!==key)return null;
  const save=read();
  if(!save || save.testKit)return null;
  const receipt=window.WillowmereSixWin.record(save,id,1);
  localStorage.setItem(key,JSON.stringify(save));

  return receipt;
}
function settleBale(id, status) {
  if (profiles.saveKey() !== key || scene !== 'inside') return false;
  const next = finishBale(readBale(), id, status);
  if (!next) return false;
  const receipt=status==='won' ? recordWestVictory('bale-'+id) : null;
  localStorage.setItem(baleKey, JSON.stringify(next));
  setBale(next.fight);
  remember();
  return receipt || true;
}
let enteringRoom = false;
async function goInside(opening) {
  if (enteringRoom || scene !== 'stable' || opening < 0) return;
  enteringRoom = true;
  stop();
  try {
    await loadRoom();
    if (scene === 'stable' && profiles.activeSlot() === slot && openingAt(hero.x) === opening && hero.y < 205) {
      entryOpening = opening;
      enterScene('inside', roomSpawn);
      void prepareBale(true);
      loadRowan();
    }
  } catch {
    notice('The stable could not open. Try the doorway again.');
  } finally {
    enteringRoom = false;
  }
}
function goOutside() {
  enterScene('stable', returnToYard(entryOpening));
}
function updateForestPaint() {
  const art = lighting === 'moonlit' ? images.moonlit : images.forest;
  if (art) panel.style.setProperty('--forest-paint', 'url("' + art.src + '")');
}
function lightNotice(message) {
  const status = sheet.open && $('light-status');
  if (status) status.textContent = message;
  else notice(message);
}
async function setForestLight(mode, persist) {
  const request = ++lightRequest;
  lightLoading = mode === 'moonlit' && !images.moonlit;
  sync();
  try {
    if (lightLoading) {
      await sceneImage('moonlit', 'moonlit-art/scene-raster.json');
    }
  } catch {
    if (request === lightRequest) {
      lightLoading = false;
      lightNotice('Moonlight could not load. Try again in Paths.');
      sync();
    }
    return;
  }
  if (request !== lightRequest || profiles.activeSlot() !== slot) return;
  lightLoading = false;
  lighting = mode;
  updateForestPaint();
  updateMusic();
  if (persist && !travel.saveLight(key, mode)) lightNotice('Forest light set for this visit.');
  sync();
}
let route = [],
  selected = null,
  walking = false,
  walkDistance = 0,
  camera = { x: 0, y: 0 },
  zoom = 1,
  lastTime = 0,
  lastSave = 0;
let trailHistory = [],
  noticeTimer;
const keys = new Set(),
  stick = window.WillowmereIndoorJoystick.attach($('stick'), (x, y) => {
    if (x || y) {
      route = [];
      selected = null;
    }
  });
function stop() {
  route = [];
  keys.clear();
  stick.reset();
  walking = false;
}
function notice(text) {
  $('notice').textContent = text;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => {
    $('notice').textContent = '';
  }, 3200);
}
function close() {
  farrierSession?.leave();
  rowanSession?.dispose();
  if (sheet.open) sheet.close();
  sync();
}
function show(html) {
  stop();
  panel.onclick = null;
  $('leave').textContent = 'Back to trail';
  panel.innerHTML = html;
  if (!sheet.open) sheet.showModal();
  panel.parentElement.scrollTop = 0;
}
$('leave').onclick = close;
sheet.addEventListener('close', () => {
  if (!sheet.open) {
    sheet.classList.remove('watch-dialog');
    panel.style.removeProperty('--watch-paint');
    westBattle();
  }
  keys.clear();
  sync();
});
function horseActors() {
  if (scene === 'stable' || scene === 'inside')
    return herd
      .filter((h) => quest.home.includes(h.id))
      .map((h) => ({
        ...h,
        x: (scene === 'inside' ? [176, 384, 583] : [292, 397, 518])[herd.indexOf(h)],
        y: scene === 'inside' ? 166 : 205
      }));
  const h = quest.started && nextHorse(quest);
  return h ? [{ ...h, cursed: h.id === 'ember' }] : [];
}
function footprints() {
  const bases = horseActors().map((h) => ({ x: h.x, y: h.y, rx: 19, ry: 6 }));
  if (roomBale?.status === 'ready') bases.push(baleFoot);
  if (scene === 'inside') {
    const base = rowanBase(rowanStatus);
    // Let an older saved position inside the new bale walk clear of it.
    if (feetFree(scene, hero.x, hero.y, [base])) bases.push(base);
  }
  return bases;
}
function fittingRequired() {
  return quest.started && quest.home.length === 3 && !quest.trained && !lessonReady;
}
function fittingHint() {
  return shoe?.fitted ? 'Ask the farrier to shoe Bracken.' : 'Help the farrier fit Ripple’s shoe.';
}
function active() {
  if (fittingRequired()) return [scene === 'inside' ? 'roomExit' : scene === 'stable' ? 'gate' : 'farrier', fittingHint()];
  if (delivery === 'ready') return scene === 'forest'
    ? ['home', 'Optional: pack feed at West Stable.']
    : [scene === 'inside' ? 'innerStalls' : 'stalls', 'Optional: pack feed at the stalls.'];
  if (delivery === 'packed') return scene === 'forest'
    ? ['hut', 'Leave the feed at the forester’s hut.']
    : [scene === 'inside' ? 'roomExit' : 'gate', 'Take the feed to the west forest.'];
  if (scene === 'inside') {
    const [target, clue] = objective(quest, 'stable', lesson);
    return target === 'stalls' ? ['innerStalls', clue] : ['roomExit', 'Step outside to the stable yard.'];
  }
  return shoeObjective(quest,shoe,rowanStatus==='trusted',scene,distance(hero,workshop)<158) ||
    objective(quest, scene, lesson);
}
function nearbyHorse() {
  if (scene !== 'forest' || !quest.started) return null;
  const h = nextHorse(quest);
  return h && distance(hero, h) <= 38 && clearLine(hero, h, (x,y) => ground(scene, x,y, opened)) ? h : null;
}
function targetId() {
  if (selected) return selected;
  const main = active()[0];
  if (nearbyHorse()) return 'horse';
  if (main && nearby(places[main])) return main;
  // At the threshold, offer the door even if the herd quest points elsewhere.
  if (scene === 'stable' && nearby(places.doorway)) return 'doorway';
  if (places.hayBale && nearby(balePlace)) return 'hayBale';
  if (scene==='inside' && nearby(rowanHay)) return 'rowanHay';
  if (scene==='forest' && nearby(workshop)) return 'farrier';
  if (scene==='forest' && shoe?.fitted && nearby(prints)) return 'prints';
  if (scene==='forest' && nearby(places.mosswood)) return 'mosswood';
  if (!main) return Object.keys(places).find(id => (id!=='prints'||shoe?.fitted) &&
    places[id].map === scene && nearby(places[id])) || null;
  return Object.keys(watchSites).find(id => places[id].map === scene && nearby(places[id])) || main;
}
function nearby(place) {
  if (place === places.doorway) return openingAt(hero.x) === 0 && hero.y <= 198;
  if (place === rowanHay && scene === 'inside' && distance(hero, rowanBase(rowanStatus)) <= 32) return true;
  return distance(hero, place) <= 26;
}
function verb(id) {
  if (id === 'mosswood') return 'Walk to Mosswood';
  if (id === 'hayBale') return 'Face the bale';
  if (id === 'rowanHay') return rowanStatus==='hidden'?'Search the hay':rowanStatus==='found'?'Face the stable boy':'Talk to Rowan';
  if (watchSites[id]) return watchSites[id].verb;
  if ((id === 'stalls' || id === 'innerStalls') && delivery === 'ready') return 'Pack feed';
  if (id === 'stalls' || id === 'innerStalls')
    return quest.trained
      ? 'Visit the stalls'
      : quest.following.length
        ? 'Return horses'
        : quest.home.length === 3
          ? lessonReady ? 'Learn to ride' : 'Ask about riding'
          : 'Check stalls';
  if (id === 'doorway') return 'Enter stable';
  if (id === 'roomExit') return 'Step outside';
  if (id === 'practice') return lesson ? 'Finish lesson' : 'Practice rail';
  if (id === 'gate') return 'Enter forest';
  if (id === 'village') return 'Return to village';
  if (id === 'home') return 'Enter stable yard';
  if (id === 'farrier') return 'Enter farrier’s cottage';
  if (id === 'prints') return 'Read hoofprints';
  if (id === 'hut') return delivery === 'packed' ? 'Leave the feed' : 'Look at the hitching peg';
  const h = nextHorse(quest);
  return id === 'horse' && h
    ? h.id === 'ember'
      ? 'Break the curse'
      : 'Approach ' + h.name
    : 'Look around';
}
function hudText(element, value) {
  if (element.textContent !== value) element.textContent = value;
}
function sync() {
  rideStats=read();
  const id = targetId(),
    p = places[id],
    at = id === 'horse' || (p && nearby(p));
  const night = scene === 'forest' && lighting === 'moonlit';
  document.body.classList.toggle('moonlit-forest', night);
  hudText($('place'), scene === 'inside' ? 'Inside West Stable' : scene === 'stable' ? 'West Stable' : night ? 'West Forest · Moonlit' : 'West Forest');
  const lightButton = $('forest-light');
  if (lightButton) {
    lightButton.setAttribute('aria-pressed', String(lighting === 'moonlit'));
    lightButton.dataset.loading = String(lightLoading);
    hudText(lightButton, lightLoading ? 'Cancel loading moonlight' : 'Moonlit forest walk');
  }
  const dayButton = $('forest-daylight');
  if (dayButton) dayButton.setAttribute('aria-pressed', String(lighting === 'daylight'));
  hudText($('clue'), id==='rowanHay' && rowanStatus==='hidden' ? 'Something rustles in the hay.' : selected && watchSites[id] ? 'Optional encounter · '+p.name : active()[1]);
  const note = $('hoof-note');
  note.hidden = !shoe?.fitted || scene!=='forest' || !!farrierSession || sheet.open ||
    !!route.length || distance(hero,prints)>140;
  if (!note.hidden) hudText(note,trackNote);
  const cue = $('rowan-cue');
  cue.hidden = scene !== 'inside' || sheet.open || rowanSearching || !images.inside ||
    !!route.length || rowanHay.x - hero.x < innerWidth / (2*zoom) - 18;
  if (!cue.hidden) hudText(cue, rowanStatus === 'hidden' ? 'Rustling hay →' : 'Rowan →');
  const tally = $('herd-progress');
  const showTally = quest.started && !quest.trained;
  if(tally.hidden===showTally)tally.hidden=!showTally;
  hudText(tally, showTally
    ? quest.home.length + ' of ' + herd.length + ' home' + (quest.following.length ? ' · ' + quest.following.length + ' following' : '')
    : '');
  refreshWestSound();
  go.hidden = !id;
  const move = mounted ? 'Ride' : 'Walk';
  hudText(stickLabel, move.toUpperCase());
  if (stickControl.getAttribute('aria-label') !== move) {
    stickControl.setAttribute('aria-label', move);
  }
  const canvasLabel = farrierSession ? 'Farrier’s cottage. Tap the floor to walk.' :
    move + ' with arrow keys, the thumbstick, or tap the painted trail';
  if (canvas.getAttribute('aria-label') !== canvasLabel) canvas.setAttribute('aria-label',canvasLabel);
  const travel = mounted ? (route.length ? 'Riding' : 'Ride') : (route.length ? 'Walking' : 'Walk');
  hudText(go, at ? verb(id) : p ? travel + ' to ' + p.name : '');
  go.disabled = !images[scene] || (!at && route.length > 0);
  hudText($('back'), scene === 'inside' ? 'To yard' : scene === 'stable' ? 'To village' : 'To stable');
  $('saddle').hidden = !quest.trained || lesson || scene === 'inside';
  hudText($('saddle'), mounted ? 'Dismount' : 'Mount');
  canvas.dataset.scene = farrierSession ? 'farrier' : scene;
  canvas.dataset.mounted = String(!farrierSession && mounted);
  const paceButton=$('ride-pace'), eligible=mounted&&quest.trained&&scene==='forest'&&!lesson;
  paceButton.hidden=!eligible;
  if(!eligible)cantering=false;
  paceButton.disabled=!cantering&&rideBreath<.32;
  paceButton.setAttribute('aria-pressed',String(cantering));
  const breath=$('ride-breath');
  if(breath.value!==Math.round(rideBreath*100))breath.value=Math.round(rideBreath*100);
  hudText($('ride-pace-name'),cantering?'Ease to trot':paceButton.disabled?'Catch breath':'Canter');
  canvas.dataset.gait=mounted?(cantering?'canter':'trot'):'foot';

}
function navigate(id) {
  if (!places[id] || places[id].map !== scene) return;
  selected = id;
  if (nearby(places[id])) {
    sync();
    return;
  }
  route = pathTo(scene, hero, places[id], footprints(), opened) || [];
  if (!route.length) notice('Step back onto the trail and try again.');
  sync();
}
function enterScene(id, entry) {
  stop();
  const wasInside = scene === 'inside';
  if (wasInside) { ++baleVisit; setBale(null); }
  scene = id;
  if (id==='forest') void loadKit();
  walkDistance = 0;
  lastBrush = null;
  squeeze = null;
  pendingCrossing = null;
  heardWhinny = false;
  hero = { ...entry };
  selected = null;
  trailHistory = [];
  if (id === 'inside') {
    parkedMount = mounted;
    mounted = false;
  } else if (wasInside) {
    mounted = parkedMount && (quest.trained || lesson);
    parkedMount = false;
  } else {
    lesson = false;
    if (!quest.trained) mounted = false;
  }
  updateMusic();
  remember();
  sync();
}
function updateMusic() {
  westScene(scene, lighting === 'moonlit');
}
const ui = {
  show,
  close,
  record,
  notice,
  panel,
  get lessonReady() {return lessonReady;},
  get farrierHint() {return fittingHint();},
  findFarrier() {
    close();
    if (scene === 'inside') goOutside();
    navigate('gate');
  },
  beginLesson: () => {
    if (profiles.activeSlot() !== slot) return;
    const save = read();
    quest = progress(save);
    refreshShoe(save);
    if (!lessonReady || scene === 'forest') {
      close();
      sync();
      return;
    }
    if (scene === 'inside') goOutside();
    lesson = true;
    mounted = true;
    selected = 'practice';
    remember();
    close();
    navigate('practice');
  }
};
function packRideFeed() {
  show('<h2>Feed for the forest hut</h2><div class="rack">' +
    herd.map(h => '<div class="stall"><img src="pony.svg" class="' + h.coat + '" alt="">' + h.name + '<strong class="artline">' + perHorse + '</strong> scoops</div>').join('') +
    '</div><p><strong>+' + spare + '</strong> spare scoops</p><h3>How many scoops go in the bag?</h3><div class="kit">' +
    choices.map(n => '<button type="button" data-feed="' + n + '">' + n + '</button>').join('') +
    '</div><p class="feedback" role="status"></p>');
  panel.onclick = e => {
    const n = e.target.closest('[data-feed]')?.dataset.feed;
    if (n === undefined) return;
    const count = Number(n);
    const base = herd.length * perHorse;
    if (count !== base + spare) {
      panel.querySelector('.feedback').textContent = count === base
        ? 'Don’t forget the spare scoops.'
        : 'Add the spare scoops only once.';
      return;
    }
    if (!record('pack-ride', count)) {
      panel.querySelector('.feedback').textContent = 'Couldn’t pack the feed. Try again.';
      return;
    }
    close();
    notice('Feed packed. Ride to the forester’s hut.');
  };
}
function changeRowan(previous,next) {
  if(profiles.saveKey()!==key || scene!=='inside')return false;
  const save=read(),current=rowanStage(save);
  if(current===next){rowanStatus=current;return 'existing';}
  const alreadyPaid = save?.story?.stableBoy === 'trusted';
  if(!advanceRowan(save,previous,next))return false;
  try { localStorage.setItem(key,JSON.stringify(save)); } catch { return false; }
  rowanStatus=next;
  return alreadyPaid ? 'existing' : 'new';
}
$('rowan-cue').onclick = () => {
  if (!rowanSearching && scene === 'inside' && !sheet.open) navigate('rowanHay');
};
async function meetRowan() {
  if(rowanSearching||sheet.open||profiles.saveKey()!==key||scene!=='inside')return;
  stop();
  remember();
  rowanStatus = rowanStage(read());
  if (rowanStatus !== 'hidden') {
    const art = await loadRowan();
    if (rowanSearching || sheet.open || profiles.saveKey() !== key || scene !== 'inside' || !nearby(rowanHay)) return;
    if (!art) { notice('The loft is still dark. Try Rowan again.'); return; }
    const talk = window.WillowmereSisterTalk;
    stop();
    rowanSearching = true;
    rowanSession = rowanDuel({
      stage:rowanStatus, origin:{...hero},
      lead:fittingRequired() ? {target:'roomExit', action:'Walk to the yard', news:'All three horses are home!', clue:fittingHint()} : farrierLead(horseLead(quest,lesson,delivery),quest,shoe,lesson,delivery),
      saveTrust:() => changeRowan('found','trusted'),
      askSister:talk?.optionalEligible(read()) ?
        {label:talk.label, act:() => talk.ask({id:'rowan',read,close,back:meetRowan})} : null,
      leave(target) {
        rowanSession = null;
        rowanSearching = false;
        selected = null;
        stop();
        sync();
        if (target) navigate(target);
        else go.focus({preventScroll:true});
      }
    });
    return;
  }
  rowanSearching=true;
  const state=read(), wis=Number(state.stats?.WIS??10),rank=Number(state.skills?.Search??0);
  const end=()=>{rowanSearching=false;stop();sync();go.focus({preventScroll:true});};
  window.WillowmereSkillChallenge.open({
    title:'Search the hay',description:'Something moved under the straw.',
    skillName:'Search',skillBonus:(Number.isFinite(wis)?Math.floor((wis-10)/2):0)+(Number.isFinite(rank)?rank:0),dc:11,
    labels:['You found someone in the hay.','The straw goes still.'],
    onCancel:end,onComplete(result){
      end();
      if(!result.success || scene!=='inside' || !nearby(rowanHay))return;
      if(changeRowan('hidden','found'))meetRowan();
      else notice('Could not save your discovery. Search again.');
    }
  });
}
function act(id, crossedRoad = false) {
  if (!id || rowanSearching || farrierSession) return;
  if (id === 'rowanHay'){if(scene==='inside'&&nearby(rowanHay))meetRowan();return;}
  if (id === 'horse') {
    const horse = nearbyHorse();
    if (horse) { selected = null; meetHorse(horse, ui); }
    return;
  }
  if (!crossedRoad && !nearby(places[id])) {
    navigate(id);
    return;
  }
  if (id === 'mosswood') {location.assign('/country/?gate=west&from=forest');return;}
  if (id === 'hayBale') {
    const fight = roomBale;
    import('./bale-fight.mjs?v=daily-hunt1').then(({ faceBale }) => {
      if (scene !== 'inside' || sheet.open || roomBale !== fight || !nearby(balePlace) || profiles.activeSlot() !== slot) return;
      selected = null;
      faceBale({ fight, sheet, panel, show, close, settle: settleBale, paint: images.inside.src });
    }).catch(() => notice('The bale could not stir. Try again.'));
    return;
  }
  if (watchSites[id]) {
    const room = scene;
    import('./west-watch.mjs?v=resume-round1').then(({ inspectWatch }) => {
      if (scene !== room || sheet.open || !nearby(places[id]) || profiles.activeSlot() !== slot) return;
      selected = null;
      sheet.classList.add('watch-dialog');
      inspectWatch(watchSites[id], { show, close, panel, slotKey:key, sameSlot:()=>profiles.saveKey()===key, onFirstWin:recordWestVictory,
        paint:(scene==='forest'&&lighting==='moonlit'?images.moonlit:images[scene]).src });
    }).catch(() => notice('The encounter could not open. Try again.'));
    return;
  }
  if (id === 'village') {
    stop();
    remember();
    const state = read();
    if (state?.villagePosition && quest.trained) {
      if (mounted) state.villagePosition.mounted = true;
      else delete state.villagePosition.mounted;
      try { localStorage.setItem(key, JSON.stringify(state)); } catch {}
    }
    location.assign('/village-2d/');
    return;
  }
  if (id === 'doorway') {
    void goInside(0);
    return;
  }
  if (id === 'roomExit') {
    goOutside();
    return;
  }
  if (id === 'gate') {
    enterScene('forest', { x: 1492, y: 482, face: 'left' });
    return;
  }
  if (id === 'home') {
    enterScene('stable', { x: 41, y: 354, face: 'right' });
    return;
  }
  if (id === 'stalls' || id === 'innerStalls') {
    selected = null;
    if (delivery === 'ready') packRideFeed();
    else if(!quest.started && rowanStatus==='trusted' && !shoe?.fitted) {
      showStalls(quest,{...ui,notice:()=>notice('Pass the split oak on the way to the farrier’s cottage.')});
    } else showStalls(quest, ui);
    return;
  }
  if (id === 'practice' && lesson) {
    if (record('learn')) {
      lesson = false;
      selected = null;
      remember();
      notice(read()?.testKit ? 'Ride learned. Mount or dismount on either trail.' : 'Ride learned! West Trail Rider badge in Pack.');
    }
    sync();
    return;
  }
  if (id === 'farrier') {void visitFarrier();return;}
  if (id === 'prints' && shoe?.fitted) {
    stop();
    remember();
    show(journal());
    const follow=panel.querySelector('[data-follow]');
    if(follow)follow.onclick=followTracks;
    return;
  }
  if (id === 'hut' && delivery === 'packed') {
    selected = null;
    if (record('deliver-ride')) {
      show('<h2>First ride complete</h2><p>You hang the feed by the door. The horses won’t go hungry.</p>' +
        '<p class="feedback">+' + reward.xp + ' XP · +' + reward.gold + ' coins</p>');
      panel.onclick = null;
    }
    return;
  }
  if (id === 'hut') notice('A horsehair catches on the empty hitching peg.');
  else if (id === 'oak' && nextHorse(quest)?.id === 'bracken' && quest.started) notice('Hoofprints turn behind the oak.');
  else if (id === 'pool' && nextHorse(quest)?.id === 'ripple' && quest.started) notice('Hoofprints lead around the edge of the pool.');
  else notice('The trail is quiet here.');
  selected = null;
  sync();
}
go.onclick = () => act(targetId());
$('back').onclick = () => {
  const id = scene === 'inside' ? 'roomExit' : scene === 'stable' ? 'village' : 'home';
  selected = id;
  act(id);
};
$('saddle').onclick = () => {
  if (!quest.trained) return;
  mounted = !mounted;
  remember();
  sync();
};
$('ride-pace').onclick = () => {
  if(!mounted||!quest.trained||scene!=='forest'||lesson||!cantering&&rideBreath<.32)return;
  cantering=!cantering;
  sync();
};
$('routes').onclick = () => {
  const here = Object.entries(places).filter(([id, p]) => p.map === scene &&
    id!=='rowanHay' && (id!=='prints' || shoe?.fitted));
  show(
    '<h2>Paths</h2><p>Choose where to ' + (mounted ? 'ride' : 'walk') + '.</p>' +
      (shoe || rowanStatus==='trusted' ? journal() : '') + '<div class="list">' +
      here
        .map(
          ([id, p]) =>
            '<button data-path="' +
            id +
            '">' +
            p.name +
            (watchSites[id] || id === 'hayBale' ? ' · optional' : id === 'home' || id === 'roomExit' ? ' · way back' : id === 'village' ? ' · way home' : '') +
            '</button>'
        )
        .join('') +
      '</div>' +
      (scene !== 'inside'
        ? '<button id="forest-light" aria-pressed="' + (lighting === 'moonlit') + '">Moonlit forest walk</button>' +
          '<button id="forest-daylight" aria-pressed="' + (lighting === 'daylight') + '">Daylight forest walk</button><span id="light-status" role="status"></span>'
        : '') + '<details class="watch-sound"><summary>Music</summary>'+westSoundSettings()+'</details>'
  );
  refreshWestSound();
  const lightButton = $('forest-light');
  if (lightButton) lightButton.onclick = async () => {
    $('light-status').textContent = '';
    await setForestLight(lighting === 'moonlit' || lightLoading ? 'torchlit' : 'moonlit', true);
  };
  const dayButton = $('forest-daylight');
  if (dayButton) dayButton.onclick = () => setForestLight(lighting === 'daylight' ? 'torchlit' : 'daylight', true);
  panel.onclick = (e) => {
    if (e.target.closest('[data-follow]')) return followTracks();
    const id = e.target.closest('[data-path]')?.dataset.path;
    if (id) {
      close();
      navigate(id);
    }
  };
};
const directions = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  a: [-1, 0],
  d: [1, 0],
  w: [0, -1],
  s: [0, 1]
};
addEventListener('keydown', (e) => {
  if (!liveRoam && !sheet.open && !rowanSearching && !farrierSession && directions[e.key]) {
    e.preventDefault();
    keys.add(e.key);
    route = [];
    selected = null;
  }
});
addEventListener('keyup', (e) => keys.delete(e.key));
addEventListener('blur', () => {
  stop();
  remember();
});
addEventListener('pagehide', () => {liveRoam?.abort();rowanSession?.dispose();remember();});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    stop();
    remember();
  }
});
addEventListener('storage', (e) => {
  if (profiles.activeSlot() !== slot) {liveRoam?.abort();location.replace('/village-2d/');}
  else if (e.key === baleKey && scene === 'inside') {
    if (sheet.classList.contains('bale-dialog')) close();
    void prepareBale();
  }
  else if (e.key === lightKey) void setForestLight(travel.lightMode(key), false);
  else if (e.key === key) {
    const saved = read();
    rowanStatus = rowanStage(saved);
    opened = openedPassages(saved);
    pendingCrossing = null;
    squeeze = null;
    quest = progress(saved);
    refreshShoe(saved);
    if (scene === 'forest') {
      const {x, y} = resumeFeet(scene, hero.x, hero.y, opened, footprints()) ?? places.home;
      Object.assign(hero, {x, y});
    }
    delivery = firstRide(saved);
    close();
  }
});
canvas.addEventListener('pointerup', (e) => {
  if (farrierSession) return farrierSession.tap(e.clientX,e.clientY);
  if (sheet.open||liveRoam||rowanSearching) return;
  const pt = {
    x: (e.clientX - innerWidth / 2) / zoom + camera.x,
    y: (e.clientY - innerHeight / 2) / zoom + camera.y
  };
  if (scene === 'inside' && hitsRowan(pt, rowanStatus)) {
    if (nearby(rowanHay)) act('rowanHay');
    else navigate('rowanHay');
    return;
  }
  if (places.hayBale && Math.abs(pt.x - baleFoot.x) < 40 && pt.y >= baleFoot.y - 52 && pt.y <= baleFoot.y + 5) {
    act('hayBale');
    return;
  }
  if (scene === 'forest') {
    if (Math.abs(pt.x-shedDoor.x)<22 && pt.y>shedDoor.y-51 && pt.y<shedDoor.y+10) {
      if(nearby(workshop)) act('farrier');
      else navigate('farrier');
      return;
    }
    const wild = horseActors()[0];
    if (wild && nearbyHorse() && Math.abs(wild.x-pt.x) < 26 && pt.y <= wild.y+4 && pt.y >= wild.y-48) {
      act('horse');
      return;
    }
  }
  // Forest landmarks also have a Paths entry. A tap on the turf beside one
  // should reach that patch of turf.
  const landmarkRadius = scene === 'forest' ? 9 : 27;
  const landmark = Object.entries(places).find(([id, p]) => id !== 'rowanHay' &&
    (id!=='prints'||shoe?.fitted) && p.map === scene && distance(pt, p) < landmarkRadius);
  if (landmark) {
    const [id, p] = landmark;
    selected = id;
    if (nearby(p)) act(id);
    else navigate(id);
    return;
  }
  const h = horseActors().find((h) => Math.abs(h.x - pt.x) < 30 && pt.y < h.y + 5 && pt.y > h.y - 58);
  if (h && scene !== 'forest') {
    const id = scene === 'inside' ? 'innerStalls' : 'stalls';
    selected = id;
    if (nearby(places[id])) act(id);
    else navigate(id);
    return;
  }
  // A tap on the actual foot of the brush is a deliberate approach. Tapping
  // elsewhere or asking for a landmark route goes around closed passages.
  const brush = scene === 'forest' && brushAt(pt.x, pt.y, opened);
  const walk = pathTo(scene, hero, pt, footprints(), brush ? new Set([...opened, brush.id]) : opened);
  if (walk) {
    route = walk;
    selected = null;
    sync();
  }
});
let lastBrush = null, pendingCrossing = null, squeeze = null, heardWhinny = false;

function meetBrush(passage, dx, dy) {
  route = [];
  if (lastBrush === passage || sheet.open) return;
  lastBrush = passage;
  selected = null;
  const approach = {x:dx, y:dy};
  const origin = {...hero};
  showSurvival(passage, read(), {
    show, panel, close,
    illustrate(canvas) {
      const g = canvas.getContext('2d');
      const [x, y, w, h] = passage.view;
      canvas.height = Math.round(canvas.width * h / w);
      g.scale(canvas.width / w, canvas.width / w);
      g.translate(-x, -y);
      const paint = lighting === 'daylight' ? images : nightPaint;
      g.drawImage(lighting === 'moonlit' ? images.moonlit : paint.forest, 0, 0);
      if (passage === hawthorn) drawHawthorn(g, paint.hawthorn, 0);
    },
    resolve(success) {
      if (!success || profiles.activeSlot() !== slot) return false;
      const save = read();
      if (!save) return false;
      const previous = save.story?.westForestPassages;
      const ids = new Set(Array.isArray(previous) ? previous : []);
      ids.add(passage.id);
      save.story = {...save.story, westForestPassages: [...ids]};
      try { localStorage.setItem(key, JSON.stringify(save)); } catch { return false; }
      opened = openedPassages(save);
      const props = footprints();
      const end = crossingEnd(origin, approach, passage, (x,y) => feetFree('forest',x,y,props,opened));
      if (end) pendingCrossing = {passage, origin, end, progress:0, lean:dx < 0 ? -1 : 1};
      return true;
    }
  });
}
function move(dt, now) {
  if (pendingCrossing) { squeeze = pendingCrossing; pendingCrossing = null; }
  if (squeeze) {
    squeeze.progress = Math.min(1, squeeze.progress + dt/.58);
    const {origin, end, progress} = squeeze;
    hero.x = origin.x + (end.x-origin.x)*progress;
    hero.y = origin.y + (end.y-origin.y)*progress;
    if (progress === 1) { squeeze = null; remember(); }
    return true;
  }
  if (lastBrush && brushAt(hero.x, hero.y, undefined, 6) !== lastBrush) lastBrush = null;
  if (scene === 'forest' && quest.started && nextHorse(quest)?.id === 'bracken') {
    const near = distance(hero, {x:970,y:386});
    if (!heardWhinny && near < 86) { heardWhinny = true; notice('A soft whinny comes from behind the oak.'); }
    if (near > 160) heardWhinny = false;
  }
  let dx = stick.x,
    dy = stick.y;
  for (const k of keys) {
    dx += directions[k][0];
    dy += directions[k][1];
  }
  let dest = null;
  if (!dx && !dy && route.length) {
    dest = route[0];
    dx = dest.x - hero.x;
    dy = dest.y - hero.y;
  }
  const len = Math.hypot(dx, dy);
  if (len < 0.04) {
    if (dest) route.shift();
    rideContact(dt,0,0,now);
    return false;
  }
  const travel=window.WillowmereWoodlandTravel;
  const stride = Math.min(dest ? len : Infinity, (scene==='inside'?150:travel.pace(rideStats,mounted))*(cantering?1.34:1)*dt),
    steps = Math.ceil(stride / (scene === 'forest' ? .85 : 3));
  const mx = ((dx / len) * stride) / steps,
    my = ((dy / len) * stride) / steps,
    props = footprints(),
    old = { ...hero };
  for (let i = 0; i < steps; i++) {
    const x = hero.x + mx, y = hero.y + my;
    const obstacle = scene === 'forest' && brushAt(x, y, opened);
    if (obstacle && ground(scene, x, y, allPassages)) {
      hero.face = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down';
      meetBrush(obstacle, dx, dy);
      return false;
    }
    if (feetFree(scene, x, y, props, opened)) {
      hero.x += mx;
      hero.y += my;
    } else if (!dest) {
      if (feetFree(scene, hero.x + mx, hero.y, props, opened)) hero.x += mx;
      if (feetFree(scene, hero.x, hero.y + my, props, opened)) hero.y += my;
    } else {
      route = [];
      break;
    }
  }
  if (dest && distance(hero, dest) < 0.5) route.shift();
  hero.face = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down';
  const moved=distance(hero,old);
  if(rideContact(dt,moved,mounted&&!lesson&&!dest?stride:0,now)){
    const check=travel.impact(travel.rideRank(rideStats),cantering);
    cantering=false;
    if(!check.stayed){mounted=false;keys.clear();stick.reset();route=[];remember();}
    notice(travel.impactText(check));
  }
  if(moved<.01)return false;
  if (scene === 'stable' && hero.y <= 179 && hero.y < old.y && openingAt(hero.x) >= 0) {
    void goInside(openingAt(hero.x));
    return false;
  }
  if (scene === 'inside' && hero.y > old.y && atRoomExit(hero.x, hero.y)) {
    goOutside();
    return false;
  }
  const crossing = roadCrossing(scene, hero.x, hero.y, hero.x - old.x);
  if (crossing) {
    // Walking through a valid road opening also works off its centre marker.
    act(crossing, true);
    return false;
  }
  if (!trailHistory.length || distance(hero, trailHistory[0]) > 4) {
    trailHistory.unshift({ ...hero });
    trailHistory.length = Math.min(trailHistory.length, 76);
  }
  return true;
}
const moonShade = 'saturate(.76) brightness(.85)';
function horse(h, x, y, face = 'left', height = 54, brush = ctx) {
  brush.save();
  brush.translate(x, y);
  if(scene==='inside')window.WillowmereAppearance.floorContact(brush,0,-.7,height*.38,.28,.53);
  if (face === 'right') brush.scale(-1, 1);
  const coat = h.cursed
    ? 'grayscale(1) brightness(.48) sepia(.8) hue-rotate(220deg) saturate(3) drop-shadow(0 0 2px #b197ef)'
    : h.coat === 'silver'
      ? 'grayscale(.9) brightness(1.22)'
      : h.coat === 'dark'
        ? 'grayscale(.65) brightness(.7)'
        : '';
  const ambient = scene === 'forest' ? (lighting === 'moonlit' ? moonShade : lighting === 'daylight' ? '' : 'brightness(.82)') :
    'brightness(' + (.62 + .22 * stableLight(scene, x, y)).toFixed(2) + ')';
  brush.filter = [coat, ambient].filter(Boolean).join(' ') || 'none';
  brush.drawImage(images.pony, -height * 0.54, -height, height * 1.08, height);
  brush.restore();
}
function drawTracks() {
  if (scene === 'inside' || !quest.started || quest.trained || quest.home.length === 3) return;
  const next = nextHorse(quest);
  const printSites =
    scene === 'stable'
      ? [
          [342, 249, 1.9],
          [330, 263, 1.9],
          [285, 310, 2.2],
          [270, 324, 2.2],
          [192, 353, 2.9],
          [173, 352, 2.9],
          [104, 355, 3.1],
          [90, 351, 3.1]
        ]
      : next?.place === 'pool'
        ? [
            [866, 578, 1.1],
            [877, 592, 1.1],
            [924, 688, 1.5],
            [924, 703, 1.5],
            [944, 748, 0.7]
          ]
        : next?.place === 'glade'
          ? [
              [533, 451, 2.8],
              [517, 455, 2.8],
              [457, 462, 2.7],
              [441, 469, 2.7],
              [406, 530, 1.6]
            ]
          : next?.id === 'bracken' ? [
              [1014,473,-.9],[1025,452,-1.2],[1028,433,-1.6],
              [1008,385,-2.4],[978,365,-2.5],[943,349,-2.8],[911,341,-2.9]
            ] : [];
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineWidth = 1.6;
  for (const [x, y, a] of printSites) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a);
    for (const [dx, dy] of [
      [0, 0],
      [5, 4]
    ]) {
      ctx.strokeStyle = 'rgba(57,37,27,.69)';
      ctx.beginPath();
      ctx.ellipse(dx, dy, 2.4, 3.1, 1.2, 0.35, 5.65);
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();
}
function safeForRoam(){
  if(scene!=='forest'||lesson||lightLoading||!images.forest||sheet.open||liveRoam||
    document.hidden||pendingCrossing||squeeze||brushAt(hero.x,hero.y,undefined,18)||profiles.activeSlot()!==slot||document.querySelector('.wm-check-overlay'))return false;
  if(roamQuiet||startingSave?.testKit)return false;
  // No surprise on a doorway, authored watch spot, horse, or forest junction.
  if(forestAnchors.some(p=>distance(hero,p)<74))return false;
  const horse=quest.started&&nextHorse(quest);
  return !horse||distance(hero,horse)>=95;
}
function beginRoam(ticket){
  const controller=new AbortController(), planned=route.slice(), destination=selected;
  const mode=scene;
  // Start only this fight's painting while its code loads. Do not add art to trail entry.
  const paint = new Image();
  paint.fetchPriority = 'high';
  paint.src = new URL('./skirmishes/'+ticket.kind+'.svg', import.meta.url).href;
  liveRoam={controller,ticket,paint};stop();
  try{localStorage.setItem(roamKey,JSON.stringify(roam.snapshot()));}catch{}
  notice('Something moves between the trees.');
  const streakTicket=crypto.randomUUID();
  function win(){
    if(liveRoam?.ticket!==ticket||profiles.activeSlot()!==slot||scene!==mode)return null;
    const latest=read();
    if(!latest||latest.testKit||profiles.saveKey()!==key)return null;
    const before=WillowmereVictoryRewards.snapshot(latest);
    latest.xp=before.xp+3;
    const streak=window.WillowmereSixWin?.gameMode(location.search) ? window.WillowmereSixWin.record(latest,streakTicket,1) : null;
    try{
      localStorage.setItem(key,JSON.stringify(latest));
      return {before,after:WillowmereVictoryRewards.snapshot(latest),streak};
    }catch{return null;}
  }
  function complete(resume=true){
    if(liveRoam?.ticket!==ticket)return;
    if(!roam.settle(ticket,Date.now()))return;
    liveRoam=null;westBattle();
    const stillHere=profiles.activeSlot()===slot&&scene===mode;
    if(stillHere){
      if(resume){route=planned;selected=destination;}
      try { localStorage.setItem(roamKey,JSON.stringify(roam.snapshot())); } catch {}
      sync();
    }
  }
  liveRoam.abort=()=>{complete(false);controller.abort();};
  import('./skirmishes/encounter.mjs?v=xp-retry1').then(({openForestSkirmish})=>{
    if(liveRoam?.ticket!==ticket)return;
    if(profiles.activeSlot()!==slot||scene!==mode||document.hidden){complete(false);return;}
    const active=openForestSkirmish({
      kind:ticket.kind,signal:controller.signal,onWin:win,onFinish:()=>complete()
    });
    if(!active){complete();return;}
    westBattle(ticket.kind==='rootlurker'?'west-roam-root':'west-roam-light');
  }).catch(()=>{complete();notice('The forest falls quiet.');});
}
function drawPlayer(now, brush, stance) {
  const facing = (stance || hero).face, height = scene === 'inside' ? 64 : 49.6,
    frame = stance?.frame ?? window.WillowmereAppearance.stride(walkDistance,height,walking);
  brush.save();
  if (squeeze) {
    const lift = Math.sin(squeeze.progress * Math.PI);
    brush.translate(hero.x, hero.y - 5*lift);
    brush.rotate(squeeze.lean * .10 * lift);
    brush.translate(-hero.x, -hero.y);
  }
  if (mounted) horse(herd[0], hero.x, hero.y, facing, 62, brush);
  if (scene === 'forest' && lighting === 'moonlit') brush.filter = moonShade;
  window.WillowmereAppearance.draw(brush, {
    ...(mounted ? travel.riderPose({...hero,y:hero.y-(walking&&!rideReduced.matches?(cantering?2.7:1.35)*Math.abs(Math.sin(hoofDistance/(cantering?9:13))):0)}) : {...(stance || hero), row:facing === 'up' ? 2 : facing === 'down' ? 0 : 1, frame}),
    height, grounded: !mounted,
    fallback: images.hero
  });
  brush.restore();
}
function render(now, dt) {
  const m = maps[scene],
    w = innerWidth,
    h = innerHeight,
    dpr = Math.min(1.6, devicePixelRatio || 1);
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  if (farrierSession) {
    ctx.setTransform(dpr,0,0,dpr,0,0);
    farrierSession.draw(ctx,dt,w,h,now,rideReduced.matches);
    return;
  }
  zoom = Math.max(1.05, Math.min(1.65, h / m.height));
  const clamp = (v, world, half) =>
    world < 2 * half ? world / 2 : Math.max(half, Math.min(world - half, v));
  camera = { x: clamp(hero.x, m.width, w / (2 * zoom)), y: clamp(hero.y, m.height, h / (2 * zoom)) };
  const action = rowanSession?.step(dt, rideReduced.matches);
  if (action) {
    // Keep both hands, the upper beam, the floor and the touch strip in frame.
    const wide = w > h && h <= 540;
    zoom = wide ? (h - 12) / 326 : Math.min(w / 201, (h - Math.min(185,h*.28)) / 315);
    camera = {x: wide ? 600 + .2*w/zoom : 603, y:h/(2*zoom)};
    rowanSession.anchor(w/2 + (action.boy.x - camera.x)*zoom, (action.boy.y - 48)*zoom);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#102020';
  ctx.fillRect(0, 0, w, h);
  ctx.translate(w / 2 - camera.x * zoom, h / 2 - camera.y * zoom);
  ctx.scale(zoom, zoom);
  const night = scene === 'forest' && lighting === 'moonlit';
  const forestDay = scene === 'forest' && lighting === 'daylight';
  ctx.drawImage(night ? images.moonlit : forestDay ? images.forest : nightPaint[scene], 0, 0, m.width, m.height);
  if (scene === 'stable' || scene === 'inside') paintStableTorch(ctx, action?.hero || hero, mounted, scene === 'inside' ? 64 / 49.6 : 1);
  if (scene === 'forest' && !forestDay) {
    const at = travel.flame(hero, mounted);
    const glow = ctx.createRadialGradient(at.x, at.y, 2, at.x, at.y, 85);
    glow.addColorStop(0, 'rgba(255,173,83,.30)');
    glow.addColorStop(.48, 'rgba(230,143,60,.12)');
    glow.addColorStop(1, 'rgba(216,107,36,0)');
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.fillStyle = glow;
    ctx.fillRect(at.x - 85, at.y - 85, 170, 170);
    ctx.restore();
  }
  drawTracks();
  if(scene==='forest' && camera.x - w/(2*zoom)<555)
    paintEave(ctx,images.kit,lighting,shoe?.fitted);
  const actors = horseActors().map((h) => ({ x: h.x, y: h.y, draw: (brush) => horse(h, h.x, h.y, undefined, 54, brush) }));
  if (scene === 'inside') {
    const boy = action?.boy || rowanBase(rowanStatus);
    // Stall fronts cover the horses. Their ladder and climber belong on
    // the aisle side of those fronts, still behind feet on the floor.
    actors.push({x:581, y:205, onStalls:true,
      draw:brush => drawLoft(brush, images.rowanProps, now, rideReduced.matches)});
    actors.push({x:boy.x, y:Math.max(205, boy.y), onStalls:true,
      draw:brush => drawRowan(brush, images, rowanStatus, boy, now, rideReduced.matches)});
  }
  if (roomBale) {
    const fallen = roomBale.status === 'won';
    actors.push({ ...baleFoot, draw: brush => drawRoomBale(brush, images[fallen ? 'bale-fallen' : 'bale-bound'], now, fallen) });
  }
  if (scene === 'forest') {
    const opening = opened.has(hawthorn.id) ? 1 : 0;
    const bend = pendingCrossing?.passage === hawthorn ? 0 : squeeze?.passage === hawthorn ? squeeze.progress : opening;
    actors.push({x: 1037, y: hawthorn.depth, bounds: hawthorn.art,
      draw: brush => drawHawthorn(brush, forestDay ? images.hawthorn : nightPaint.hawthorn, bend)});
  }
  quest.following.forEach((id, i) => {
    const pos = trailHistory[(i + 1) * 11];
    if (pos)
      actors.push({
        x: pos.x,
        y: pos.y,
        draw: (brush) =>
          horse(
            herd.find((h) => h.id === id),
            pos.x,
            pos.y,
            pos.face,
            49, brush
          )
      });
  });
  if(scene==='forest'&&!rideReduced.matches&&hoofTrail.length){
    ctx.save();
    for(const mark of hoofTrail){
      ctx.globalAlpha=Math.max(0,1-(now-mark.t)/540)*.52;
      ctx.fillStyle='#b29777';
      ctx.beginPath();ctx.ellipse(mark.x-3,mark.y,2.2,1.2,-.25,0,Math.PI*2);ctx.ellipse(mark.x+3,mark.y-2,2,1,-.25,0,Math.PI*2);ctx.fill();
    }
    ctx.restore();
  }
  const player = action?.hero || hero;
  actors.push({ x: player.x, y: player.y, draw: (brush) => drawPlayer(now, brush, action?.hero) });
  actors
    .sort((a, b) => a.y - b.y)
    .forEach((a) => {
      if (scene === 'forest') {
        drawWoodlandActor(ctx, actorCanvas, a, foliage);
        return;
      }
      a.draw(ctx);
      if (a.onStalls) return;
      for (const prop of raised[scene]) {
        if (a.x + 36 < prop.x || a.x - 36 > prop.x + prop.w || a.y < prop.y || a.y >= baseAt(prop, a.x))
          continue;
        ctx.drawImage(nightPaint[prop.asset] ?? images[prop.asset], prop.x, prop.y, prop.w, prop.h);
      }
    });
  if (scene === 'forest' && !forestDay) travel.shade(ctx, travel.flame(hero, mounted),
    camera.x - w / (2 * zoom), camera.y - h / (2 * zoom), w / zoom, h / zoom);
  if (action) drawThrow(ctx, images, action);
  canvas.dataset.feet = Math.round(hero.x) + ',' + Math.round(hero.y);
}
let lastUi = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000 || 0);
  lastTime = now;
  const prior={x:hero.x,y:hero.y};
  walking = !liveRoam && !sheet.open && !rowanSearching && !farrierSession && !document.hidden && move(dt,now);
  if(!walking&&(!mounted||sheet.open||document.hidden))rideContact(dt,0,0,now);
  const stride=walking?distance(hero,prior):0;
  if(mounted&&stride>0){
    const before=hoofDistance;hoofDistance+=stride;
    if(cantering&&!rideReduced.matches&&Math.floor(before/21)!==Math.floor(hoofDistance/21))hoofTrail.push({x:prior.x,y:prior.y,t:now});
  }
  while(hoofTrail.length&&now-hoofTrail[0].t>540)hoofTrail.shift();
  if(cantering&&mounted&&stride>0){rideBreath=Math.max(0,rideBreath-dt/3.2);if(!rideBreath)cantering=false;}
  else rideBreath=Math.min(1,rideBreath+dt/4.4);
  if(walking&&safeForRoam()){
    const ticket=roam.step({zone:scene,distance:distance(hero,prior),now:Date.now(),eligible:true,mounted});
    if(ticket)beginRoam(ticket);
  }
  if(walking&&!mounted)walkDistance+=distance(hero,prior);
  if (walking && now - lastSave > 1200) {
    remember();
    lastSave = now;
  }
  if (!document.hidden) {
    render(now, dt);
    if (now - lastUi > 160) {
      sync();
      lastUi = now;
    }
  }
  requestAnimationFrame(frame);
}
async function start() {
  try {
    const cutouts = ['stable', 'forest'].flatMap(name =>
      raised[name].map(p => image(p.asset, p.asset + '.svg', images, nightGrades[name], {...p, scene:name})));
    await Promise.all([
      ...cutouts,
      ...woodlandLayers.map(p => image(p.asset, 'woodland/' + p.asset + '.svg', woodlandMasks)),
      sceneImage('stable', maps.stable.image),
      sceneImage('forest', maps.forest.image),
      image('hawthorn', 'woodland/hawthorn.svg', images, nightGrades.forest),
      image('pony', 'pony.svg'),
      image('hero', '/assets/hero-walk-painterly-v1.webp')
    ]);
    const fork = raised.forest.find(p => p.asset === 'fork-pines');
    foliage = [...woodlandLayers.map(p => ({...p, image:woodlandMasks[p.asset]})),
      {...fork, image:images[fork.asset], depthAt:x => baseAt(fork, x)}];
    if (scene === 'inside') {
      try {
        await loadRoom();
        loadRowan();
        await prepareBale();
      } catch {
        goOutside();
        notice('The stable could not open. Try the doorway again.');
      }
    }
    updateForestPaint();
    updateMusic();
    sync();
    await setForestLight(travel.lightMode(key), false);
    if (scene==='forest') {
      void loadKit();
      if(insideWorkshop)void visitFarrier();
    }
    requestAnimationFrame(frame);
  } catch {
    show(
      '<h2>The trail could not load</h2><p>Your progress is saved.</p><button id="retry">Retry</button> <a href="/village-2d/">Village lane</a>'
    );
    $('retry').onclick = () => location.reload();
  }
}
start();
