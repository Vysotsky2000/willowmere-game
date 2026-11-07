// Reproducible 393×852 gameplay-sized render matrix. Uses the actual painted
// cottage raster, the hero walking frames and production occlusion routine.
// No save, browser state or game asset is modified.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {createCanvas,loadImage}=require('@napi-rs/canvas');
// --baseline always loads the original pre-repair geometry without touching
// the worktree, even after main advances and this patch has been merged.
const baseline=process.argv.includes('--baseline');
const layout=baseline?(()=>{
 const preRepairCommit='2453e37d7290e1104a6c0560dff28f2168d44754';
 const source=execFileSync('git',['show',`${preRepairCommit}:forest-cottage/cottage-geometry.js`],{encoding:'utf8'});
 const context={module:{exports:{}}};vm.runInNewContext(source,context);
 return context.module.exports;
})():require('../forest-cottage/cottage-geometry.js');
const geometry=require('../indoor-geometry.js').create(layout);
const output=process.argv[2]||'/tmp/willowmere-cottage-depth';
fs.mkdirSync(output,{recursive:true});
const svg=fs.readFileSync(new URL('../forest-cottage/cottage-room-v1.svg',import.meta.url),'utf8');
const content=svg.match(/data:image\/webp;base64,([A-Za-z0-9+/=]+)/)?.[1];
if(!content)throw Error('Cottage source painting missing');
const room=await loadImage(Buffer.from(content,'base64'));
const atlas=await loadImage(new URL('../assets/hero-walk-cloth-v2.webp',import.meta.url).pathname);
const width=393,height=852,zoom=.84,heroHeight=290,heroWidth=255;

export const positions=[
 {name:'hearth-above',x:215,y:520,face:'down'},
 {name:'hearth-left',x:195,y:600,face:'right'},
 {name:'hearth-floor',x:214,y:755,face:'right'},
 {name:'hearth-front',x:204,y:895,face:'up'},
 {name:'hearth-side',x:241,y:836,face:'left'},
 {name:'chair-behind',x:830,y:705,face:'down'},
 {name:'chair-left',x:725,y:835,face:'right'},
 {name:'chair-side',x:735,y:780,face:'right'},
 {name:'chair-front',x:781,y:925,face:'up'},
 {name:'chair-right',x:950,y:915,face:'left'}
];
for(const s of positions){
 if(baseline)continue;
 if(!geometry.walkable(s.x,s.y))throw Error(`${s.name}: ${s.x},${s.y} is unreachable; never QA a hero inside solid furniture`);
}
function render(s,frame=1,masked=true){
 const canvas=createCanvas(width,height),g=canvas.getContext('2d');
 const hx=width/(2*zoom),hy=height/(2*zoom);
 const cx=Math.max(Math.min(1024/2,hx),Math.min(1024-Math.min(1024/2,hx),s.x));
 const cy=Math.max(Math.min(1536/2,hy),Math.min(1536-Math.min(1536/2,hy),s.y));
 g.translate(width/2,height/2);g.scale(zoom,zoom);g.translate(-cx,-cy);
 g.drawImage(room,0,0,1024,1536);
 const row=s.face==='up'?2:s.face==='down'?0:1,sw=atlas.width/4,sh=atlas.height/3,w=heroHeight*sw/sh;
 g.save();g.translate(s.x,s.y);if(s.face==='left')g.scale(-1,1);
 g.drawImage(atlas,frame*sw,row*sh,sw,sh,-w/2,-heroHeight,w,heroHeight);g.restore();
 if(masked)geometry.foreground(g,room,s,heroHeight,heroWidth);
 return canvas;
}
const cellW=196,cellH=426,contact=createCanvas(cellW*4,cellH*positions.length),contactCtx=contact.getContext('2d');
for(const [i,s] of positions.entries()){
 for(let frame=0;frame<4;frame++){
  const picture=render(s,frame,true);
  fs.writeFileSync(path.join(output,`${s.name}-pose${frame}.png`),picture.toBuffer('image/png'));
  contactCtx.drawImage(picture,frame*cellW,i*cellH,cellW,cellH);
  contactCtx.fillStyle='#141a25d9';contactCtx.fillRect(frame*cellW,i*cellH,cellW,26);
  contactCtx.font='12px sans-serif';contactCtx.fillStyle='#fff';
  contactCtx.fillText(`${s.name} ${s.x},${s.y} p${frame}`,frame*cellW+6,i*cellH+17);
 }
 const unmasked=render(s,1,false);
 fs.writeFileSync(path.join(output,`${s.name}-unmasked.png`),unmasked.toBuffer('image/png'));
}
fs.writeFileSync(path.join(output,'pose-matrix.png'),contact.toBuffer('image/png'));
// Extract the actual painted pixels inside each silhouette. Checkerboards
// expose overly generous masks, opaque floor scraps and phantom rectangles.
for(const [name,prefix] of [['hearth','hearth'],['chair','rocking-chair']]){
 const pieces=geometry.cutouts.filter(p=>p.id===prefix||p.id.startsWith(prefix+'-'));
 const left=Math.floor(Math.min(...pieces.map(p=>p.bbox.left)));
 const top=Math.floor(Math.min(...pieces.map(p=>p.bbox.top)));
 const right=Math.ceil(Math.max(...pieces.map(p=>p.bbox.right)));
 const bottom=Math.ceil(Math.max(...pieces.map(p=>p.bbox.bottom)));
 const w=right-left,h=bottom-top;
 const original=createCanvas(w*2,h*2),origCtx=original.getContext('2d');
 origCtx.drawImage(room,left,top,w,h,0,0,w*2,h*2);
 fs.writeFileSync(path.join(output,`${name}-original.png`),original.toBuffer('image/png'));
 const source=createCanvas(w,h),sc=source.getContext('2d');
 for(const p of pieces){
  sc.save();sc.beginPath();p.points.forEach(([x,y],i)=>i?sc.lineTo(x-left,y-top):sc.moveTo(x-left,y-top));
  sc.closePath();sc.clip();sc.drawImage(room,-left,-top);sc.restore();
 }
 fs.writeFileSync(path.join(output,`${name}-isolated.png`),source.toBuffer('image/png'));
 const sheet=createCanvas(w*2,h*2),cg=sheet.getContext('2d');
 for(let y=0;y<h*2;y+=24)for(let x=0;x<w*2;x+=24){
  cg.fillStyle=(Math.floor(x/24)+Math.floor(y/24))%2?'#fff':'#323232';
  cg.fillRect(x,y,24,24);
 }
 cg.imageSmoothingEnabled=false;cg.drawImage(source,0,0,w*2,h*2);
 fs.writeFileSync(path.join(output,`${name}-checkerboard.png`),sheet.toBuffer('image/png'));
}
console.log(`Rendered ${positions.length*4} Android frames and unmasked references: ${output}`);
