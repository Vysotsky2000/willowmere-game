// Compare the unchanged original-painted village with a tiny animated flame.
// Both views use the same original static night lighting at 393×852.
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {createCanvas,loadImage}=require('@napi-rs/canvas');
const Lamp=require('../village-2d/lamp-lighting.js');
const output=process.argv[2]||'/tmp/willowmere-tiny-lamp-qa';
fs.mkdirSync(output,{recursive:true});
const map=await loadImage(new URL('../village-2d/willowmere-overworld-lamps-v2.png',import.meta.url).pathname);
const html=fs.readFileSync(new URL('../village-2d/index.html',import.meta.url),'utf8');
const lightBlock=html.match(/const lightSources=\[([\s\S]*?)\];/)?.[1];
if(!lightBlock)throw Error('Current village light sources were not found');
const lightSources=[...lightBlock.matchAll(/\{x:(\d+),y:(\d+),r:(\d+)\}/g)]
  .map(([,x,y,r])=>({x:+x,y:+y,r:+r}));
const posts=[[237,193],[365,333],[528,426],[735,382],[782,230],[895,277],
 [968,280],[1082,354],[875,523],[1260,449],[1061,694],
 [1146,640],[1135,716],[1346,642],[1345,714],[449,797],[503,631]];
const glass=new Map([['237,193',159],['365,333',300],['528,426',400],
 ['735,382',346],['782,230',193],['895,277',249],['968,280',249],
 ['1082,354',319],['875,523',486],['1260,449',419],['1061,694',655],
 ['1146,640',620],['1135,716',679],['1346,642',628],['1345,714',691],
 ['449,797',755],['503,631',584]]);
const lamps=Lamp.create(posts,glass);
const W=1536,H=1024,zoom=1.75,width=393,height=852;
function frame({tiny=false,now=0,center=[648,399]}={}){
 const scene=createCanvas(W,H),g=scene.getContext('2d');
 g.drawImage(map,0,0);
 const shade=createCanvas(W,H),s=shade.getContext('2d');
 s.fillStyle='rgba(3,9,27,.82)';s.fillRect(0,0,W,H);
 s.globalCompositeOperation='destination-out';
 for(const {x,y,r:radius} of lightSources){
  const r=radius*.81,grad=s.createRadialGradient(x,y,3,x,y,r);
  grad.addColorStop(0,'rgba(0,0,0,.96)');grad.addColorStop(.3,'rgba(0,0,0,.78)');
  grad.addColorStop(1,'rgba(0,0,0,0)');s.fillStyle=grad;s.fillRect(x-r,y-r,r*2,r*2);
 }
 const arcane=s.createRadialGradient(1241,274,6,1241,274,214);
 arcane.addColorStop(0,'rgba(0,0,0,.93)');arcane.addColorStop(.35,'rgba(0,0,0,.46)');
 arcane.addColorStop(1,'rgba(0,0,0,0)');s.fillStyle=arcane;s.fillRect(1027,60,428,428);
 g.drawImage(shade,0,0);
 const blue=g.createRadialGradient(1241,282,8,1241,282,169);
 blue.addColorStop(0,'rgba(27,147,154,.13)');blue.addColorStop(.5,'rgba(19,102,122,.065)');
 blue.addColorStop(1,'rgba(10,66,98,0)');g.fillStyle=blue;g.fillRect(1070,110,342,342);
 const vignette=g.createRadialGradient(770,490,185,770,490,1040);
 vignette.addColorStop(0,'rgba(3,8,19,0)');vignette.addColorStop(.7,'rgba(3,9,21,.08)');
 vignette.addColorStop(1,'rgba(1,6,16,.48)');g.fillStyle=vignette;g.fillRect(0,0,W,H);
 if(tiny)lamps.glimmer(g,now,{y:1000},'back');
 const picture=createCanvas(width,height),p=picture.getContext('2d');
 p.fillStyle='#081319';p.fillRect(0,0,width,height);
 p.translate(width/2-center[0]*zoom,height/2-center[1]*zoom);p.scale(zoom,zoom);
 p.drawImage(scene,0,0);
 return picture;
}
for(const [name,config] of Object.entries({
 'original-square':{},'tiny-square-a':{tiny:true,now:0},
 'tiny-square-b':{tiny:true,now:1000},
 'original-bridge':{center:[1205,648]},
 'tiny-bridge':{tiny:true,now:1000,center:[1205,648]}
}))fs.writeFileSync(path.join(output,`${name}.png`),frame(config).toBuffer('image/png'));
console.log(`Saved five 393×852 original-versus-tiny-lamp renders to ${output}`);
