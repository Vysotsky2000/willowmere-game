import { progress } from './herd.mjs';

export const perHorse = 6;
export const spare = 2;
export const choices = Object.freeze([18, 20, 24]);
export const reward = Object.freeze({ xp: 10, gold: 4 });
const answer = 3 * perHorse + spare;

export function firstRide(save) {
  const herd = progress(save);
  if (save?.testKit || !herd.started || !herd.trained) return 'locked';
  if (save.story.westRideDelivery === 'delivered') return 'delivered';
  return save.story.westRideDelivery === 'packed' ? 'packed' : 'ready';
}

export function advanceRide(save, action, amount) {
  const phase = firstRide(save);
  if (action === 'pack-ride' && phase === 'ready' && amount === answer) {
    save.story.westRideDelivery = 'packed';
    return true;
  }
  if (action !== 'deliver-ride' || phase !== 'packed') return false;
  save.story.westRideDelivery = 'delivered';
  for (const [key, add] of Object.entries(reward)) {
    const total = Number(save[key]);
    save[key] = (Number.isFinite(total) ? Math.max(0, total) : 0) + add;
  }
  return true;
}
