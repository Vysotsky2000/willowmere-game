// Grade the painted RGB once per decoded image. The alpha channel is never changed.
export const nightGrades = Object.freeze({
  stable: Object.freeze([.30, .16]),
  inside: Object.freeze([.36, .10]),
  forest: Object.freeze([.73, .115])
});
const clamp = n => Math.max(0, Math.min(1, n));
const smooth = n => n * n * (3 - 2 * n);
const stableLights = {
  stable: [[194, 126, 77, 104], [328, 124, 79, 107], [448, 124, 76, 104], [580, 124, 80, 107]],
  inside: [[395, 68, 148, 179], [380, 493, 124, 63]]
};

export function stableLight(scene, x, y) {
  let light = 0;
  for (const [lx, ly, rx, ry] of stableLights[scene] ?? []) {
    const distance = ((x - lx) / rx) ** 2 + ((y - ly) / ry) ** 2;
    const weight = Math.max(0, 1 - distance);
    light = Math.max(light, weight * weight);
  }
  return light;
}

export function gradePixels(pixels, [shade, cool], layout = null) {
  const shadedStable = !!(layout && stableLights[layout.scene]);
  for (let p = 0; p < pixels.length; p += 4) {
    if (!pixels[p + 3]) continue;
    const r = pixels[p], g = pixels[p + 1], b = pixels[p + 2];
    const luma = (54 * r + 183 * g + 19 * b) / 256;
    const amber = clamp((r - b - 18) / 105);
    const warmLight = smooth(clamp((luma - 102) / 115)) * amber;
    let light = Math.max(warmLight, .38 * smooth(clamp((luma - 120) / 128)));
    let base = shade + (1 - shade) * light;
    if (shadedStable) {
      const index = p / 4;
      const x = layout.x + ((index % layout.width) + .5) * layout.w / layout.width;
      const y = layout.y + (Math.floor(index / layout.width) + .5) * layout.h / layout.height;
      const pool = stableLight(layout.scene, x, y);
      const ambient = shade + .42 * pool;
      light *= .16 + .84 * pool;
      base = ambient + (1 - ambient) * light;
    }
    const shadow = cool * (1 - light);
    pixels[p] = r * base * (1 - shadow);
    pixels[p + 1] = g * base * (1 - shadow * .35);
    pixels[p + 2] = b * base * (1 + shadow * .3);
  }
  return pixels;
}

export function nightCanvas(image, palette, layout = null) {
  const canvas = document.createElement('canvas');
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(image, 0, 0);
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const metrics = layout && {...layout, width:canvas.width, height:canvas.height};
  gradePixels(pixels.data, palette, metrics);
  ctx.putImageData(pixels, 0, 0);
  return canvas;
}

export function paintStableTorch(ctx, hero, mounted, scale=1) {
  const x = hero.x + (hero.face === 'left' ? -8 : 8)*scale, y = hero.y - (mounted ? 41 : 27*scale);
  const glow = ctx.createRadialGradient(x, y, 3, x, y, 95);
  glow.addColorStop(0, 'rgba(255,171,76,.20)');
  glow.addColorStop(.48, 'rgba(226,143,57,.10)');
  glow.addColorStop(1, 'rgba(210,117,40,0)');
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.fillStyle = glow;
  ctx.fillRect(x - 95, y - 95, 190, 190);
  ctx.restore();
}
