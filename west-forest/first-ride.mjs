import { progress } from './herd.mjs';

export const perHorse = 9;
export const spare = 5;
// 27 forgets the spare scoops; 42 adds five spare scoops to every horse.
export const choices = Object.freeze([27, 42, 32]);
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
