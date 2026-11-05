/** Combat arithmetic contract: HP and damage are measured in quarter-heart units. */
export function damageAfterArmor(weaponQuarterHearts, armorQuarterHearts) { return Math.max(0, Math.trunc(weaponQuarterHearts) - Math.trunc(armorQuarterHearts)); }
export function strikeCount(streak, feats) { const unlocked = streak >= 2 && (feats.includes('combo') || feats.includes('combo2')); return unlocked ? (feats.includes('combo2') ? 3 : 2) : 1; }
export function formatHearts(quarterHearts) { if (quarterHearts <= 0)
    return '0 hearts'; const whole = Math.floor(quarterHearts / 4), fraction = ['', '¼', '½', '¾'][quarterHearts % 4] ?? ''; const n = whole ? String(whole) + (fraction ? ' ' + fraction : '') : fraction; return n + ' ' + (quarterHearts <= 4 ? 'heart' : 'hearts'); }
