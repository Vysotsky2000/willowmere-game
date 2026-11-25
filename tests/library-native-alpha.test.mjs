import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
const proof = process.env.LIBRARY_ALPHA_PROOF;
const api = require('../house-books/foreground-alpha.js');

test('native library art masks preserve source pixels, exclude floor, and depth-sort at phone scale', async () => {
    const { createCanvas, loadImage, Path2D } = require('@napi-rs/canvas');
    globalThis.Path2D = Path2D;
    const art = await loadImage(new URL('../house-books/library-interior-v1.webp',import.meta.url).pathname);
    const context = (w=1024,h=1536) => createCanvas(w,h).getContext('2d');
        const original = context();original.drawImage(art,0,0);
        const layers = api.makeLayers(art,createCanvas);
        const mask = context();api.drawMask(mask,layers);
        const p=(x,y)=>mask.getImageData(x,y,1,1).data[3];
        const opaque = [[95,130],[180,240],[650,201],[900,145],[70,410],[390,493],
          [620,516],[912,421],[995,512],[151,741],[280,750],[272,791],[157,989],
          [391,1110],[806,1069],[125,1300],[139,1377],[888,1280],[955,1398],
          [470,1367],[512,1460],[25,1500],[991,1510]];
        const transparent = [[450,300],[502,200],[670,365],[496,490],[500,1150],
          [117,705],[378,750],[192,819],[274,857],[345,864],[660,742],
          [711,819],[760,859],[881,815],[50,916],[350,934],[688,932],
          [914,607],[853,639],[430,1337],[750,1413],[505,1510]];
        let exact=0,diff=0;
        const b=original.getImageData(0,0,1024,1536).data;
        for (const layer of layers) {
          const {width,height}=layer.canvas;
          const a=layer.canvas.getContext('2d').getImageData(0,0,width,height).data;
          for(let y=0;y<height;y++) for(let x=0;x<width;x++) {
            const i=(y*width+x)*4,j=((y+layer.y)*1024+x+layer.x)*4;
            if(a[i+3]===255){
              exact++;
              if(a[i]!==b[j]||a[i+1]!==b[j+1]||a[i+2]!==b[j+2])diff++;
            }
          }
        }
        const behind=context(), inFront=context(), rug=context(), wall=context();
        api.draw(behind,layers,{x:220,y:380},160,100);
        api.draw(inFront,layers,{x:220,y:568},160,100);
        api.draw(rug,layers,{x:200,y:816},160,100);
        api.draw(wall,layers,{x:500,y:1464},180,124);
        const pixel=(g,x,y)=>g.getImageData(x,y,1,1).data[3];
        const staged= context(393,852);
        staged.fillStyle='#171310';staged.fillRect(0,0,393,852);
        const view=(label,y,hero)=>{
          staged.save();staged.translate(9,y);
          staged.fillStyle='#e4c99c';staged.font='bold 13px sans-serif';staged.fillText(label,1,13);
          const scale=375/1024,sy=Math.min(1024,Math.max(0,hero.y-300));
          staged.beginPath();staged.rect(0,20,375,167);staged.clip();
          staged.translate(0,20-sy*scale);staged.scale(scale,scale);
          staged.drawImage(art,0,0);
          staged.fillStyle='#39d2ce';
          staged.beginPath();staged.arc(hero.x,hero.y-131,23,0,Math.PI*2);staged.fill();
          staged.fillRect(hero.x-29,hero.y-112,58,88);staged.fillRect(hero.x-25,hero.y-23,20,23);
          staged.fillRect(hero.x+5,hero.y-23,20,23);
          api.draw(staged,layers,hero,162,68);
          staged.restore();
        };
        view('North of the shelf: foreground hides the actor',15,{x:340,y:436});
        view('South of the shelf: actor draws in front',222,{x:331,y:585});
        view('Desk and chair: actual furniture, never the rug',429,{x:191,y:782});
        view('Southern arch: the stones hide the actor up close',636,{x:500,y:1463});
        const result = {exact,diff,opaque:opaque.map(q=>[q,p(...q)]),transparent:transparent.map(q=>[q,p(...q)]),
          behind:pixel(behind,220,380),front:pixel(inFront,220,510),rug:pixel(rug,191,818),
          wall:pixel(wall,500,1390),width:staged.canvas.width,height:staged.canvas.height};
      if (proof) writeFileSync(proof,staged.canvas.toBuffer('image/png'));
      assert.ok(result.exact>450_000,result.exact);
      assert.equal(result.diff,0,'all fully opaque pixels match the source RGB exactly');
      for(const [point,alpha] of result.opaque) assert.equal(alpha,255,`opaque sample ${point}`);
      for(const [point,alpha] of result.transparent) assert.equal(alpha,0,`transparent sample ${point}`);
      assert.equal(result.behind,255);
      assert.equal(result.front,0);
      assert.equal(result.rug,0);
      assert.equal(result.wall,255);
      assert.equal(result.width,393);assert.equal(result.height,852);
});

test('the reading desks cannot clip painted boots at their front contact lines',async()=>{
 const {createCanvas,loadImage,Path2D}=require('@napi-rs/canvas');globalThis.Path2D=Path2D;
 const move=require('../house-books/library-movement.js');
 const art=await loadImage(new URL('../house-books/library-interior-v1.webp',import.meta.url).pathname);
 const desks=api.makeLayers(art,createCanvas).filter(p=>/desk-full-silhouette$/.test(p.id));
 const atlas=await loadImage(new URL('../assets/hero-walk-leather-v2.webp',import.meta.url).pathname);
 const h=290,sw=atlas.width/4,sh=atlas.height/3,w=h*sw/sh;
 for(const [side,axes,min,far,flank] of [['west',[140,190,200,210,335,350,370],841,{x:220,y:649},{x:386,y:755}],['east',[665,710,840,850,860,870],843,{x:710,y:676},{x:643,y:755}]]){
  const desk=desks.find(p=>p.id.startsWith(side));
  assert(api.canDraw(desk,far)&&api.canDraw(desk,flank),'intended far and side sorting remains');
  for(const x of axes){
  const hero={x,y:905};assert(move.walkable(x,905));
  for(let i=0;i<100;i++)if(!move.move(hero,0,-2))break;
  assert(hero.y>=min&&hero.y<=852);
  assert.equal(move.findPath({x,y:905},{x,y:hero.y-16}),null);
  for(let frame=0;frame<4;frame++){
   const g=createCanvas(180,40).getContext('2d');g.drawImage(atlas,frame*sw,2*sh,sw,sh,90-w/2,40-h,w,h);
   const boots=g.getImageData(0,0,180,40).data;assert(boots.some((a,i)=>i%4===3&&a>200));
   // Bring the rendered desk into the same boot-sized world-space crop.
   g.clearRect(0,0,180,40);
   if(api.canDraw(desk,hero))g.drawImage(desk.canvas,desk.x-Math.round(hero.x)+90,desk.y-Math.round(hero.y)+40);
   const mask=g.getImageData(0,0,180,40).data;
   assert(!boots.some((a,i)=>i%4===3&&a>=200&&mask[i]>=225),'desk cuts boot at '+x+' on frame '+frame);
  }
 }
 }
});
