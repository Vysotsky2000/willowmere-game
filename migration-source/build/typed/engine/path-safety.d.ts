import { type Vec2 } from './geometry.js';
/** Build 26's protected village route geometry. Collision is authoritative.
 * This is a reference implementation used to compare the new TypeScript
 * domain with the still-live JS gameplay, not yet wired into the renderer.
 */
export type GridPoint = readonly [number, number];
export type Route = readonly [GridPoint, GridPoint];
export declare const VILLAGE_ROAD_SEGMENTS: readonly Route[];
export declare function isRoadCorridorGrid(u: number, v: number): boolean;
/** A street may be designated safe only if an actor can physically stand on it. */
export declare function isProtectedRoadAt(point: Vec2, canStand: (x: number, y: number) => boolean): boolean;
