/**
 * Loss-minimising import from the single-file Willowmere build.
 * Preserves script/style order and original JS/CSS bytes, except replacing image data URIs.
 * This is intentionally a mechanical transform, not a semantic rewrite.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const input = process.argv[2];
if (!input) throw Error('Usage: node scripts/import-legacy.mjs reference/source.html');
const projectRoot = process.cwd();
let source = fs.readFileSync(input, 'utf8');
const originalSource = source;
const matchPattern = /<\/?(?:script|style)\b[^>]*>/gi;
const codePattern = /<(script|style)\b([^>]*)>([\s\S]*?)<\/\1\s*>/gi;
let scriptCount = 0, styleCount = 0;
const assets = new Map();
const imageRegex = /data:image\/(webp|png|jpeg);base64,([a-zA-Z0-9+/=]+)/g;
const manifest = {source: path.basename(input), sourceHash: crypto.createHash('sha256').update(source).digest('hex'), units: [], assets: [], externalAssets: []};
function importEmbeddedAssets(text, from) {
  return text.replace(imageRegex, (_full, ext, b64) => {
    const bytes = Buffer.from(b64, 'base64');
    const hash = crypto.createHash('sha256').update(bytes).digest('hex');
    const extension = ext === 'jpeg' ? 'jpg' : ext;
    const file = `asset-${hash.slice(0, 16)}.${extension}`;
    if (!assets.has(hash)) {
      fs.writeFileSync(path.join(projectRoot, 'public/assets', file), bytes);
      assets.set(hash, file);
      manifest.assets.push({file, sha256: hash, bytes: bytes.length});
    }
    // CSS URL resolution is relative to the separate stylesheet; JS Image src is relative to document URL.
    return `${from === 'style' ? '../' : './'}assets/${file}`;
  });
}
source = source.replace(codePattern, (match, tag, attrs, code) => {
  if (tag.toLowerCase() === 'script') {
    const i = scriptCount++;
    const file = String(i).padStart(2, '0') + '-' + [
      'bootstrap','quests','combat','jobs','raster-base','world-painter','dialogue-art',
      'world-assets','terrain-weather','lighting-collision','exploration','battle-art',
      'swimming','controls-debug'
    ][i] + '.js';
    const transformed = importEmbeddedAssets(code, 'script');
    fs.writeFileSync(path.join(projectRoot, 'src/legacy', file), transformed);
    fs.writeFileSync(path.join(projectRoot, 'public/legacy', file), transformed);
    manifest.units.push({type:'script',order:i,file, sha256:crypto.createHash('sha256').update(code).digest('hex'),bytes:Buffer.byteLength(code)});
    return `<script src="./legacy/${file}"></script>`;
  }
  const i = styleCount++;
  const file = String(i).padStart(2, '0') + '-' + [
    'foundation','overworld-ui','dialogue','mobile-battle','painted-battle'
  ][i] + '.css';
  const transformed = importEmbeddedAssets(code, 'style');
  fs.writeFileSync(path.join(projectRoot, 'src/styles', file), transformed);
  fs.writeFileSync(path.join(projectRoot, 'public/styles', file), transformed);
  manifest.units.push({type:'style',order:i,file, sha256:crypto.createHash('sha256').update(code).digest('hex'),bytes:Buffer.byteLength(code)});
  return `<link rel="stylesheet" href="./styles/${file}">`;
});
// Build 26 references separate, illumination-neutral sprite atlases and streetlamp art.
// Keep those bytes intact, and record that the modular build retains them.
for (const rel of [...new Set([...originalSource.matchAll(/assets\/([a-zA-Z0-9._-]+\.(?:webp|png|jpeg|jpg))/g)].map(m=>m[1]))]) {
  const file = path.join(projectRoot, 'public/assets', rel);
  if (!fs.existsSync(file)) throw Error('Missing Build 26 external asset: '+file);
  const bytes = fs.readFileSync(file);
  manifest.externalAssets.push({file:rel, sha256:crypto.createHash('sha256').update(bytes).digest('hex'), bytes:bytes.length});
}
fs.writeFileSync(path.join(projectRoot, 'index.html'), source);
fs.writeFileSync(path.join(projectRoot, 'migration-manifest.json'), JSON.stringify(manifest,null,2));
console.log(JSON.stringify({scripts:scriptCount,styles:styleCount,images:assets.size,htmlBytes:Buffer.byteLength(source),assetsBytes:manifest.assets.reduce((a,b)=>a+b.bytes,0)},null,2));
if (scriptCount !== 14 || styleCount !== 5) throw Error('Unexpected input module count; refusing to accept import');
