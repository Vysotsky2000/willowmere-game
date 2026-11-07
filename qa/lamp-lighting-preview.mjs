// Repeatable 393×852 lamp QA: raw painted reference, neutralised lamp glass,
// and two phases of the real animated emitter. No game state is changed.
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {createCanvas,loadImage}=require('@napi-rs/canvas');
const Lamp=require('../village-2d/lamp-lighting.js');
const output=process.argv[2]||'/tmp/willowmere-lamp-qa';
fs.mkdirSync(output,{recursive:true});
const map=await loadImage(new URL('../village-2d/willowmere-overworld-lamps-v2.png',import.meta.url).pathname);
const posts=[[237,193],[365,333],[528,426],[735,382],[782,230],[895,277],
 [968,280],[1082,354],[875,523],[1260,449],[1061,694],
 [1146,640],[1135,716],[1346,642],[1345,714],[449,797],[503,631]];
const glass=new Map([['237,193',159],['365,333',300],['528,426',400],
 ['735,382',346],['782,230',193],['895,277',249],['968,280',249],
 ['1082,354',319],['875,523',486],['1260,449',419],['1061,694',655],
 ['1146,640',620],['1135,716',679],['1346,642',628],['1345,714',691],
 ['449,797',755],['503,631',584]]);
const engine=Lamp.create(posts,glass);
const W=1536,H=1024,zoom=1.75,width=393,height=852;
function mapFrame({neutral=false,light=false,now=0,center=[735,346]}={}){
 const scene=createCanvas(W,H),g=scene.getContext('2d');
 g.drawImage(map,0,0);
 if(neutral)engine.neutralise(g);
 const shade=createCanvas(W,H),s=shade.getContext('2d');
 s.fillStyle='rgba(3,9,27,.82)';s.fillRect(0,0,W,H);
 s.globalCompositeOperation='destination-out';
 // Approximate the village's ordinary house/window light separately. This
 // deliberately excludes lamp pools so they exist only while sources run.
 for(const p of [{x:532,y:204,r:152},{x:1144,y:427,r:149},
  {x:536,y:214,r:168},{x:918,y:208,r:158}]){
  const r=p.r*.81,v=s.createRadialGradient(p.x,p.y,3,p.x,p.y,r);
  v.addColorStop(0,'rgba(0,0,0,.96)');v.addColorStop(.3,'rgba(0,0,0,.78)');
  v.addColorStop(1,'rgba(0,0,0,0)');s.fillStyle=v;s.fillRect(p.x-r,p.y-r,r*2,r*2);
 }
 g.drawImage(shade,0,0);
 if(light){engine.spill(g,now);engine.glass(g,now,{y:1000},'back');}
 const picture=createCanvas(width,height),p=picture.getContext('2d');
 p.fillStyle='#081319';p.fillRect(0,0,width,height);
 p.translate(width/2-center[0]*zoom,height/2-center[1]*zoom);p.scale(zoom,zoom);
 p.drawImage(scene,0,0);
 return picture;
}
for(const [name,config] of Object.entries({
 'painted-reference':{neutral:false,light:false},
 'unlit-fixtures':{neutral:true,light:false},
 'live-light-phase-a':{neutral:true,light:true,now:0},
 'live-light-phase-b':{neutral:true,light:true,now:900},
 'live-central-tree':{neutral:true,light:true,now:1750,center:[648,399]},
 'live-bridge':{neutral:true,light:true,now:1750,center:[1205,648]}
}))fs.writeFileSync(path.join(output,`${name}.png`),mapFrame(config).toBuffer('image/png'));
console.log(`Saved six 393x852 lamp renders to ${output}`);
