/* The two mechanisms share only their visit and their dry-bank checkpoint. */
export const prints = ['Ripple', 'Spiral', 'Star'];
export const maxAir = 3;
export const lastKnot = 24;

export function canEnter(save) {
  return !save?.testKit && save?.story?.riverDiveLearned === true;
}

export function journal(save) {
  const record = save?.story?.reedglassCave;
  return {
    lineTied: record?.lineTied === true,
    prints: prints.filter(name => record?.prints?.[name] === true)
  };
}

// Read the current hero immediately before calling. Repeat visits, two open
// copies of the same brood, and a retried write all describe the same print.
export function record(save, mark) {
  if (!canEnter(save)) return false;
  const old = save.story.reedglassCave || {};
  let next;
  if (mark === 'line') {
    if (old.lineTied === true) return false;
    next = {...old, lineTied: true};
  } else {
    const known = journal(save);
    if (!known.lineTied || mark !== prints.find(name => !known.prints.includes(name))) return false;
    next = {...old, prints: {...old.prints, [mark]: true}};
  }
  save.story = {...save.story, reedglassCave: next};
  return true;
}

const currents = [
  [[2, [3], 3], [19, [-4], 3], [1, [2, 3], 5]],
  [[1, [4], 3], [22, [-3], 4], [2, [3, 1], 5]],
  [[3, [5], 3], [21, [-4], 4], [1, [1, 4], 5]]
];

export function drift(visit, leg) {
  const [start, steps, length] = currents[visit % currents.length][leg];
  const trail = [start];
  for (let i = 0; i < length; i++) trail.push(trail.at(-1) + steps[i % steps.length]);
  return {knots: trail.slice(0, -1), landing: trail.at(-1)};
}

const loads = [
  [[11, 3], [14, 2]],
  [[13, 3], [17, 4]],
  [[14, 3], [19, 4]]
];

export function shellLoad(visit, lift) {
  const [total, count] = loads[visit % loads.length][lift];
  return {total, baskets: Array(count).fill(0), moves: []};
}

export function loose(load) {
  return load.total - load.baskets.reduce((sum, count) => sum + count, 0);
}

export function drop(load, basket, scoop) {
  if (!Number.isInteger(basket) || basket < 0 || basket >= load.baskets.length ||
      ![1, 3].includes(scoop) || loose(load) < scoop) return false;
  load.baskets[basket] += scoop;
  load.moves.push([basket, scoop]);
  return true;
}

export function undo(load) {
  const move = load.moves.pop();
  if (!move) return false;
  const [basket, scoop] = move;
  load.baskets[basket] -= scoop;
  return true;
}

export function balance(load) {
  if (!load.baskets.every(n => n === load.baskets[0])) return 'tilted';
  return loose(load) < load.baskets.length ? 'lifted' : 'light';
}
