import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {createCanvas,loadImage}=require('@napi-rs/canvas');
const wm=require('../village-2d/lane-woman.js');
const html=readFileSync(new URL('../village-2d/index.html',import.meta.url),'utf8');
const scope={W:1536,H:1024,document:{createElement:()=>createCanvas(1536,1024)}};
vm.runInNewContext(html.slice(html.indexOf('    const poly='),html.indexOf('    // Skill checks use'))+
 html.slice(html.indexOf('    const foundations='),html.indexOf('    const dist='))+
 html.slice(html.indexOf('    function within('),html.indexOf('    function within(')+html.slice(html.indexOf('    function within(')).indexOf('\n'))+
 ';this.lineFree=lineFree;this.shape=buildings.find(b=>b.id==="flowerVillager").shape;this.inside=p=>within(p,this.shape);',scope);
const options={lineFree:scope.lineFree,inside:scope.inside,sprite:{complete:true,naturalWidth:100},random:()=>0};
const state={hero:{x:322,y:417},nearView:true,enabled:true,moved:0};

test('all steps use the real clear mask and the last whole sprite is occluded by the existing West Cottage',()=>{
 for(let i=1;i<wm.route.length;i++)assert(scope.lineFree(wm.route[i-1],wm.route[i]),'clear lane '+i);
 assert(!wm.clearOfView(wm.route[0],scope.inside));
 const end=wm.route.at(-1);assert(wm.clearOfView(end,scope.inside));
 // Sample the complete envelope, not just the four corners, against the actual shipped polygon.
 for(let dx=-20;dx<=20;dx++)for(let dy=-58;dy<=1;dy++)assert(scope.inside({x:end.x+dx,y:end.y+dy}));
});

test('a silent sighting is rare, view-gated, paused during other actions, and never repeats that visit',()=>{
 const quiet=wm.create(options),a=wm.create(options);
 for(let i=0;i<800;i++)quiet.tick(.1,{...state,enabled:false});
 assert(!quiet.actor());
 for(let i=0;i<600;i++)a.tick(.1,{...state,nearView:false});
 for(let i=0;i<350;i++)a.tick(.099,{...state});
 assert(!a.actor());
 a.tick(.5,state);const first=a.actor();assert(first);
 a.tick(.5,{...state,blocked:true});assert(!a.actor());
 a.tick(.01,state);assert(a.actor().x<first.x&&a.actor().x>first.x-1);
 let last;
 for(let i=0;i<160;i++){const p=a.actor();if(p)last=p;a.tick(.1,state);}
 assert(last);assert(wm.clearOfView(last,scope.inside));assert(!a.actor());
 for(let i=0;i<1400;i++)a.tick(.1,state);
 assert(!a.actor());
});

test('the portrait compositing leaves a visible figure before the roof and no changed pixels behind it',async()=>{
 const envelope=readFileSync(new URL('../village-2d/lane-woman.svg',import.meta.url),'utf8');
 const sprite=await loadImage(Buffer.from(envelope.match(/base64,([^"]+)/)[1],'base64'));
 const world=await loadImage(new URL('../village-2d/willowmere-overworld-lamps-v2.png',import.meta.url).pathname);
 const c=createCanvas(393,852),g=c.getContext('2d'),a=wm.create({...options,sprite:{complete:true,naturalWidth:sprite.width}});
 let noticed=0,concealed=0;
 for(let i=0;i<520;i++){
  a.tick(.1,state);const p=a.actor();if(!p)continue;
  const x=Math.floor(p.x)-23,y=Math.floor(p.y)-60;
  g.drawImage(world,132,45,393,807,0,0,393,807);
  const before=g.getImageData(x-132,y-45,46,65).data;
  g.save();g.translate(-132,-45);
  const b=createCanvas(wm.width,wm.height),z=b.getContext('2d');z.drawImage(sprite,0,0,wm.width,wm.height);
  g.globalAlpha=p.opacity;g.drawImage(b,p.x-wm.width/2,p.y-wm.height);g.globalAlpha=1;
  g.beginPath();scope.shape.forEach(([x,y],k)=>k?g.lineTo(x,y):g.moveTo(x,y));g.closePath();
  g.clip();g.drawImage(world,0,0);g.restore();
  const after=g.getImageData(x-132,y-45,46,65).data;
  const diff=after.some((v,i)=>v!==before[i]);
  if(wm.clearOfView(p,scope.inside)){assert(!diff);concealed++;}
  else if(diff){noticed++;}
 }
 assert(noticed>5&&concealed>2);
 assert.match(html,/drawRoofOcclusion\(actor\);drawTreeOcclusion\(actor\);drawShrubOcclusion\(actor\)/);
 assert.match(html,/enabled:!reduceFogMotion&&!horrorQuiet/);
 assert.match(html,/blocked:horrorFrame\.blocked\|\|horrorFrame\.suspended\|\|!!horrorPreview\|\|swimChecking\|\|horrorDirector\.isActive\(\)/);
});
