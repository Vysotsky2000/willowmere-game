#!/usr/bin/env node
// Willowmere's foreground-art gate. New or modified artwork MUST be explicitly
// classified; only verified alpha silhouettes may be used as foreground.
// The legacy SHA-256 inventory avoids rewriting original historical artwork.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {readSceneRaster} from './read-scene-raster.mjs';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const extensions=new Set(['.png','.webp','.jpg','.jpeg','.svg','.gif','.avif']);
const ignored=new Set(['.git','node_modules','migration-source','dist','qa','tests','tools']);
const checksum=buf=>crypto.createHash('sha256').update(buf).digest('hex');
const loadCanvas=()=>createRequire(import.meta.url)('@napi-rs/canvas');

export function findArtwork(directory=root,prefix=''){
  const result=[];
  for(const entry of fs.readdirSync(directory,{withFileTypes:true})){
    if(!prefix&&ignored.has(entry.name))continue;
    const name=prefix?`${prefix}/${entry.name}`:entry.name;
    if(entry.isDirectory())result.push(...findArtwork(path.join(directory,entry.name),name));
    else if(entry.isFile()&&(extensions.has(path.extname(name).toLowerCase())||/\/(?:scene|warden)-raster\.json$/.test(name)))result.push(name);
  }
  return result.sort();
}

export function inspectPixels({data,width,height},kind='prop'){
  const errors=[];
  if(width<8||height<8||data.length!==width*height*4)return {errors:['invalid or too-small RGBA image']};
  const alpha=(x,y)=>data[(y*width+x)*4+3];
  let minX=width,minY=height,maxX=-1,maxY=-1,visible=0;
  for(let y=0;y<height;y++)for(let x=0;x<width;x++)if(alpha(x,y)>24){
    minX=Math.min(minX,x);minY=Math.min(minY,y);maxX=Math.max(maxX,x);maxY=Math.max(maxY,y);visible++;
  }
  if(!visible)return {errors:['asset has no visible pixels']};
  if(minX<2||minY<2||maxX>=width-2||maxY>=height-2){
    errors.push('cutout touches the image border: leave at least two transparent pixels on every side');
  }
  const bw=maxX-minX+1,bh=maxY-minY+1;
  // Transparent padding around an *opaque rectangle* is not a genuine cutout.
  const cornerWidth=Math.max(1,Math.floor(bw*.13)),cornerHeight=Math.max(1,Math.floor(bh*.13));
  const corners=[[minX,minY],[maxX-cornerWidth+1,minY],[minX,maxY-cornerHeight+1],[maxX-cornerWidth+1,maxY-cornerHeight+1]];
  const cornerCoverage=corners.map(([sx,sy])=>{
    let filled=0;
    for(let y=sy;y<sy+cornerHeight;y++)for(let x=sx;x<sx+cornerWidth;x++)if(alpha(x,y)>24)filled++;
    return filled/(cornerWidth*cornerHeight);
  });
  if(visible/(bw*bh)>.91&&cornerCoverage.every(v=>v>.75)){
    errors.push('near-rectangular opaque silhouette: likely a pasted-on background or floor crop');
  }
  // Conservative warning-level semantic cue, promoted to a failure for houses:
  // a wide saturated-green shelf at the very bottom usually belongs to the
  // landscape rather than the building. Brown floors still require review.
  if(kind==='building'){
    let bottomVisible=0,green=0;
    const greenColumns=new Set();
    for(let y=Math.max(minY,maxY-Math.ceil(bh*.15));y<=maxY;y++)for(let x=minX;x<=maxX;x++){
      const i=(y*width+x)*4;
      if(data[i+3]<=24)continue;
      bottomVisible++;
      const r=data[i],g=data[i+1],b=data[i+2];
      if(g>65&&g>r*1.30&&g>b*1.08){green++;greenColumns.add(x);}
    }
    if(bottomVisible&&green/bottomVisible>.27&&greenColumns.size/bw>.45){
      errors.push('wide grassy-green shelf along building base: separate landscape from house');
    }
  }
  return {errors,bounds:{minX,minY,maxX,maxY},visible,cornerCoverage};
}

export function inventoryDecision(file,hash,baseline,registered){
  if(registered)return 'review';
  if(baseline.get(file)===hash)return 'legacy';
  return 'missing';
}

function loadBaseline(){
  const text=fs.readFileSync(path.join(root,'assets/CUTOUT_BASELINE.txt'),'utf8');
  const result=new Map();
  for(const line of text.split(/\r?\n/)){
    if(!line.trim()||line.trim().startsWith('#'))continue;
    const match=line.match(/^([a-f0-9]{64})\s{2,}(.+)$/);
    if(!match)throw new Error(`Malformed legacy baseline row: ${line}`);
    if(result.has(match[2]))throw new Error(`Duplicate legacy baseline: ${match[2]}`);
    result.set(match[2],match[1]);
  }
  return result;
}

function reviewError(entry){
  if(!['cutout','scene'].includes(entry.role))return 'role must be cutout or scene';
  if(!entry.usage||entry.usage.trim().length<8)return 'describe the intended layer/usage';
  if(entry.role==='scene')return entry.reason?.trim().length>=20?null:'scene requires a reason it includes background/floor';
  if(!['building','character','prop'].includes(entry.kind))return 'cutout kind must be building, character or prop';
  if(entry.review?.checkerboard!==true||entry.review?.noTerrain!==true||entry.review?.notes?.trim().length<20){
    return 'cutout requires documented checkerboard inspection and explicit no-terrain visual review';
  }
  return null;
}

