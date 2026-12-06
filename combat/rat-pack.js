/* Tavern Trouble's archived dist/combat.js gave swords the front living foe
 * and bows any of three visible foes. Here a rat can enter the near lane.
 * The regular combat controller owns math, strikes,
 * armor, learning XP, defeat, and the single victory for the whole group. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.WillowmereRatPack = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const WINDOW_MS = 6500;

  function create(size, bow, untimed, context = {}, random = Math.random) {
    if (![2, 3, 4].includes(size)) return null;
    const level = Number(context.level) || 1;
    const veteran = level >= 5;
    function member(id, name, role, lane, hp) {
      return {id, name, role, lane, hp, maxHp: hp};
    }
    const members = [
      member('biter', 'Biter', 'big', 'near', veteran ? 5 : level >= 3 ? 4 : 3),
      member('runner', 'Runner', 'lean', 'far', 3)
    ];
    if (size >= 3) {
      const sickly = size === 3 && veteran && random() < .25;
      members.push(sickly ? member('lurker', 'Pale Fang', 'sickly', 'far', 3) :
        member('lurker', 'Lurker', 'lean', 'far', veteran ? 3 : 2));
    }
    if (size === 4) {
      members.push((veteran || random() < .40) ? member('brute', 'Pale Fang', 'sickly', 'far', 4) :
        member('brute', 'Brute', 'big', 'far', 5));
    }
    return {
      members, targetId: 'biter', attackerId: null, chargeId: null,
      bow: !!bow, untimed: !!untimed, round: 0, practice: true, message: '',
      visibleAt: null, elapsed: 0, untimedSince: null, untimedElapsed: 0
    };
  }

  function target(pack) {
    return pack.members.find(rat => rat.id === pack.targetId);
  }

  function totalHp(pack) {
    return pack.members.reduce((sum, rat) => sum + rat.hp, 0);
  }

  function aim(pack, id) {
    if (!pack.members.some(rat => rat.id === id && rat.hp > 0)) return false;
    pack.targetId = id;
    pack.message = '';
    return true;
  }

  function approach(rat, now) {
    if (rat.lane === 'near') return;
    rat.lane = 'near';
    rat.approachAt = now;
  }

  function beginRound(pack, now, hidden) {
    const live = pack.members.filter(rat => rat.hp > 0);
    if (!live.length) return;
    pack.round++;
    pack.practice = pack.round === 1;
    const runner = live.find(rat => rat.id === 'runner');
    if (runner && pack.round > 1) approach(runner, now);
    if (live.length === 1) approach(live[0], now);
    if (!target(pack)?.hp) pack.targetId = (live.find(rat => rat.lane === 'near') || live[0]).id;
    // Alternate clear openings with a telegraphed counter. Lead with the rare
    // threat while the player still has a chance to change targets.
    pack.chargeId = null;
    if (pack.practice) pack.chargeId = 'biter';
    else if (pack.round % 2 === 0) {
      const first = pack.members.findIndex(rat => rat.role === 'sickly');
      const offset = (first < 0 ? 1 : first) + pack.round / 2 - 1;
      for (let i = 0; i < pack.members.length; i++) {
        const rat = pack.members[(offset + i) % pack.members.length];
        if (rat.hp > 0) { pack.chargeId = rat.id; break; }
      }
    }
    pack.attackerId = null;
    pack.message = '';
    pack.elapsed = 0;
    pack.untimedElapsed = 0;
    pack.untimedSince = pack.untimed ? 0 : null;
    pack.visibleAt = hidden ? null : now;
  }

  function elapsed(pack, now) {
    return pack.elapsed + (pack.visibleAt === null ? 0 : Math.max(0, now - pack.visibleAt));
  }

  function visibility(pack, now, hidden) {
    if (hidden) {
      pack.elapsed = elapsed(pack, now);
      pack.visibleAt = null;
    } else if (pack.visibleAt === null) {
      pack.visibleAt = now;
    }
  }

  function setUntimed(pack, untimed, now) {
    if (pack.untimed === untimed) return;
    const visibleElapsed = elapsed(pack, now);
    if (untimed) pack.untimedSince = visibleElapsed;
    else {
      pack.untimedElapsed += visibleElapsed - (pack.untimedSince ?? 0);
      pack.untimedSince = null;
    }
    pack.untimed = untimed;
  }

  function remaining(pack, now) {
    return pack.untimed || pack.practice ? WINDOW_MS :
      Math.max(0, WINDOW_MS - (elapsed(pack, now) - pack.untimedElapsed));
  }

  function inReach(pack, rat) {
    return pack.bow || rat.lane === 'near';
  }

  function hint(pack, now = performance.now()) {
    const rat = target(pack);
    if (!rat) return '';
    if (!inReach(pack, rat)) return 'Sword too short. Answer to step close.';
    if (pack.chargeId === rat.id && remaining(pack, now) > 0) return 'Answer to stop ' + rat.name + '’s rush.';
    return (pack.bow ? 'Answer to shoot ' : 'Answer to strike ') + rat.name + '.';
  }

  function correctAction(pack, now) {
    const rat = target(pack);
    if (!rat?.hp) return null;
    if (!inReach(pack, rat)) {
      approach(rat, now);
      return 'step';
    }
    return rat.id === pack.chargeId && remaining(pack, now) > 0 ? 'interrupt' : 'strike';
  }

  function hit(pack, damage) {
    const rat = target(pack);
    const dealt = Math.min(rat.hp, Math.max(0, damage));
    rat.hp -= dealt;
    return dealt;
  }

  function counter(pack) {
    const near = pack.members.filter(rat => rat.hp > 0 && rat.lane === 'near');
    const attacker = pack.members.find(rat => rat.hp > 0 && rat.id === pack.chargeId)
      || near.find(rat => rat.id === 'biter') || near[0] || pack.members.find(rat => rat.hp > 0);
    pack.attackerId = attacker?.id || null;
    return attacker;
  }

  function canCounterAfterStrike(pack) {
    return !pack.practice && pack.action !== 'interrupt' &&
      pack.members.some(rat => rat.hp > 0 && rat.id === pack.chargeId);
  }

  return Object.freeze({WINDOW_MS, create, beginRound, target, totalHp, aim, elapsed, visibility, setUntimed, remaining, hint, correctAction, hit, counter, canCounterAfterStrike});
});
