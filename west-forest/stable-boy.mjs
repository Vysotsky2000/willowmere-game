import {HayGuard, rowanFeet, staging} from './rowan-flight.mjs?v=loft1';
import {nextHorse} from './herd.mjs?v=hoofprint-cue1';
import {loftSound} from './rowan-loft.mjs?v=loft1';

export const rowanHay = {map:'inside', x:618, y:254, name:'Rustling hay'};
export const rowanArt = 'stable-boy.svg?v=1';
export const rowanXP = 8;
const hideout = {x:631, y:240, rx:23, ry:7};
export function rowanBase(phase) { return phase === 'hidden' ? hideout : rowanFeet; }
export function hitsRowan(point, stage) {
  const base = rowanBase(stage);
  return Math.abs(point.x - base.x) <= (stage === 'hidden' ? 29 : 23) &&
    point.y >= base.y - (stage === 'hidden' ? 39 : 55) && point.y <= base.y + 3;
}

// A prior pitchfork victory still owns the XP and all its story history.
// It counts as discovery here until this particular scene has been played.
export function rowanStage(save) {
  const story = save?.story;
  if (story?.stableBoy === 'trusted') return story.stableRaftersV1 ? 'trusted' : 'found';
  return story?.stableBoy === 'found' ? 'found' : 'hidden';
}
export function advanceRowan(save, previous, next) {
  if (!save || rowanStage(save) !== previous) return false;
  if (previous === 'hidden' && next === 'found') {
    save.story ??= {};
    save.story.stableBoy = 'found';
  } else if (previous === 'found' && next === 'trusted') {
    if (save.story.stableBoy !== 'trusted') save.xp = (Number(save.xp) || 0) + rowanXP;
    save.story.stableBoy = 'trusted';
    save.story.stableRaftersV1 = true;
  } else return false;
  return true;
}

export function horseLead(q, lesson, delivery) {
  const stalls = {target:'innerStalls', action:'Walk to the stalls'};
  const yard = {target:'roomExit', action:'Walk to the yard'};
  if (!q.started) return {...stalls, news:'All three horses are missing!',
    clue:'Check the stalls. The hoofprints lead west.'};
  if (q.following.length) return {...stalls, news:'You found a friend of mine!',
    clue:'Bring the horses with you to the stalls.'};
  const horse = nextHorse(q);
  if (horse) return {...yard, news:'The horses ran through the west gate!',
    clue: {bracken:'Look for Bracken by the split oak.', ripple:'Look for Ripple by the slate pool.',
      ember:'Look for Ember in the glade.'}[horse.id]};
  const news = 'All three ran away. You brought them home!';
  if (lesson) return {...yard, news, clue:'The practice rail is out in the yard.'};
  if (!q.trained) return {...stalls, news, clue:'Bracken is ready for your riding lesson.'};
  if (delivery === 'ready') return {...stalls, news, clue:'Pack feed at the stalls for the forest hut.'};
  return {...yard, news, clue:delivery === 'packed' ? 'Take the feed through the west gate.' :
    'You can ride out through the west gate.'};
}

const button = (id, label, primary = false) =>
  '<button type="button" data-choose="' + id + '"' + (primary ? ' class="primary"' : '') + '>' + label + '</button>';

