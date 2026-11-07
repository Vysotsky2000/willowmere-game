// Local visual QA for hand-traced cottage foreground masks.
// Usage: node qa/cottage-occlusion-preview.mjs [output-directory]
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {createCanvas,loadImage}=require('@napi-rs/canvas');
const layout=require('../forest-cottage/cottage-geometry.js');
const geometry=require('../indoor-geometry.js').create(layout);
const destination=process.argv[2]||'/tmp/willowmere-cottage-mask';
fs.mkdirSync(destination,{recursive:true});
const xml=fs.readFileSync(new URL('../forest-cottage/cottage-room-v1.svg',import.meta.url),'utf8');
const encoded=xml.match(/data:image\/webp;base64,([A-Za-z0-9+/=]+)/)?.[1];
if(!encoded)throw Error('No embedded cottage painting');
const room=await loadImage(Buffer.from(encoded,'base64'));
const heroAtlas=await loadImage(new URL('../assets/hero-walk-cloth-v2.webp',import.meta.url).pathname);

const scenarios=[
 {name:'rocking-chair',x:760,y:885,face:'up',region:[625,480,399,525]},
 {name:'right-cabinet',x:850,y:1265,face:'right',region:[660,940,364,540]},
 {name:'blue-handbell-table',x:172,y:1265,face:'up',region:[0,950,420,540]},
];
function outline(ctx,points){ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();}
for(const s of scenarios){
 const [left,top,width,height]=s.region;
 for(const mode of ['before','masked']){
  const canvas=createCanvas(width,height),g=canvas.getContext('2d');
  g.translate(-left,-top);g.drawImage(room,0,0,1024,1536);
  const row=s.face==='up'?2:s.face==='down'?0:1,frame=1,sh=heroAtlas.height/3,sw=heroAtlas.width/4;
  const heightHero=290,widthHero=heightHero*sw/sh;
  g.save();g.translate(s.x,s.y);g.drawImage(heroAtlas,frame*sw,row*sh,sw,sh,-widthHero/2,-heightHero,widthHero,heightHero);g.restore();
  if(mode==='masked')geometry.foreground(g,room,s,290,255);
  // Show geometry contours and a 50-unit coordinate grid in the margin.
  g.save();g.lineWidth=1.3;g.strokeStyle='#ff3f35';
  for(const piece of geometry.cutouts){if(!piece.id.includes(s.name))continue;outline(g,piece.points);g.stroke();}
  g.fillStyle='#eae8dd';g.font='13px sans-serif';g.shadowColor='#000';g.shadowBlur=4;
  for(let x=Math.ceil(left/50)*50;x<left+width;x+=50)g.fillText(String(x),x+2,top+16);
  for(let y=Math.ceil(top/50)*50;y<top+height;y+=50)g.fillText(String(y),left+3,y-2);
  g.restore();
  fs.writeFileSync(path.join(destination,`${s.name}-${mode}.png`),canvas.toBuffer('image/png'));
 }
 // Android portrait composition at the actual 0.84 indoor zoom. Keep the
 // whole frame free of QA outlines to judge whether any seam looks pasted on.
 const portrait=createCanvas(393,852),p=portrait.getContext('2d'),zoom=.84;
 const hx=393/(2*zoom),hy=852/(2*zoom);
 const cx=Math.max(Math.min(1024/2,hx),Math.min(1024-Math.min(1024/2,hx),s.x));
 const cy=Math.max(Math.min(1536/2,hy),Math.min(1536-Math.min(1536/2,hy),s.y));
 p.translate(393/2,852/2);p.scale(zoom,zoom);p.translate(-cx,-cy);
 p.drawImage(room,0,0,1024,1536);
 const row=s.face==='up'?2:s.face==='down'?0:1,sw=heroAtlas.width/4,sh=heroAtlas.height/3,w=290*sw/sh;
 p.save();p.translate(s.x,s.y);p.drawImage(heroAtlas,sw,row*sh,sw,sh,-w/2,-290,w,290);p.restore();
 geometry.foreground(p,room,s,290,255);
 fs.writeFileSync(path.join(destination,`${s.name}-phone.png`),portrait.toBuffer('image/png'));
}
console.log(destination);
