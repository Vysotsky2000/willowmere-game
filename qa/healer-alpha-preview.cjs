#!/usr/bin/env node
/* Repeatable transparency and 393×852 visual inspection for Alden's cottage.
 * A rendered file is evidence to inspect, not a substitute for Android QA. */
const fs=require('node:fs'),path=require('node:path');
const {createCanvas,loadImage,Path2D}=require('@napi-rs/canvas');
globalThis.Path2D=Path2D;
const root=path.resolve(__dirname,'..'),out=process.argv[2]||'/tmp/willowmere-healer-alpha';
const layout=require('../indoor-layouts.js').healer;
const {create,draw}=require('../healer/foreground-alpha.js');
fs.mkdirSync(out,{recursive:true});
const write=(c,name)=>fs.writeFileSync(path.join(out,name),c.toBuffer('image/png'));
function checker(g,w,h){for(let y=0;y<h;y+=14)for(let x=0;x<w;x+=14){g.fillStyle=(x/14+y/14)%2?'#b6bbcb':'#f8f5ef';g.fillRect(x,y,14,14);}}
async function main(){
 const image=await loadImage(path.join(root,'healer/healer-house-v1.webp'));
 // Match the actual fallback atlas selected by healer/index.html, not a
 // similar but outdated alternate walking sheet.
 const hero=await loadImage(path.join(root,'assets/hero-walk-painterly-v1.webp'));
 const layers=create(image,layout.cutouts,createCanvas);
 const cv=createCanvas(1122,1402),ctx=cv.getContext('2d');
 ctx.drawImage(image,0,0);write(cv,'original-room.png');
 for(const part of layers){
  const c=createCanvas(part.canvas.width,part.canvas.height),g=c.getContext('2d');
  checker(g,c.width,c.height);g.drawImage(part.canvas,0,0);
  write(c,'checkerboard-'+part.id+'.png');
 }
 // Movement cannot be inferred from a still image; these are explicit depth
 // samples across each object with three independent animation poses.
 let total=0;
 for(const part of layers){
  const id=part.id,b=part.bbox,m=(b.left+b.right)/2;
  const positions=[
   [m,part.depth-26],[m,part.depth+28],
   [b.left-32,part.depth-10],[b.right+32,part.depth-10]
  ];
  for(let p=0;p<positions.length;p++){
   const [hx,hy]=positions[p];
   for(const frame of [0,1,2]){
    const c=createCanvas(393,852),g=c.getContext('2d'),zoom=.84;
    const halfW=393/(zoom*2),halfH=852/(zoom*2);
    const cx=Math.max(halfW,Math.min(1122-halfW,hx)),cy=Math.max(halfH,Math.min(1402-halfH,hy-50));
    g.fillStyle='#080d12';g.fillRect(0,0,393,852);
    g.translate(196.5-cx*zoom,426-cy*zoom);g.scale(zoom,zoom);
    g.drawImage(image,0,0);
    const sw=hero.width/4,sh=hero.height/3,w=290*sw/sh;
    g.drawImage(hero,frame*sw,2*sh,sw,sh,hx-w/2,hy-290,w,290);
    draw(g,layers,{x:hx,y:hy},290,257);
    write(c,'hero-'+id+'-'+p+'-frame-'+frame+'.png');total++;
   }
  }
 }
 // Capture the exact player-stands-on-fireplace regression from an Android
 // screenshot both with and without the correctly isolated wall. The legacy
 // comparison is a controlled reproduction, not a newly edited asset.
 const fixedIds=new Set(['hearth-alcove-stone-wall','hearth-alcove-cap-beam']);
 const oldLayers=layers.filter(part=>!fixedIds.has(part.id));
 for(const [name,hx,hy] of [
  ['reported',286,621],['beside-right',442,665],
  ['above',260,520],['below',330,815],['boundary',338,750]
 ])for(const frame of [0,1,2])for(const version of ['before','after']){
  const c=createCanvas(393,852),g=c.getContext('2d'),zoom=.84;
  const halfW=393/(zoom*2),halfH=852/(zoom*2);
  const cx=Math.max(halfW,Math.min(1122-halfW,hx)),cy=Math.max(halfH,Math.min(1402-halfH,hy));
  g.fillStyle='#080d12';g.fillRect(0,0,393,852);
  g.translate(196.5-cx*zoom,426-cy*zoom);g.scale(zoom,zoom);
  g.drawImage(image,0,0);
  const sw=hero.width/4,sh=hero.height/3,w=290*sw/sh;
  g.drawImage(hero,frame*sw,sh,sw,sh,hx-w/2,hy-290,w,290);
  draw(g,version==='before'?oldLayers:layers,{x:hx,y:hy},290,257);
  write(c,'regression-'+name+'-'+version+'-frame-'+frame+'.png');
 }
 console.log('Generated '+layers.length+' alpha checkerboards, '+total+' mobile object previews, and 30 regression comparisons at '+out);
}
main().catch(e=>{console.error(e);process.exitCode=1;});
