import { type Vec2 } from './geometry.js';
/** A read-only raster of Build 26's collision, sampled at quarter iso-cell pitch.
 * The live game is unaffected; this is a testable *preview controller*, not
 * permission to rewrite the game's encounter or movement state.
 */
export interface NavigationRaster {
    version: number;
    step: number;
    width: number;
    height: number;
    walkable: string;
    safeRoad: string;
}
export type GridCell = Readonly<{
    x: number;
    y: number;
}>;
export interface NavigationData {
    step: number;
    width: number;
    height: number;
    walkable: Uint8Array;
    safeRoad: Uint8Array;
}
export declare function decodeRaster(src: NavigationRaster): NavigationData;
export declare const worldToCell: (point: Vec2, nav: NavigationData) => GridCell;
export declare const cellToWorld: (point: GridCell, nav: NavigationData) => Vec2;
export declare function walkable(nav: NavigationData, p: GridCell): boolean;
export declare function roadSafe(nav: NavigationData, p: GridCell): boolean;
/** Correctly snap clicks on a roof/wall back onto a physically standable point. */
export declare function nearestStandable(nav: NavigationData, p: GridCell, radius?: number): GridCell | null;
/** Check a straight segment in the quarter-cell Build26 collision raster.
 * Sampling at 1/8 of a grid cell prevents a smoothed path from stepping
 * through a wall, a bridge rail or the river. At diagonal grid transitions
 * BOTH adjacent cells must also be free, just as in A* itself.
 */
export declare function canTraverseSegment(nav: NavigationData, a: GridCell, b: GridCell, stayOnRoad?: boolean): boolean;
/** Remove short raster zigzags without cutting through architecture or water.
 * Preserve the original paved-road preference: a run of safe-road cells can
 * only be simplified along other safe-road cells. Keep short segments (10
 * quarter cells maximum) so village turns and landmarks remain legible.
 */
export declare function smoothRoute(nav: NavigationData, path: readonly GridCell[], maxSpan?: number): GridCell[];
/** A* routing uses real Build26 collision; diagonal corner-cutting is forbidden.
 * Safe paved routes have a small preference but do not allow cutting through a wall.
 */
export declare function findRoute(nav: NavigationData, start: GridCell, destination: GridCell): GridCell[];
export declare function heightAt(point: Vec2): number;
