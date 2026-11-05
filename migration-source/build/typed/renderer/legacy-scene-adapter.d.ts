import type { SceneSnapshot } from './scene-data.js';
/** Pure adapter for the Build 26 WorldArt object registry. This does not mutate MQ. */
export interface LegacyMapObject {
    id?: string;
    kind: number;
    x: number;
    y: number;
    w: number;
    h: number;
    r?: readonly number[];
    property?: readonly [number, number];
    drawW?: number;
    drawH?: number;
    drawTop?: number;
    groundDepth?: number;
    footScreen?: readonly {
        x: number;
        y: number;
    }[];
}
export interface LegacyRasterAtlas {
    buildings: {
        width: number;
        height: number;
    };
    properties: {
        width: number;
        height: number;
    };
}
export declare function fromBuild26Objects(objects: readonly LegacyMapObject[], atlas: LegacyRasterAtlas, heightAt: (x: number, y: number) => number): SceneSnapshot;
