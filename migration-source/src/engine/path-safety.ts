import {unproject, type Vec2} from './geometry.js';

/** Build 26's protected village route geometry. Collision is authoritative.
 * This is a reference implementation used to compare the new TypeScript
 * domain with the still-live JS gameplay, not yet wired into the renderer.
 */
export type GridPoint = readonly [number, number];
export type Route = readonly [GridPoint, GridPoint];
export const VILLAGE_ROAD_SEGMENTS: readonly Route[] = [
  [[14, 6.8], [14, 19.9]], [[14, 22.1], [14, 27.1]],
  [[7.2, 13.5], [23.8, 13.5]],
  [[12.3, 13.5], [12.1, 17.6]], [[17.8, 13.5], [19.1, 18.1]],
  [[12.9, 13.5], [13.0, 11.1]], [[17.8, 13.5], [18.1, 11.1]],
  [[14, 23.5], [10, 24.3]],
];
function segmentDistance(u:number,v:number,[a,b]:Route): number {
  const dx=b[0]-a[0],dy=b[1]-a[1];
  const t=Math.max(0,Math.min(1,((u-a[0])*dx+(v-a[1])*dy)/(dx*dx+dy*dy||1)));
  return Math.hypot(u-a[0]-t*dx,v-a[1]-t*dy);
}
export function isRoadCorridorGrid(u:number,v:number):boolean {
  if (!Number.isFinite(u)||!Number.isFinite(v)||u<5||u>27||v<5||v>28) return false;
  if (u>=13.45&&u<=14.55&&v>=19.9&&v<=22.2) return true;
  return VILLAGE_ROAD_SEGMENTS.some(route=>segmentDistance(u,v,route)<.92);
}
/** A street may be designated safe only if an actor can physically stand on it. */
export function isProtectedRoadAt(point:Vec2, canStand:(x:number,y:number)=>boolean):boolean {
  const uv=unproject({x:point.x,y:point.y});
  return isRoadCorridorGrid(uv.u,uv.v)&&canStand(point.x,point.y);
}
