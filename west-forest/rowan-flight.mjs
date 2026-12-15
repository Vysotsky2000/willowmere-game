// This encounter asks for the missing total of a defense fact. Keep the
// ordinary subtraction prompt and the combat timer untouched everywhere else.
import '../combat/legacy-encounters.js?v=gentle-defense1';

const clamp = v => Math.min(1, Math.max(0, v));
const mix = (a, b, t) => a + (b - a) * t;
const ease = t => t * t * (3 - 2 * t);

export function guardRounds(random = Math.random) {
  const surprise = random() < .5 ? 1 : 2;
  const seen = new Set();
  return [12, 10, 10].map((seconds, index) => {
    const {a: total, b} = globalThis.WillowmereLegacyEncounters.defenseQuestion(random);
    // Start with a small no-carry sum. End by making a ten.
    let a = total - b;
    if (!index) a = 10 + a % 20;
    if (index === 2) a = Math.min(80, a - a % 10) + 10 - b + Math.floor(random() * b);
    while (seen.has(a)) a = 10 + (a % 80);
    seen.add(a);
    const sum = a + b;
    const options = [sum, sum - (random() < .5 ? 1 : 2), sum + (random() < .5 ? 1 : 2)];
    for (let i = 2; i; i--) {
      const j = Math.floor(random() * (i + 1));
      [options[i], options[j]] = [options[j], options[i]];
    }
    return {a, b, sum, options, seconds, kind: index === surprise ? 'dung' : 'hay'};
  });
}

export const beam = {x: 555, y: 111};
export const ladder = {x: 523, y: 206};
export const stand = {x: 651, y: 309};
export const rowanFeet = {x: 658, y: 245, rx: 14, ry: 6};
const phases = {
  run: [1.12, 'climb'], climb: [1.36, 'cross'], cross: [.46, 'aim'],
  aim: [1.02, 'fall'], land: [.7, 'retry'], return: [.45, 'descend'],
  descend: [1.17, 'home'], home: [1.08, 'done']
};

// All time is visible, foreground play time supplied by the existing trail
// frame loop. A dropped frame or a trip to another app cannot spend the turn.
export class HayGuard {
  constructor({random, change = () => {}, cue = () => {}} = {}) {
    this.rounds = guardRounds(random);
    this.index = 0;
    this.phase = 'ready';
    this.time = 0;
    this.change = change;
    this.cue = cue;
    this.untimed = false;
    this.reset();
  }
  reset() {
    this.progress = 0;
    this.wrong = new Set();
    this.guard = 0;
    this.finish = null;
    this.retrying = false;
  }
  get round() { return this.rounds[this.index]; }
  get kind() { return this.retrying ? 'hay' : this.round.kind; }
  get canAnswer() { return ['aim','fall'].includes(this.phase) && !this.guard && !this.finish; }
  get remaining() {
    return this.phase === 'aim' ? 1 : Math.max(0, 1 - this.time / this.round.seconds);
  }
  begin(phase) {
    this.phase = phase;
    this.time = 0;
    if (phase === 'fall') this.cue(this.kind);
    if (phase === 'bounce') this.cue('block');
    if (phase === 'land') this.cue(this.kind === 'dung' ? 'plop' : 'puff');
    this.change(phase);
  }
  start() { if (this.phase === 'ready') this.begin('run'); }
  retry() {
    if (this.phase !== 'retry') return;
    this.reset();
    this.untimed = true;
    this.retrying = true;
    this.begin('aim');
  }
  answer(n) {
    if (!this.canAnswer || !this.round.options.includes(n) || this.wrong.has(n)) return;
    if (n === this.round.sum) {
      this.guard = .001;
      this.cue('raise');
    } else {
      this.wrong.add(n);
      this.cue('tap');
    }
    this.change('choice');
  }
  tick(dt) {
    const phase = this.phase;
    if (['ready','done','retry'].includes(phase)) return;
    const old = this.time;
    this.time += dt;
    if (this.guard) this.guard = Math.min(1, this.guard + dt / .32);
    if (phase === 'fall') {
      const limit = this.round.seconds;
      if (this.untimed && !this.guard && !this.finish) {
        this.time = Math.min(this.time, Math.max(old, limit * .7));
      }
      // Preserve the release and a long approach even for an instant answer.
      // For a last-instant answer, keep enough distance to raise the shield.
      if (!this.finish) {
        // Clear the bright lantern and rafters early. Ease into slow motion
        // over the open aisle, keeping some movement until the final drop.
        const air = clamp((this.time - .66) / (limit - .66));
        const drift = (1 - Math.exp(-9 * air)) / (1 - Math.exp(-9));
        this.progress = .36 * clamp(this.time / .66) + .51 * (.3 * air + .7 * drift);
        if ((this.guard && this.time >= .66) || this.time >= limit) {
          this.finish = {from: this.progress, at: this.time,
            seconds: this.guard ? 1.95 - 1.45 * this.progress : .32};
          if (!this.guard) this.change('late');
        }
      }
      if (this.finish) {
        const {from, at, seconds} = this.finish;
        const t = clamp((this.time - at) / seconds);
        this.progress = mix(from, 1, t * (.5 + .5 * t));
        if (t === 1) this.begin(this.guard ? 'bounce' : 'land');
      }
      return;
    }
    if (phase === 'bounce' && this.time >= .93) {
      if (this.index === this.rounds.length - 1) this.begin('return');
      else {
        this.index++;
        this.reset();
        this.begin('aim');
      }
      return;
    }
    const pace = {run: .17, climb: .22, descend: .22, home: .17}[phase];
    if (pace && Math.floor(this.time / pace) !== Math.floor(old / pace)) this.cue('step');
    const step = phases[phase];
    if (step && this.time >= step[0]) this.begin(step[1]);
  }
}

