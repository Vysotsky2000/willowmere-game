#!/usr/bin/env node
/* Repeatable 393×852 foreground-depth screenshots; a browser is not required.
 * Inspect these PNGs visually. Their existence is not proof of correctness. */
const fs=require('node:fs');
const path=require('node:path');
const {createCanvas,loadImage,Path2D}=require('@napi-rs/canvas');
globalThis.Path2D=Path2D;
const {makeLayers}=require('../shop/foreground-alpha.js');
const root=path.resolve(__dirname,'..');
const out=process.argv[2]||'/tmp/willowmere-shop-alpha';
fs.mkdirSync(out,{recursive:true});
const tests={
  counter:[[390,412],[574,432],[380,344],[565,349],[742,347],[742,421]],
  swords:[[126,410],[257,416],[120,330],[260,339],[377,335],[382,417]],
  barrel:[[61,413],[102,419],[61,352],[105,354],[143,356],[146,421]],
  shelves:[[745,435],[865,448],[745,357],[872,359],[1005,358],[1008,429]],
  cloaks:[[840,505],[865,529],[846,449],[906,450],[991,440],[1001,525]]
};
function save(canvas,name){fs.writeFileSync(path.join(out,name),canvas.toBuffer('image/png'));}
function checkerboard(g,x,y,w,h){for(let j=y;j<y+h;j+=16)for(let i=x;i<x+w;i+=16){g.fillStyle=(Math.floor(i/16)+Math.floor(j/16))%2?'#c3c6d6':'#f7f6ed';g.fillRect(i,j,16,16);}}
async function main(){
  const bg=await loadImage(path.join(root,'shop/village-outfitter-v1.webp'));
  const atlas=await loadImage(path.join(root,'assets/hero-walk-cloth-v2.webp'));
  const layers=makeLayers(bg,createCanvas);
  // Independent checkerboard proofs for every alpha asset, magnified and
  // mapped back onto the scene so opaque regions can be judged individually.
  for(const part of layers){
    const cv=createCanvas(part.canvas.width,part.canvas.height),g=cv.getContext('2d');
    checkerboard(g,0,0,cv.width,cv.height);g.drawImage(part.canvas,0,0);
    save(cv,'checkerboard-'+part.id+'.png');
  }
  const scene=createCanvas(1024,1024),s=scene.getContext('2d');
  s.drawImage(bg,0,0);for(const part of layers){s.save();s.globalAlpha=.55;s.drawImage(part.canvas,part.x,part.y);s.restore();}
  save(scene,'masked-room-overview.png');
  const order=['counter','swords','barrel','shelves','cloaks'];
  for(const id of order){
    let index=0;
    for(const [x,y] of tests[id]){
      for(const frame of [0,1,2]){
        const cv=createCanvas(393,852),g=cv.getContext('2d'),zoom=.86;
        const hx=393/(zoom*2),hy=852/(zoom*2);
        const camX=Math.max(hx,Math.min(1024-hx,x));
        const camY=Math.max(hy,Math.min(1024-hy,y-70));
        g.fillStyle='#071016';g.fillRect(0,0,393,852);
        g.translate(196.5-camX*zoom,426-camY*zoom);g.scale(zoom,zoom);
        g.drawImage(bg,0,0);
        // Torren is hidden by the counter independently of hero depth.
        const sw=atlas.width/4,sh=atlas.height/3,h=205,w=h*sw/sh;
        g.drawImage(atlas,frame*sw,2*sh,sw,sh,x-w/2,y-h,w,h);
        for(const part of layers)if(y<part.feet)g.drawImage(part.canvas,part.x,part.y);
        save(cv,`hero-${id}-${String(index).padStart(2,'0')}-frame-${frame}.png`);
      }
      index++;
    }
  }
  console.log(`Wrote ${order.length*6*3+order.length+1} preview files to ${out}`);
}
main().catch(e=>{console.error(e);process.exitCode=1;});
