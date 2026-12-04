// Per-character side record, like the other optional West encounters.
// The position's fight id remembers a fallen bale for the rest of that visit.
export const baleFoot = { x: 424, y: 344, rx: 32, ry: 10 };
export const balePlace = { map: 'inside', x: 424, y: 366, name: 'Evil Hay Bale' };
export const cooldown = 8 * 60 * 1000;
const problems = [[6,4,5], [7,4,6], [8,3,5], [9,4,5], [8,5,6], [7,3,5], [9,5,6], [8,4,7]];
const randomIndex = (size, random) => Math.floor(random() * size);

export function baleForVisit(previous, { entering = false, savedId, now = Date.now(), random = Math.random } = {}) {
  if (entering) return rollBale(previous, now, random);
  const fight = previous?.fight;
  const fallenHere = fight?.status === 'won' && fight.id === savedId;
  return fight?.status === 'ready' || fallenHere ? previous : null;
}

export function rollBale(previous, now, random = Math.random) {
  if (previous?.fight?.status === 'ready') return previous;
  if (now < (previous?.nextAt || 0) || random() >= 1 / 3) return null;
  const pool = problems.filter(dims => dims.join() !== previous?.fight?.dims?.join());
  const dims = pool[randomIndex(pool.length, random)];
  const [length, width, height] = dims;
  const volume = length * width * height;
  // A forgotten edge and a nearby times-table slip give different kinds of misses.
  const pair = [length * width, width * height, length * height][randomIndex(3, random)];
  const answers = [pair, volume - width * height];
  answers.splice(randomIndex(3, random), 0, volume);
  if (random() < .5) answers.reverse();
  return { wins: previous?.wins || 0, nextAt: now + cooldown,
    fight: { id: (previous?.fight?.id || 0) + 1, dims, answers, status: 'ready' } };
}

export function finishBale(record, id, status) {
  if (!record || record.fight?.id !== id || record.fight.status !== 'ready') return null;
  if (status !== 'won' && status !== 'retreated') return null;
  return { ...record, wins: record.wins + Number(status === 'won'), fight: { ...record.fight, status } };
}

export function drawRoomBale(ctx, picture, now, fallen) {
  ctx.save();
  ctx.translate(baleFoot.x, baleFoot.y);
  const sway = Math.max(0, Math.sin(now / 440)) ** 5;
  ctx.fillStyle = 'rgba(29,16,8,.45)';
  ctx.beginPath();
  ctx.ellipse(0, -2, fallen ? 39 : 32, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  if (!fallen) ctx.rotate((sway - .2) * .048);
  const w = fallen ? 86 : 76;
  const h = w * picture.naturalHeight / picture.naturalWidth;
  ctx.filter = 'brightness(.71) saturate(.86)';
  ctx.drawImage(picture, -w / 2, -h, w, h);
  ctx.restore();
}
