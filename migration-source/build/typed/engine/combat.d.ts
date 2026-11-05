/** Combat arithmetic contract: HP and damage are measured in quarter-heart units. */
export declare function damageAfterArmor(weaponQuarterHearts: number, armorQuarterHearts: number): number;
export declare function strikeCount(streak: number, feats: readonly string[]): number;
export declare function formatHearts(quarterHearts: number): string;
