import type { Vec2 } from './geometry.js';
import type { SpriteSheetFrame } from '../renderer/scene-data.js';
/** Read-only boundary between Build 26's save-owning game and a preview renderer.
 * This never changes MQ.s or MQ.explore and never writes localStorage.
 */
export interface LegacyWorldOwner {
    s: {
        started?: boolean;
        worldVersion?: number;
        worldX: number;
        worldY: number;
    };
    explore?: {
        facing?: string;
        moving?: boolean;
        walked?: number;
    };
}
export type CardinalIsoFacing = 'ne' | 'nw' | 'se' | 'sw';
/** Preserve direction at exact waypoints (zero motion), avoiding SE flicker. */
export declare function facingFromVector(dx: number, dy: number, previous: CardinalIsoFacing): CardinalIsoFacing;
export interface LegacyHeroPose {
    feet: Vec2;
    spriteTopLeft: Vec2;
    depthY: number;
    facing: CardinalIsoFacing;
    moving: boolean;
    mirror: boolean;
    frame: SpriteSheetFrame;
}
export declare function captureLegacyHero(owner: LegacyWorldOwner): LegacyHeroPose | null;
