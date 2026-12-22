import {nextHorse, progress, shoeSizes} from './herd.mjs?v=bracken-shoe1';

// The bay under the left eave has its own approach. The front step at
// (418,239) remains the forester's feed drop and hitching peg.
export const shedDoor = {x:322,y:232};
export const workshop = {map:'forest', x:345, y:269, name:'Farrier’s cottage'};
export const prints = {map:'forest', x:431, y:296, name:'Fresh hoofprints'};
export const sizes = shoeSizes;
export const trackNote = 'Hoofprints lead deeper into the woods. None turn back.';

export function shoeState(save) {
  const record = save?.story?.westFarrier;
  if (record?.version !== 1 || !sizes.includes(record.width)) return null;
  return {width:record.width, fitted:record.fitted === true};
}

export function gauge(width) {
  const left = Math.floor(width / 2);
  return {left, right:width - left};
}

// A measurement does not settle a horse, issue a reward or set a barn flag.
// A stale tab cannot fit another hero's shoe or replace a finished entry.
export function advanceShoe(save, action, width) {
  if (!save || !sizes.includes(width)) return false;
  const prior = shoeState(save);
  if (action === 'measure') {
    if (prior || save.story?.westFarrier != null) return false;
    save.story ??= {};
    save.story.westFarrier = {version:1, width, fitted:false};
  } else if (action === 'fit' && prior && !prior.fitted && width === prior.width) {
    save.story.westFarrier.fitted = true;
  } else return false;
  return true;
}

export function fitBracken(save) {
  const q = progress(save);
  if (!q.started || q.home.length !== 3 || q.trained || !shoeState(save)?.fitted ||
      save.story.westFarrier.brackenFitted === true) return false;
  save.story.westFarrier.brackenFitted = true;
  return true;
}

export function farrierLead(lead, q, shoes, lesson, delivery) {
  if (shoes?.fitted || lesson) return lead;
  if (delivery === 'packed') return {...lead, clue:'Take the feed to the hut. The farrier lives next door.'};
  if (!q.started) return {...lead, clue:'Check the stalls. Then go west to the farrier’s cottage.'};
  if (q.following.length) return {...lead, clue:'Settle your horses first. The farrier’s cottage is west.'};
  if (q.home.length === 3) {
    if (!q.trained || delivery === 'ready') return lead;
    return {...lead,clue:'The farrier sheltered Ripple. His cottage is west.'};
  }
  return {...lead, clue:'Ask about '+nextHorse(q).name+' at the farrier’s cottage out west.'};
}

const directions = {
  bracken:'Bracken’s hoofprints turn off the trail near the split oak.',
  ripple:'Ripple’s hoofprints follow the stream near the slate pool.',
  ember:'Ember’s hoofprints disappear among the ferns.'
};
export function nextLead(q) {
  if (!q.started) return {id:'home', hint:'Check the stalls at West Stable.', label:'To West Stable'};
  if (q.following.length) return {id:'home', hint:'Take your horses to the stalls.', label:'To West Stable'};
  const h = nextHorse(q);
  if (!h) return {id:null, hint:'All three horses are home.'};
  return {id:h.place, hint:directions[h.id], horse:h};
}

export function horseNote(q, shoes) {
  if (shoes?.fitted) return 'Ripple’s shoe fits. ' + trackNote;
  if (shoes) return 'You measured Ripple’s hoof. Fit her shoe at the farrier’s cottage.';
  if (q.home.length === 3) return 'The farrier once helped Ripple. Visit his cottage left of the hut.';
  return 'The farrier’s cottage is under the old roof, left of the forest hut.';
}

// Keep the first ride and a herd on its way home in charge of the route.
// The cottage is always reachable via Paths, even without speaking to Rowan.
export function shoeObjective(q, shoes, heard, scene, nearCottage) {
  if (scene === 'inside' || q.following.length || q.home.length === 3) return;
  if (!q.started && !shoes) return;
  if (shoes?.fitted) {
    if (scene !== 'forest') return;
    if (nearCottage) return ['prints','Follow the fresh hoofprints.'];
    if (!q.started) return ['home',nextLead(q).hint];
    return [null,nextLead(q).hint];
  }
  if (!heard && !shoes) return;
  if (scene === 'stable') return ['gate','Take the west gate to the farrier’s cottage.'];
  return ['farrier',shoes ? 'Your shoe is waiting at the farrier’s cottage.' :
    'Find the farrier’s cottage, left of the forest hut.'];
}
