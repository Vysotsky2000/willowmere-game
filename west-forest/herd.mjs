export const herd = [
  { id: 'bracken', name: 'Bracken', place: 'oak', coat: 'chestnut', x: 1030, y: 479 },
  { id: 'ripple', name: 'Ripple', place: 'pool', coat: 'silver', x: 1018, y: 796 },
  { id: 'ember', name: 'Ember', place: 'glade', coat: 'dark', x: 272, y: 550 }
];
export function progress(save) {
  const raw = save?.story?.westHerd || {};
  const valid = (list) =>
    herd.map((h) => h.id).filter((id) => Array.isArray(list) && list.includes(id));
  const home = valid(raw.home);
  return {
    started: raw.started === true,
    home,
    following: valid(raw.following).filter((id) => !home.includes(id)),
    trained: home.length === 3 && raw.trained === true
  };
}
export function nextHorse(q) {
  return herd.find((h) => !q.home.includes(h.id) && !q.following.includes(h.id));
}
export function advance(save, action, id) {
  const q = progress(save);
  if (action === 'start' && !q.started) q.started = true;
  else if (action === 'befriend' && q.started && nextHorse(q)?.id === id) q.following.push(id);
  else if (action === 'return' && q.started && q.following.length) {
    q.home.push(...q.following);
    q.following = [];
  } else if (action === 'learn' && q.home.length === herd.length && !q.trained) {
    q.trained = true;
    const before = Number(save.skills?.Ride);
    save.skills = { ...save.skills, Ride: (Number.isFinite(before) ? Math.max(0, before) : 0) + 1 };
  } else return false;
  save.story = { ...save.story, westHerd: q };
  return true;
}
export function objective(q, map, lesson = false) {
  if (lesson) return ['practice', 'Ride to the practice rail.'];
  if (q.trained) return [map === 'stable' ? 'gate' : 'home', 'Ride the woodland trail.'];
  if (!q.started) return [map === 'stable' ? 'stalls' : 'home', 'Check the empty stalls.'];
  if (q.home.length === 3)
    return [map === 'stable' ? 'stalls' : 'home', 'Take a riding lesson at the stalls.'];
  if (map === 'stable')
    return q.following.length
      ? ['stalls', 'Lead your horses to their stalls.']
      : ['gate', 'Follow the tracks into the forest.'];
  const h = nextHorse(q);
  if (!h) return ['home', 'Lead the herd back to West Stable.'];
  return [
    h.place,
    {
      oak: 'Find Bracken by the split oak.',
      pool: 'Find Ripple by the slate pool.',
      glade: 'Free Ember in the fern glade.'
    }[h.place]
  ];
}
