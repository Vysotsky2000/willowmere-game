import { readOldSave } from './engine/save-compat.js';
import { project, unproject } from './engine/geometry.js';
import { strikeCount } from './engine/combat.js';
window.MQMigration = {
    version: 'stage-2-build26-source-preserved',
    checkSave: () => readOldSave(window.localStorage),
    checkProjection: (u, v) => { const p = unproject(project({ u, v })); return Math.abs(p.u - u) < 1e-8 && Math.abs(p.v - v) < 1e-8; },
    checkFeat: strikeCount,
};
