// At phone size, compare the legacy bridge background-repaint mask with
// no unverified bridge overlay. Render the actual painted map and hero atlas.
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {createCanvas,loadImage}=require('@napi-rs/canvas');
const output=process.argv[2]||'/tmp/willowmere-bridge-qa';
fs.mkdirSync(output,{recursive:true});
const map=await loadImage(new URL('../village-2d/willowmere-overworld-lamps-v2.png',import.meta.url).pathname);
const hero=await loadImage(new URL('../assets/hero-walk-cloth-v2.webp',import.meta.url).pathname);
const html=fs.readFileSync(new URL('../village-2d/index.html',import.meta.url),'utf8');
const sources=[...html.match(/const lightSources=\[([\s\S]*?)\];/)?.[1].matchAll(/\{x:(\d+),y:(\d+),r:(\d+)\}/g)]
 .map(([,x,y,r])=>({x:+x,y:+y,r:+r}));
const walls=[
 [[1144,647],[1174,637],[1208,628],[1245,625],[1281,631],[1318,641],[1340,650]],
 [[1146,704],[1177,694],[1210,684],[1245,681],[1280,686],[1316,697],[1340,706]]
];
const W=1536,H=1024,ww=393,hh=852,zoom=1.8;
const base=createCanvas(W,H),bg=base.getContext('2d');bg.drawImage(map,0,0);
const shade=createCanvas(W,H),s=shade.getContext('2d');
s.fillStyle='rgba(3,9,27,.82)';s.fillRect(0,0,W,H);
s.globalCompositeOperation='destination-out';
for(const {x,y,r:baseRadius} of sources){
 const r=baseRadius*.81,g=s.createRadialGradient(x,y,3,x,y,r);
 g.addColorStop(0,'rgba(0,0,0,.96)');g.addColorStop(.3,'rgba(0,0,0,.78)');
 g.addColorStop(1,'rgba(0,0,0,0)');s.fillStyle=g;s.fillRect(x-r,y-r,r*2,r*2);
}
bg.drawImage(shade,0,0);
function paintHero(g,x,y){
 const sw=hero.width/4,sh=hero.height/3,h=49.6,w=h*sw/sh;
 g.drawImage(hero,sw,sh,sw,sh,x-w/2,y-h,w,h);
}
function legacyWall(g,actor){
 for(const line of walls)for(let i=1;i<line.length;i++){
  const a=line[i-1],b=line[i],minx=Math.min(a[0],b[0]),maxx=Math.max(a[0],b[0]);
  if(actor.x<minx-24||actor.x>maxx+24)continue;
  const t=Math.max(0,Math.min(1,(actor.x-a[0])/(b[0]-a[0]||1)));
  const baseY=a[1]+(b[1]-a[1])*t;
  if(actor.y>baseY||actor.y<baseY-80)continue;
  g.save();g.beginPath();g.moveTo(a[0]-3,a[1]);g.lineTo(b[0]+3,b[1]);
  g.lineTo(b[0]+3,b[1]-20);g.lineTo(a[0]-3,a[1]-20);g.closePath();g.clip();
  g.drawImage(base,0,0);g.restore();
 }
}
function frame(actor,legacy){
 const stage=createCanvas(W,H),g=stage.getContext('2d');g.drawImage(base,0,0);
 paintHero(g,actor.x,actor.y);
 if(legacy)legacyWall(g,actor);
 const c=createCanvas(ww,hh),p=c.getContext('2d');
 p.fillStyle='#09151c';p.fillRect(0,0,ww,hh);
 const cx=1245,cy=654;
 p.translate(ww/2-cx*zoom,hh/2-cy*zoom);p.scale(zoom,zoom);p.drawImage(stage,0,0);
 return c;
}
for(const actor of [{x:1245,y:617,id:'north-centre'},
 {x:1198,y:621,id:'north-left'},
 {x:1281,y:623,id:'north-right'},
 {x:1245,y:666,id:'south-centre'}]){
 for(const legacy of [true,false]){
  const filename=`${actor.id}-${legacy?'legacy':'clean'}.png`;
  fs.writeFileSync(path.join(output,filename),frame(actor,legacy).toBuffer('image/png'));
 }
}
console.log(`Saved eight 393x852 bridge-depth views to ${output}`);
