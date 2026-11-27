// Grade the painted RGB once per decoded image. The alpha channel is never changed.
export const nightGrades = Object.freeze({
  stable: Object.freeze([.57, .14]),
  inside: Object.freeze([.66, .075]),
  forest: Object.freeze([.73, .115])
});
const clamp = n => Math.max(0, Math.min(1, n));
const smooth = n => n * n * (3 - 2 * n);

export function gradePixels(pixels, [shade, cool]) {
  for (let p = 0; p < pixels.length; p += 4) {
    if (!pixels[p + 3]) continue;
    const r = pixels[p], g = pixels[p + 1], b = pixels[p + 2];
    const luma = (54 * r + 183 * g + 19 * b) / 256;
    const amber = clamp((r - b - 18) / 105);
    const warmLight = smooth(clamp((luma - 102) / 115)) * amber;
    const light = Math.max(warmLight, .38 * smooth(clamp((luma - 120) / 128)));
    const base = shade + (1 - shade) * light;
    const shadow = cool * (1 - light);
    pixels[p] = r * base * (1 - shadow);
    pixels[p + 1] = g * base * (1 - shadow * .35);
    pixels[p + 2] = b * base * (1 + shadow * .3);
  }
  return pixels;
}

export function nightCanvas(image, palette) {
  const canvas = document.createElement('canvas');
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(image, 0, 0);
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
  gradePixels(pixels.data, palette);
  ctx.putImageData(pixels, 0, 0);
  return canvas;
}

export const torchFalloff = Object.freeze([
  [0, 0], [.23, .025], [.44, .19], [.66, .55], [.87, .8], [1, .87]
].map(Object.freeze));

export function shadeBeyondTorch(ctx, hero, mounted, camera, width, height, scale) {
  const x = hero.x + (hero.face === 'left' ? -8 : 8);
  const y = hero.y - (mounted ? 47 : 30);
  const shade = ctx.createRadialGradient(x, y, 10, x, y, 218);
  for (const [at, opacity] of torchFalloff) shade.addColorStop(at, 'rgba(2,7,16,' + opacity + ')');
  ctx.save();
  ctx.fillStyle = shade;
  ctx.fillRect(camera.x - width / (2 * scale), camera.y - height / (2 * scale), width / scale, height / scale);
  ctx.restore();
}
