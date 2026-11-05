import type {Polygon, Vec2} from '../engine/geometry.js';

/** The GPU scene speaks world pixel coordinates, never UI/CSS pixels. */
export type SpriteLayer = 'terrain' | 'water' | 'bridge' | 'scenery' | 'actor' | 'overlay';
export interface SpriteSheetFrame { x: number; y: number; width: number; height: number }
export interface SceneSprite {
  id: string;
  url: string;
  worldPosition: Vec2; // top-left including terrain height
  size: Vec2;          // on-screen pixels in the historic 2:1 projection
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
export function validateSceneSnapshot(snapshot: SceneSnapshot): string[] {
  const errors: string[] = [];
  const ids=new Set<string>();
  for(const item of snapshot.sprites){
    if(ids.has(item.id))errors.push('duplicate sprite '+item.id);
    ids.add(item.id);
    if(!/^\.\/assets\/|^\/assets\//.test(item.url))errors.push('invalid asset url '+item.url);
    if(![item.worldPosition.x,item.worldPosition.y,item.size.x,item.size.y,item.depthY].every(Number.isFinite))errors.push('non-finite sprite geometry '+item.id);
    if(item.size.x<=0||item.size.y<=0)errors.push('nonpositive sprite size '+item.id);
    if(item.frames && (!item.frames.length || item.frames.some(url=> !/^\.\/assets\/|^\/assets\//.test(url)) || !Number.isFinite(item.frameDurationMs) || (item.frameDurationMs??0)<50 || (item.frameDurationMs??0)>2000))errors.push('invalid animation '+item.id);
    if(item.frame&&([item.frame.x,item.frame.y].some(v=>!Number.isFinite(v)||v<0)||[item.frame.width,item.frame.height].some(v=>!Number.isFinite(v)||v<=0)))errors.push('invalid atlas frame '+item.id);
  }
  for(const item of snapshot.lights){
    if(!Number.isFinite(item.radius)||item.radius<=0||!Number.isFinite(item.intensity)||item.intensity<0||item.intensity>1||!Number.isFinite(item.position.x)||!Number.isFinite(item.position.y)||!Number.isInteger(item.color)||item.color<0||item.color>0xffffff)errors.push('invalid light '+item.id);
    if(item.direction && (!Number.isFinite(item.direction.x)||!Number.isFinite(item.direction.y)||Math.hypot(item.direction.x,item.direction.y)<1e-6))errors.push('invalid light direction '+item.id);
    if(item.coneHalfAngle!==undefined && (!item.direction||!Number.isFinite(item.coneHalfAngle)||item.coneHalfAngle<15||item.coneHalfAngle>170))errors.push('invalid light cone '+item.id);
    for(const polygon of item.occluders??[]){
      if(polygon.length<3||polygon.some(point=>!Number.isFinite(point.x)||!Number.isFinite(point.y)))errors.push('invalid light blocker '+item.id);
    }
  }
  return errors;
}
