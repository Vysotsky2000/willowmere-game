import type { Polygon, Vec2 } from '../engine/geometry.js';
/** Renderer-independent world representation to support a staged Canvas → Pixi migration. */
export interface VisualEntity {
    id: string;
    texture: string;
    anchor: Vec2;
    depthY: number;
    footprint?: Polygon;
    masksActor?: boolean;
}
export interface PointLight {
    id: string;
    origin: Vec2;
    color: number;
    radius: number;
    intensity: number;
    occluderIds: readonly string[];
}
export interface WorldRenderer {
    initialize(host: HTMLElement): Promise<void>;
    setEntities(entities: readonly VisualEntity[]): void;
    setLights(lights: readonly PointLight[]): void;
    render(timeMs: number, camera: Vec2): void;
    resize(width: number, height: number, resolution: number): void;
    destroy(): void;
}