// A small HUD on the trail. The trail keeps drawing the room, the player's
// actual outfit, Rowan and the throw on its own clock, without a modal sheet.
export function rowanDuel({stage, origin, saveTrust, lead, leave, askSister}) {
  const root = document.createElement('section');
  root.className = 'rowan-play';
  root.setAttribute('aria-label', 'Rowan in the hayloft');
  root.innerHTML = '<button type="button" class="rowan-back" data-choose="leave">Back to trail</button>' +
    '<p class="rowan-speech" role="status" hidden></p><div class="rowan-hud"></div>';
  document.querySelector('main').append(root);
  document.body.classList.add('with-rowan');
  const hud = root.querySelector('.rowan-hud'), speech = root.querySelector('.rowan-speech');
  const game = new HayGuard({change, cue:loftSound});
  let saved = stage === 'trusted' ? 'existing' : false;
  let latest = 0;
  const focus = () => hud.querySelector('button:not(:disabled)')?.focus({preventScroll:true});

  function speak(words = '') {
    speech.hidden = !words;
    speech.textContent = words;
    if (words) speech.setAttribute('aria-label', 'Rowan. ' + words);
  }
  function talk(topic = 'news') {
    root.dataset.phase = 'talk';
    const news = topic === 'news';
    speak(news ? lead.news : topic === 'lantern' ? 'The rats won’t cross this light.' : lead.clue);
    hud.innerHTML = (news && saved === 'new' ?
      '<p class="rowan-award" role="status">Rowan trusts you · +' + rowanXP + ' XP</p>' : '') +
      '<div class="rowan-options">' +
      (topic === 'lantern' ? button('news','Ask about the horses',true) :
        (news ? button('lead','Which way?',true) : button('walk',lead.action,true)) +
        button('lantern','Ask about the lantern') +
        (askSister ? button('sister',askSister.label) : '')) + '</div>';
    saved = 'existing';
    focus();
  }
  function finish() {
    if (saved) return talk();
    speak('Will you stay a moment?');
    hud.innerHTML = '<p role="alert">Couldn’t save. Your blocks still count.</p>' +
      button('save','Try saving again',true);
    focus();
  }
  function prompt() {
    const {a,b,options} = game.round;
    hud.innerHTML = '<div class="rowan-turn"><span>Block ' + (game.index + 1) + ' of 3</span>' +
      '<button type="button" data-choose="clock" aria-label="Untimed shield"></button></div>' +
      '<div class="rowan-line" role="status"></div>' +
      '<strong class="rowan-equation">' + a + ' + ' + b + ' = ?</strong>' +
      '<div class="rowan-answers">' + options.map(n => button(n,n)).join('') + '</div>' +
      '<div class="rowan-sand" aria-hidden="true"><i></i></div>';
    refresh();
    hud.querySelector('.rowan-answers button').focus({preventScroll:true});
  }
  function refresh() {
    const clock = hud.querySelector('[data-choose="clock"]');
    clock.setAttribute('aria-pressed', String(game.untimed));
    clock.textContent = game.untimed ? 'Timer off' : 'Timer on';
    clock.disabled = !game.canAnswer;
    hud.querySelector('.rowan-sand').hidden = game.untimed || !game.canAnswer;
    const blocked = game.phase === 'bounce';
    for (const answer of hud.querySelectorAll('.rowan-answers button')) {
      const n = Number(answer.dataset.choose);
      answer.disabled = !game.canAnswer || game.wrong.has(n);
      answer.classList.toggle('miss', game.wrong.has(n));
      answer.classList.toggle('right', !!game.guard && n === game.round.sum);
    }
    const line = hud.querySelector('.rowan-line');
    if (blocked) line.textContent = game.kind === 'dung' ? 'Phew! Deflected!' : 'Blocked!';
    else if (game.guard) line.textContent = 'Shield up!';
    else if (game.finish) line.textContent = 'Heads up!';
    else if (game.wrong.size) line.textContent = latest < game.round.sum ? 'Try a larger number.' : 'Try a smaller number.';
    else line.textContent = game.kind === 'dung' ? 'Wait… that’s horse dung!' : 'Tap the sum to block the hay.';
  }
  function change(event) {
    root.dataset.phase = game.phase;
    root.dataset.throw = game.kind;
    if (event === 'choice' || event === 'late' || event === 'bounce') {
      refresh();
      if (event === 'bounce' && game.index === game.rounds.length - 1) saved = saveTrust();
    } else if (event === 'run') {
      speak();
      hud.innerHTML = '<p role="status">Watch the ladder!</p>';
    } else if (event === 'aim') prompt();
    else if (event === 'land') {
      const {a,b,sum} = game.round;
      hud.innerHTML = '<p role="status">' + (game.kind === 'dung' ? 'Plop! Just missed you.' : 'Poof! Soft landing.') +
        '</p><strong class="rowan-equation">' + a + ' + ' + b + ' = ' + sum + '</strong>';
    } else if (event === 'retry') {
      hud.insertAdjacentHTML('beforeend', button('retry','Try again · no timer',true));
      focus();
    } else if (event === 'return') {
      hud.innerHTML = '<p role="status">Three blocks! Rowan climbs down.</p>';
    } else if (event === 'done') finish();
  }
  function dispose(target) {
    if (!root.isConnected) return;
    document.removeEventListener('keydown', keys);
    document.body.classList.remove('with-rowan');
    root.remove();
    leave(target);
  }
  function keys(e) {
    if (e.repeat) return;
    if (e.key === 'Escape') { e.preventDefault(); dispose(); }
    if (/^[123]$/.test(e.key) && game.canAnswer)
      hud.querySelectorAll('.rowan-answers button')[Number(e.key)-1]?.click();
  }
  document.addEventListener('keydown', keys);
  root.onclick = event => {
    const action = event.target.closest('button')?.dataset.choose;
    if (action === 'leave') dispose();
    else if (action === 'start') game.start();
    else if (action === 'clock' && game.canAnswer) { game.untimed = !game.untimed; refresh(); }
    else if (action === 'retry') game.retry();
    else if (action === 'save') { saved = saveTrust(); finish(); }
    else if (action === 'walk') dispose(lead.target);
    else if (action === 'sister') { dispose(); askSister?.act(); }
    else if (['news','lead','lantern'].includes(action)) talk(action);
    else if (action && /^\d+$/.test(action)) { latest = Number(action); game.answer(latest); }
  };
  if (stage === 'trusted') talk();
  else {
    root.dataset.phase = 'ready';
    speak('Stay back! I’m guarding the stalls!');
    hud.innerHTML = '<p>Tap the sum to block three throws.</p>' + button('start','Raise your guard',true);
    focus();
  }

  return {dispose, step(dt, reduced) {
    game.tick(dt);
    if (game.phase === 'fall' && game.canAnswer && !game.untimed)
      hud.querySelector('.rowan-sand i').style.transform = 'scaleX(' + game.remaining + ')';
    return {...staging(game, origin, reduced), game, reduced};
  }, anchor(x, y) {
    if (speech.hidden) return;
    const width = speech.offsetWidth;
    const left = Math.min(innerWidth - width - 12, Math.max(12, x - width * .68));
    speech.style.left = left + 'px';
    speech.style.top = Math.max(70 + speech.offsetHeight, y - 17) + 'px';
    speech.style.setProperty('--rowan-tail', Math.max(13, Math.min(width - 16, x - left)) + 'px');
  }};
}
