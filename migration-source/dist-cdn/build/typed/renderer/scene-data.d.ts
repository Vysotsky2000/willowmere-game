import type { Polygon, Vec2 } from '../engine/geometry.js';
/** The GPU scene speaks world pixel coordinates, never UI/CSS pixels. */
export type SpriteLayer = 'terrain' | 'water' | 'bridge' | 'scenery' | 'actor' | 'overlay';
export interface SpriteSheetFrame {
    x: number;
    y: number;
    width: number;
    height: number;
}
export interface SceneSprite {
    id: string;
    url: string;
    worldPosition: Vec2;
    size: Vec2;
    depthY: number;
    layer: SpriteLayer;
    frame?: SpriteSheetFrame;
    /** Animated rivers are GPU sprites with a small predecoded frame bank. */
    frames?: readonly string[];
    frameDurationMs?: number;
    footprint?: Polygon;
}
export interface SceneLight {
    id: string;
    position: Vec2;
    radius: number;
    intensity: number;
    color: number;
    /** Optional outward direction for a doorway/window light; world-space pixels. */
    direction?: Vec2;
    /** Cone half-angle in degrees; soft edges avoid hard wedge-shaped light patches. */
    coneHalfAngle?: number;
    /** World-space blocker polygons. More advanced masking can use these later. */
    occluders?: readonly Polygon[];
}
export interface SceneSnapshot {
    sprites: readonly SceneSprite[];
    lights: readonly SceneLight[];
}
export declare function validateSceneSnapshot(snapshot: SceneSnapshot): string[];
