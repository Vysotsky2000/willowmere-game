// World coordinates are half the source painting's resolution, like the yard.
export const stallOpenings = [[265, 305], [380, 424], [497, 539]];
export const stableRoom = {
  width: 768, height: 512, image: 'interior-art/scene-raster.json', lanes: [],
  clearings: [[
    [85, 210], [92, 206], [274, 206], [279, 211], [292, 211], [296, 206],
    [474, 206], [477, 211], [492, 211], [496, 206], [676, 206], [686, 210],
    [700, 267], [721, 337], [750, 423], [752, 465], [622, 465],
    [611, 470], [551, 500], [520, 503], [248, 503], [220, 495],
    [156, 471], [143, 466], [15, 466], [15, 423], [38, 344], [62, 263]
  ]]
};
export const roomForeground = [
  { asset: 'inner-west-stall', x: 89, y: 103, w: 207, h: 110,
    base: [[94, 204], [274, 204], [282, 208], [285, 208]], thickness: 1.5 },
  { asset: 'inner-middle-stall', x: 280, y: 103, w: 200, h: 110,
    base: [[285, 208], [291, 208], [295, 204], [474, 204]], thickness: 1.5 },
  { asset: 'inner-east-stall', x: 474, y: 103, w: 206, h: 110,
    base: [[478, 208], [491, 208], [495, 204], [674, 204]], thickness: 1.5 },
  { asset: 'inner-left-door', x: 135, y: 415, w: 92, h: 101,
    base: [[146, 540], [217, 493], [223, 491]], thickness: 2.5 },
  { asset: 'inner-right-door', x: 532, y: 415, w: 90, h: 101,
    base: [[536, 491], [543, 494], [614, 541]], thickness: 2.5 }
];
export function openingAt(x) {
  return stallOpenings.findIndex(([west, east]) => x >= west && x <= east);
}
export function returnToYard(opening) {
  const [west, east] = stallOpenings[opening] || stallOpenings[0];
  return { x: Math.round((west + east) / 2), y: 195, face: 'down' };
}
export const roomSpawn = { x: 382, y: 439, face: 'up' };
export function atRoomExit(x, y) {
  return x >= 237 && x <= 524 && y >= 475;
}
