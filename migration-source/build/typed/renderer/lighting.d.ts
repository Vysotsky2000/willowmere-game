import type { Polygon, Vec2 } from '../engine/geometry.js';
import type { SceneLight } from './scene-data.js';
/** Independent deterministic ground-light mask. No browser/canvas dependency.
 * Uses the same world pixels as Build 26 building footprints.
 * Output is RGBA, with zero alpha outside the light. Never writes a dark circle.
 * This is static point-light occlusion for the *preview*, not final PBR lighting.
 */
export declare function segmentsIntersect(a: Vec2, b: Vec2, c: Vec2, d: Vec2): boolean;
/** Ray blocked by a wall between source and ground sample, not beyond it. */
export declare function rayOccluded(from: Vec2, to: Vec2, blockers: readonly Polygon[]): boolean;
/** Soft penumbra from 3 slightly displaced rays; no round opaque boundary. */
export declare function lightAt(light: SceneLight, world: Vec2): number;
export interface LightTextureData {
    width: number;
    height: number;
    rgba: Uint8ClampedArray;
}
export declare function rasterizeLight(light: SceneLight, resolution?: number): LightTextureData;
/** Build once per source revision. Identity covers occluders and intensity. */
export declare function lightFingerprint(light: SceneLight): string;
