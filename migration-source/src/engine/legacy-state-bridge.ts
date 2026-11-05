import type {Vec2} from './geometry.js';
import {heightAt} from './navigation.js';
import type {SpriteSheetFrame} from '../renderer/scene-data.js';

/** Read-only boundary between Build 26's save-owning game and a preview renderer.
 * This never changes MQ.s or MQ.explore and never writes localStorage.
 */
export interface LegacyWorldOwner {
  s: {started?:boolean;worldVersion?:number;worldX:number;worldY:number};
  explore?:{facing?:string;moving?:boolean;walked?:number};
}
export type CardinalIsoFacing='ne'|'nw'|'se'|'sw';
/** Preserve direction at exact waypoints (zero motion), avoiding SE flicker. */
export function facingFromVector(dx:number,dy:number,previous:CardinalIsoFacing):CardinalIsoFacing{
  if(!Number.isFinite(dx)||!Number.isFinite(dy)||Math.hypot(dx,dy)<1e-6)return previous;
  return dy<0?(dx>=0?'ne':'nw'):(dx>=0?'se':'sw');
}
export interface LegacyHeroPose {
  feet:Vec2;
  spriteTopLeft:Vec2;
  depthY:number;
  facing:CardinalIsoFacing;
  moving:boolean;
  mirror:boolean;
  frame:SpriteSheetFrame;
}
const FACING=new Set(['ne','nw','se','sw']);
const WALK_SHEET={width:1983,height:793,columns:8,rows:2};
const AVATAR_SIZE={width:46,height:80};
export function captureLegacyHero(owner:LegacyWorldOwner):LegacyHeroPose|null{
  const {s,explore}=owner;
  if(!s?.started||s.worldVersion!==6)return null;
  if(!Number.isFinite(s.worldX)||!Number.isFinite(s.worldY))return null;
  const feet={x:s.worldX,y:s.worldY};
  const facing=FACING.has(explore?.facing??'') ? explore!.facing as CardinalIsoFacing : 'se';
  const walked=Math.max(0,Number.isFinite(explore?.walked)?explore!.walked!:0);
  const moving=!!explore?.moving;
  const col=moving ? Math.floor(walked/7)%WALK_SHEET.columns : 0;
  const row=(facing==='ne'||facing==='nw')?1:0;
  const x=Math.floor(col*WALK_SHEET.width/WALK_SHEET.columns);
  const x1=Math.floor((col+1)*WALK_SHEET.width/WALK_SHEET.columns);
  const y=Math.floor(row*WALK_SHEET.height/WALK_SHEET.rows);
  const y1=Math.floor((row+1)*WALK_SHEET.height/WALK_SHEET.rows);
  return {
    feet,
    spriteTopLeft:{x:feet.x-AVATAR_SIZE.width/2,y:feet.y-heightAt(feet)-AVATAR_SIZE.height},
    depthY:feet.y,facing,moving,mirror:facing==='nw'||facing==='sw',
    frame:{x,y,width:x1-x,height:y1-y}
  };
}
