/** Stable projection constants verified against Willowmere Build 26. */
export declare const GRID: Readonly<{
    tileWidth: 96;
    tileHeight: 48;
    originX: 1500;
    originY: 220;
}>;
export type Vec2 = Readonly<{
    x: number;
    y: number;
}>;
export type GridPosition = Readonly<{
    u: number;
    v: number;
}>;
export declare function project({ u, v }: GridPosition): Vec2;
export declare function unproject({ x, y }: Vec2): GridPosition;
export type Polygon = readonly Vec2[];
export declare function distanceToSegment(p: Vec2, a: Vec2, b: Vec2): number;
export declare function containsPoint(poly: Polygon, p: Vec2): boolean;
