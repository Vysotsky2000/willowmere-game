#!/usr/bin/env node
// Binary-safe image envelope for source-control connectors that accept text.
// The SVG remains a raster image, not vector-art reconstruction.
import fs from 'node:fs';
import path from 'node:path';

const [input,output,width,height]=process.argv.slice(2);
if(!input||!output||!/^\d+$/.test(width||'')||!/^\d+$/.test(height||'')){
  console.error('Usage: node tools/assets/embed-raster-svg.mjs input.webp output.svg WIDTH HEIGHT');
  process.exit(2);
}
const bytes=fs.readFileSync(input);
const mime=path.extname(input).toLowerCase()==='.png'?'image/png':'image/webp';
const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><image width="${width}" height="${height}" href="data:${mime};base64,${bytes.toString('base64')}" /></svg>\n`;
fs.writeFileSync(output,svg);
console.log(`Embedded ${bytes.length} bytes: ${output}`);
