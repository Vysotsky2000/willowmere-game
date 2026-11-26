/* The bedside question shares only Alden's original per-hero trust and XP. */
(function (root) {
  'use strict';

  const DC = 12;
  const levelOf = save => Math.max(1, Number(save.level) || 1);

  function status(save) {
    if (save.story?.aldenTrusted) return 'trusted';
    if ((Number(save.story?.aldenTrustAttemptLevel) || 0) >= levelOf(save)) return 'later';
    return 'ready';
  }

  function answer(save, blanketCount, random = Math.random) {
    const current = status(save);
    if (current !== 'ready') return {status: current};
    if (blanketCount !== 1 && blanketCount !== '1') return {status: 'wrong'};

    const charisma = Math.floor(((Number(save.stats?.CHA) || 10) - 10) / 2);
    const diplomacy = Number(save.skills?.Diplomacy) || 0;
    const bonus = charisma + diplomacy + 2;
    const roll = 1 + Math.floor(random() * 20);
    const total = roll + bonus;

    const story = save.story ||= {};
    story.aldenTrustAttemptLevel = levelOf(save);
    if (total < DC) return {status: 'failed', roll, bonus, total};

    story.aldenTrusted = true;
    save.xp = (Number(save.xp) || 0) + 3;
    return {status: 'success', roll, bonus, total};
  }

  const api = Object.freeze({DC, status, answer});
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.WillowmereAldenTrust = api;
})(globalThis);
