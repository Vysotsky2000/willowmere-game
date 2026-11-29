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

  function create(size, bow, untimed) {
    if (size !== 2 && size !== 3) return null;
    const members = [
      {id: 'biter', name: 'Biter', lane: 'near', hp: 3, maxHp: 3},
      {id: 'runner', name: 'Runner', lane: 'far', hp: 3, maxHp: 3}
    ];
    if (size === 3) members.push({id: 'lurker', name: 'Lurker', lane: 'far', hp: 2, maxHp: 2});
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
    pack.chargeId = pack.practice ? 'biter' : (runner && pack.round % 2 === 0 ? runner.id : null);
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
    const attacker = near.find(rat => rat.id === pack.chargeId) || near.find(rat => rat.id === 'biter') || near[0];
    pack.attackerId = attacker?.id || null;
    return attacker;
  }

  return Object.freeze({WINDOW_MS, create, beginRound, target, totalHp, aim, elapsed, visibility, setUntimed, remaining, hint, correctAction, hit, counter});
});
