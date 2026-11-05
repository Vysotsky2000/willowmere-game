/** Read-only compatibility layer. Never writes or modifies the user's live save. */
export declare const LEGACY_SAVE_KEY = "math-quest-willowmere-v3";
export type CharacterClass = 'Fighter' | 'Rogue' | 'Ranger' | 'Cleric';
export interface CharacterSave {
    started: boolean;
    className: CharacterClass;
    level: number;
    xp: number;
    hp: number;
    maxHp: number;
    gold: number;
    weapon: number;
    armor: number;
    worldX: number;
    worldY: number;
    feats: string[];
    stats: Record<string, number>;
    skills: Record<string, number>;
    [key: string]: unknown;
}
export type ReadResult = {
    ok: true;
    data: CharacterSave;
} | {
    ok: false;
    reason: string;
};
export declare function inspectSave(raw: unknown): ReadResult;
export declare function readOldSave(storage: Pick<Storage, 'getItem'>): ReadResult;
