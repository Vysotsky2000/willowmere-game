// The bend has its own disposable profile. A rescue receipt is the permanent
// light flag as well as the reward, so neither can survive without the other.
const rescueKey = 'willowmere-qa-blackwater-row-v1';
const lampKey = rescueKey + ':culvert-lamp';
const reward = Object.freeze({silver: 5, rootwood: 1});

function readRescue() {
  const raw = localStorage.getItem(rescueKey);
  if (raw === null) return false;
  const receipt = JSON.parse(raw);
  if (receipt?.house !== 'waterside-cottage') throw new Error('Unrecognized cottage receipt');
  return true;
}

export function readLights() {
  let rescued = false, lamp = null;
  try {
    rescued = readRescue();
    lamp = localStorage.getItem(lampKey);
  } catch {
    // If storage is unavailable, the room still opens and the encounter offers
    // its normal save retry. Reading never creates or repairs a profile.
  }
  return {rescued, lampOut: lamp === 'out', shadeSeen: lamp === 'out' || lamp === 'relit'};
}

function setLamp(state) {
  try {
    localStorage.setItem(lampKey, state);
    return true;
  } catch {
    return false;
  }
}

export const douseLamp = () => setLamp('out');
export const relightLamp = () => setLamp('relit');

let resources, room;
function loadStyle(path) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, import.meta.url).href;
    const existing = document.querySelector(`link[rel="stylesheet"][href="${url}"]`);
    if (existing?.sheet) { resolve(); return; }
    const link = existing || document.createElement('link');
    link.addEventListener('load', resolve, {once: true});
    link.addEventListener('error', () => { link.remove(); reject(new Error('Stylesheet unavailable')); }, {once: true});
    if (!existing) {
      link.rel = 'stylesheet';
      link.href = url;
      document.head.append(link);
    }
  });
}

function prepareFight() {
  if (!resources) {
    resources = Promise.all([
      loadStyle('/east-village/combat.css'),
      loadStyle('/east-village/oven-trap.css'),
      import('/assets/willowmere-inventory.js'),
      import('/east-village/oven-trap.js')
    ]).then(() => import('/east-village/combat.js')).catch(error => {
      resources = null;
      throw error;
    });
  }
  return resources;
}

export function enterCottage(onExit) {
  if (room) return;
  const door = document.createElement('dialog');
  room = door;
  door.id = 'bend-house';
  door.setAttribute('aria-labelledby', 'bend-house-title');
  door.innerHTML = `<header><h2 id="bend-house-title">Waterside cottage</h2></header>
    <footer><p id="bend-house-line" role="status"></p>
    <button id="bend-fight" type="button">Face the Oven Briar</button>
    <button id="bend-exit" type="button">Step outside</button></footer>`;
  const line = door.querySelector('#bend-house-line');
  const fight = door.querySelector('#bend-fight');
  const exit = door.querySelector('#bend-exit');
  let newRescue = false;
  function refresh() {
    const {rescued} = readLights();
    fight.hidden = rescued;
    fight.disabled = false;
    line.textContent = rescued ? 'The hearth is warm again.' : 'Roots are drinking the heat from the hearth.';
  }
  function synchronize(event) {
    if (event.key === rescueKey || event.key === null) refresh();
  }
  fight.onclick = async () => {
    fight.disabled = true;
    line.textContent = 'Opening the hearth…';
    try {
      await prepareFight();
      if (!door.open) return;
      if (readRescue()) { refresh(); return; }
      const opened = window.WillowmereEastCombat.open({
        kind: 'oven',
        save: {},
        onWin() {
          try {
            if (readRescue()) return newRescue ? reward : {silver: 0, rootwood: 0};
            // Write a single deterministic receipt. Even two open previews of
            // this room can earn just one reward for this house.
            localStorage.setItem(rescueKey, JSON.stringify({house: 'waterside-cottage', ...reward}));
            newRescue = true;
            return reward;
          } catch {
            return false; // The existing fight exposes its "Save this win" action.
          }
        },
        onLeave() {
          refresh();
          (fight.hidden ? exit : fight).focus({preventScroll: true});
        }
      });
      if (!opened) throw new Error('Encounter unavailable');
      const battle = document.getElementById('east-combat');
      battle.classList.add('bend-hearth');
      battle.querySelector('.east-arena-name').textContent = 'Waterside cottage · Hearth';
    } catch {
      if (!door.open) return;
      fight.disabled = false;
      line.textContent = 'The hearth could not open. Tap to try again.';
    }
  };
  exit.onclick = () => door.close();
  door.addEventListener('close', () => {
    window.removeEventListener('storage', synchronize);
    door.remove();
    room = null;
    onExit({newRescue});
  }, {once: true});
  window.addEventListener('storage', synchronize);
  document.body.append(door);
  refresh();
  door.showModal();
  (fight.hidden ? exit : fight).focus({preventScroll: true});
}