async function main(){
  const audit=process.argv.includes('--render');
  const baseline=loadBaseline();
  const manifest=JSON.parse(fs.readFileSync(path.join(root,'assets/cutout-review.json'),'utf8'));
  if(manifest.version!==1||!Array.isArray(manifest.assets))throw new Error('Invalid cutout-review manifest');
  const registered=new Map(),errors=[];
  for(const entry of manifest.assets){
    if(typeof entry.path!=='string'||registered.has(entry.path)){errors.push(`Invalid or duplicate review path: ${entry.path}`);continue;}
    registered.set(entry.path,entry);
    const issue=reviewError(entry);
    if(issue)errors.push(`${entry.path}: ${issue}`);
  }
  const images=findArtwork(),reviewed=[];
  for(const file of images){
    const decision=inventoryDecision(file,checksum(fs.readFileSync(path.join(root,file))),baseline,registered.has(file));
    if(decision==='legacy')continue;
    if(decision==='missing'){errors.push(`${file}: new/modified image is not in assets/cutout-review.json`);continue;}
    const entry=registered.get(file);
    if(entry.role!=='cutout'){
      if(/\/(?:scene|warden)-raster\.json$/.test(file))try{
        const img=await loadCanvas().loadImage(readSceneRaster(path.join(root,file)));
        const meta=JSON.parse(fs.readFileSync(path.join(root,file),'utf8'));
        if(img.width!==meta.width||img.height!==meta.height)throw Error('wrong scene dimensions');
      }catch(e){errors.push(file+': invalid scene transport ('+e.message+')');}
      continue;
    }
    if(['.jpg','.jpeg'].includes(path.extname(file).toLowerCase())){errors.push(`${file}: JPEG cannot hold a transparent cutout`);continue;}
    try{
      const {createCanvas,loadImage}=loadCanvas();
      // Our Bitbucket text-only image transport wraps a real PNG/WebP raster
      // in a tiny SVG <image> element. Skia's SVG loader can report its size
      // but rasterize the data URI as all-transparent; inspect the embedded
      // actual image bytes instead so this gate cannot accidentally pass it.
      let imageInput=path.join(root,file);
      if(/\/(?:scene|warden)-raster\.json$/.test(file))imageInput=readSceneRaster(imageInput);
      if(file.toLowerCase().endsWith('.svg')){
        const xml=fs.readFileSync(imageInput,'utf8');
        const embedded=xml.match(/<image\b[^>]*\bhref="data:image\/(?:png|webp);base64,([A-Za-z0-9+/=]+)"/);
        if(embedded)imageInput=Buffer.from(embedded[1],'base64');
      }
      const img=await loadImage(imageInput);
      const canvas=createCanvas(img.width,img.height),ctx=canvas.getContext('2d');
      ctx.drawImage(img,0,0);
      const pixels=ctx.getImageData(0,0,img.width,img.height);
      const result=inspectPixels(pixels,entry.kind);
      for(const issue of result.errors)errors.push(`${file}: ${issue}`);
      reviewed.push({file,img,result});
    }catch(e){errors.push(`${file}: could not decode image (${e.message})`);}
  }
  for(const file of registered.keys())if(!images.includes(file))errors.push(`${file}: registered file not found`);
  if(audit){
    const {createCanvas}=loadCanvas();
    const cols=3,cellW=320,cellH=310,rows=Math.max(1,Math.ceil(reviewed.length/cols));
    const page=createCanvas(cols*cellW,rows*cellH),g=page.getContext('2d');
    g.fillStyle='#111723';g.fillRect(0,0,page.width,page.height);
    for(let i=0;i<reviewed.length;i++){
      const {img,file}=reviewed[i],left=(i%cols)*cellW,top=Math.floor(i/cols)*cellH;
      for(let y=0;y<256;y+=16)for(let x=0;x<288;x+=16){
        g.fillStyle=(x/16+y/16)%2?'#cacbd0':'#f2f2f5';g.fillRect(left+16+x,top+28+y,16,16);
      }
      const scale=Math.min(288/img.width,256/img.height);
      g.drawImage(img,left+16+(288-img.width*scale)/2,top+28+(256-img.height*scale)/2,img.width*scale,img.height*scale);
      g.fillStyle='#fff1d1';g.font='14px Arial';g.fillText(file.slice(-43),left+14,top+18);
    }
    if(!reviewed.length){g.fillStyle='#fff1d1';g.font='22px Arial';g.fillText('No post-baseline cutouts to review yet',20,70);}
    const out='/tmp/willowmere-qa/new-asset-cutouts.png';
    fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,page.toBuffer('image/png'));
    console.log(`Checkerboard contact sheet: ${out}`);
  }
  for(const issue of errors)console.error(`FAIL ${issue}`);
  console.log(`Asset gate: ${images.length} images inventoried; ${reviewed.length} new cutouts; ${errors.length} problems`);
  if(errors.length)process.exitCode=1;
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  main().catch(e=>{console.error(e);process.exitCode=1;});
}