// World coordinates in the original stable. Upper poses are distinct painted
// frames, anchored at the planted boot, with an alternating grip on the ladder.
export function staging(game, origin, reduced) {
  const {phase, time} = game;
  const t = clamp(time / (phases[phase]?.[0] || 1));
  const walking = phase === 'run' || phase === 'home';
  const climbing = phase === 'climb' || phase === 'descend';
  const crossing = phase === 'cross' || phase === 'return';
  const outbound = ['run','climb','cross'].includes(phase);
  const moving = walking || climbing || crossing;
  const u = outbound ? t : 1 - t;
  let boy = {...beam, frame: 8, flip: false};
  const hero = {...stand, face: 'left', frame: 1};
  if (phase === 'ready' || phase === 'done') boy = {...rowanFeet, frame: -1};
  if (walking) {
    const p = ease(u);
    boy.x = mix(rowanFeet.x, ladder.x, p);
    boy.y = mix(rowanFeet.y, ladder.y, p) - Math.sin(Math.PI * p) * 9;
    boy.frame = Math.floor(p * 13) % 4;
    boy.flip = !outbound;
  } else if (climbing) {
    const rung = u * 6;
    boy.x = ladder.x;
    boy.y = mix(ladder.y, beam.y + 28, u);
    boy.frame = 4 + Math.floor(rung * 2) % 4;
  } else if (crossing) {
    const p = ease(u);
    boy.x = mix(ladder.x, beam.x, p);
    boy.y = mix(beam.y + 28, beam.y, Math.min(1, p * 2));
    boy.frame = p < .15 ? 7 : p < .52 ? 11 : p < .82 ? 1 : 8;
    boy.flip = boy.frame === 1;
  } else if (phase === 'aim') {
    boy.frame = time < .24 ? 8 : time < .89 ? 9 : 10;
  } else if (phase === 'fall') {
    boy.frame = time < .12 ? 10 : time < .61 ? 11 : 8;
  } else if (phase === 'bounce') boy.frame = 11;
  if (phase === 'ready' || phase === 'done' || walking) {
    const p = walking ? ease(u) : 0;
    hero.x = mix(Math.min(origin.x, 610), stand.x, p);
    hero.y = mix(Math.max(origin.y, 269), stand.y, p);
    hero.face = p < .8 ? 'right' : 'left';
    if (walking && p < .8) hero.frame = [1,0,1,2][Math.floor(p * 8) % 4];
  }
  if (moving && !reduced && walking) boy.y -= Math.abs(Math.sin(u * 6 * Math.PI)) * 1.5;
  return {boy, hero};
}

export function incoming(p, reduced = false) {
  // The first point is Rowan's outstretched hand. Contact is on the upper
  // rim of the shield. Slowing the middle of the arc never hides the bundle.
  return {
    x: mix(beam.x + 29, stand.x - 19, p),
    y: mix(beam.y - 39, stand.y - 62, p) - (reduced ? 148 : 315) * p * (1 - p),
    size: 23 + 20 * p,
    angle: reduced ? -.18 : -.23 + p * 4.1
  };
}
