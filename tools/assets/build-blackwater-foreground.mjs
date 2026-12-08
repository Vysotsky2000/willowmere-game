import {createCanvas,loadImage} from '@napi-rs/canvas';
import {createHash} from 'node:crypto';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
const [source,output]=process.argv.slice(2);
if(!source||!output)throw new Error('Provide the 1536x1024 Blackwater master and output directory.');
const bytes=await readFile(source);
if(createHash('sha256').update(bytes).digest('hex')!=='031c1ef938a765a444517057ccd18cdbdeec0c7a5ae46c2965ab7c737f4c44a9')
  throw new Error('Unexpected artwork: the contours belong to the approved unlit master.');
const {pieces,refOrigin:[ox,oy],refScale}=JSON.parse(await readFile(new URL('./blackwater-foreground-contours.json',import.meta.url)));
const art=await loadImage(bytes);
await mkdir(output,{recursive:true});
for(const {id,bounds:[x,y,w,h],paths,strokes=[]} of pieces){
  const c=createCanvas(w,h),g=c.getContext('2d');
  g.drawImage(art,x,y,w,h,0,0,w,h);
  const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'" viewBox="'+
    [(x-ox)*refScale,(y-oy)*refScale,w*refScale,h*refScale].join(' ')+'">'+paths.map(d=>'<path fill="white" d="'+d+'"/>').join('')+
    strokes.map(([d,w])=>'<path fill="none" stroke="white" stroke-width="'+w+'" d="'+d+'"/>').join('')+'</svg>';
  const mask=await loadImage(Buffer.from(svg));
  g.globalCompositeOperation='destination-in';g.drawImage(mask,0,0);
  const png=c.toBuffer('image/png').toString('base64');
  await writeFile(output+'/'+id+'.svg','<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'" viewBox="0 0 '+w+' '+h+'"><image width="'+w+'" height="'+h+'" href="data:image/png;base64,'+png+'"/></svg>\n');
}
