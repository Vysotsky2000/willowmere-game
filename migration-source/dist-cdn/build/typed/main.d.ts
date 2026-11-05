import { readOldSave } from './engine/save-compat.js';
/** Stage 1 does not replace any live gameplay systems or write to local storage. */
declare global {
    interface Window {
        MQMigration?: {
            version: string;
            checkSave: () => ReturnType<typeof readOldSave>;
            checkProjection: (u: number, v: number) => boolean;
            checkFeat: (streak: number, feats: string[]) => number;
        };
    }
}
