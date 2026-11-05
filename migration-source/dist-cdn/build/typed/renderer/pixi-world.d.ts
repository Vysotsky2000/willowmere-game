import type { Vec2 } from '../engine/geometry.js';
import type { SceneSnapshot, SceneLight } from './scene-data.js';
/** Minimal structural binding so this module type-checks without downloading npm packages.
 * Pass the actual PixiJS v8 namespace from pixi-preview.ts after `npm install`.
 * The live game never imports this module.  This adapter is preview-only.
 */
type PixiObj = any;
export interface PixiFacade {
    Application: new () => PixiObj;
    Container: new () => PixiObj;
    Sprite: new (texture: PixiObj) => PixiObj;
    Texture: new (opts: {
        source: PixiObj;
        frame: PixiObj;
    }) => PixiObj;
    Rectangle: new (x: number, y: number, w: number, h: number) => PixiObj;
    Assets: {
        load(url: string): Promise<PixiObj>;
    };
}
/** GPU scene container; keeps lighting below architecture and actors depth-sorted.
 * Unlike Build 25 it NEVER allocates a 3000×1900 architecture cache.
 * Dynamic game logic stays in the original Build 26 code until parity passes.
 */
export declare class PixiWorldPreview {
    private readonly pixi;
    private app;
    private terrain;
    private water;
    private lightLayer;
    private bridge;
    private objects;
    private foreground;
    private initialized;
    private generation;
    private snapshot;
    private images;
    private sprites;
    private mirrored;
    private actorFrameCache;
    private animations;
    private cachedLights;
    private actorShadow;
    private shadowTexture;
    constructor(pixi: PixiFacade);
    initialize(host: HTMLElement, width?: number, height?: number): Promise<void>;
    /** Returns a resolved promise only after textures are decoded and sprites exist. */
    setSnapshot(snapshot: SceneSnapshot, options?: {
        signal?: AbortSignal;
        onProgress?: (loaded: number, total: number) => void;
    }): Promise<void>;
    /** One tiny reusable contact shadow; no expensive scene-sized shadow canvas.
     * It shares the actor's world-space feet and is depth-sorted below the actor
     * but above the bridge deck, so it cannot appear as a floating ground halo.
     */
    private prepareActorShadow;
    /** Static occluded light sprites are generated only when scene lights change.
     * Light textures are small (96x96), with meaningful alpha and real footprint
     * blockers, and rendered below architecture. No full-world filtered canvas.
     */
    private prepareLights;
    private installLights;
    /** Can update lights without touching the object or actor layer. */
    setLights(lights: readonly SceneLight[]): void;
    /** Change a preview actor's walk-cycle frame without decoding another image.
     * Both frame and mirror are derived from a READ-ONLY Build 26 state capture.
     * No save, movement or combat state is ever written by the renderer.
     */
    setSpriteAtlasFrame(id: string, frame: {
        x: number;
        y: number;
        width: number;
        height: number;
    }, mirror?: boolean): boolean;
    /** Update a preview-only actor. Never touches Build26's save or gameplay state. */
    moveSprite(id: string, topLeft: Vec2, depthY: number): boolean;
    render(time: number, camera: Vec2): void;
    resize(width: number, height: number): void;
    get spriteCount(): number;
    destroy(): void;
}
export {};
