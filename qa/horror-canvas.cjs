// Canvas-only simulation: real production JS and raster drawing, mocked DOM; NOT a browser/device test.
const fs=require('fs'),vm=require('vm'),path=require('path');
const {createCanvas,Image}=require('@napi-rs/canvas');
const root=process.cwd(),html=fs.readFileSync(process.env.WILLOWMERE_QA_HTML||'village-2d/index.html','utf8');fs.mkdirSync('/tmp/willowmere-qa',{recursive:true});const elements=new Map(),events=new Map();const noop=()=>{};
function el(id=''){return {id,hidden:!['#world','#message','#note'].includes(id),style:{setProperty:noop},dataset:{},children:[],classList:{add:noop,remove:noop,contains:()=>false,toggle:noop},addEventListener(name,fn){events.set(id+':'+name,fn);},setAttribute:noop,append(...x){this.children.push(...x)},remove:noop,querySelector:s=>get(id+s),querySelectorAll:()=>[],getBoundingClientRect:()=>({left:0,top:0,width:393,height:852}),closest:()=>null};}
function get(id){if(id.includes('.wm-check-overlay')||id.includes('.wm-scare'))return null;if(!elements.has(id))elements.set(id,el(id));return elements.get(id);}
const world=createCanvas(393,852);Object.assign(world,el('#world'));elements.set('#world',world);
const pending=[];function LocalImage(){const im=createCanvas(1,1);im.complete=false;im.naturalWidth=0;Object.defineProperty(im,'src',{get(){return im._src;},set(url){im._src=url;const f=path.join(root,url.startsWith('/')?url.slice(1):'village-2d/'+url.replace(/^\.\//,''));const bytes=require('child_process').execFileSync('python',['-c',"from PIL import Image; import sys,struct,base64,io,re; p=sys.argv[1]; im=Image.open(io.BytesIO(base64.b64decode(re.search('base64,([^\"]+)',open(p).read()).group(1))) if p.endswith('.svg') else p).convert('RGBA'); sys.stdout.buffer.write(struct.pack('<II',*im.size)+im.tobytes())",f],{maxBuffer:32*1024*1024});im.width=bytes.readUInt32LE(0);im.height=bytes.readUInt32LE(4);const g=im.getContext('2d'),data=g.createImageData(im.width,im.height);data.data.set(bytes.subarray(8));g.putImageData(data,0,0);im.naturalWidth=im.width;im.naturalHeight=im.height;im.complete=true;pending.push(new Promise(resolve=>setImmediate(()=>{im.onload?.();resolve();})));}});return im;}
const memory=new Map(),storage={getItem:k=>memory.get(k)||null,setItem:(k,v)=>memory.set(k,v),removeItem:k=>memory.delete(k)};
let callback=null,now=100;const context={console,Image:LocalImage,document:{hidden:false,body:el(),head:el(),querySelector:get,querySelectorAll:()=>[],createElement:tag=>tag==='canvas'?createCanvas(1,1):el(),addEventListener:(n,f)=>events.set('document:'+n,f)},localStorage:storage,sessionStorage:{...storage},performance:{now:()=>now},innerWidth:393,innerHeight:852,devicePixelRatio:1,location:{hostname:'localhost',search:'?horrorQA=1&qa=1'},URLSearchParams,Math,setTimeout:()=>0,clearTimeout:noop,setInterval:()=>0,clearInterval:noop,requestAnimationFrame:f=>{callback=f;return 1;},cancelAnimationFrame:noop,addEventListener:(n,f)=>events.set('window:'+n,f),matchMedia:()=>({matches:false,addEventListener:noop})};context.window=context;vm.createContext(context);
for(const file of ['profile-saves.js','assets/hero-appearance-v2.js','road-follower.js','indoor-joystick.js','horror/horror-director.js','horror/watching-windows.js','village-2d/village-life.js','horror/hollow-pilgrim.js','horror/horror-audio.js','horror/ambient-horror.js','horror/horror-hide.js','horror/bridge-horror.js','horror/scarecrow-haunting.js','skill-challenge.js','village-2d/road-centerlines-v1.js','village-2d/river-swim.js'])vm.runInContext(fs.readFileSync(file,'utf8'),context,{filename:file});
context.WillowmereProfiles.create(1,'Test','Rogue');context.WillowmereProfiles.activate(1);
(async()=>{for(const m of html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g))if(m[1].trim())vm.runInContext(m[1],context,{filename:'village-2d/index.html'});await Promise.all(pending);await new Promise(r=>setTimeout(r,500));if(!callback)throw Error('no animation callback');function frame(n=1){for(let i=0;i<n;i++){now+=34;callback(now);}}
frame(30);const qa=context.__willowmereHorrorQA;if(!qa){console.log('baseline routes',world.dataset.qaRoutes);return;}console.log('initial',qa.status());console.log('routes',world.dataset.qaRoutes);fs.writeFileSync('/tmp/willowmere-qa/canvas-normal.png',world.toBuffer('image/png'));
if(process.env.DOOR_ART_QA==='1'){
  for(const [name,x,y] of [['shop',613,803],['tavern',573,308]]){
    qa.moveTo(x,y);frame(18);
    fs.writeFileSync('/tmp/willowmere-qa/canvas-'+name+'-door.png',world.toBuffer('image/png'));
  }
  qa.moveTo(787,544);frame(18);
}
for(const id of ['windows','pilgrim']){if(id==='windows')qa.moveTo(978,554);else qa.moveTo(787,544);frame(30);const started=qa.force(id,42);if(!started)throw Error('Could not start '+id);console.log('force',id,started);frame(45);console.log('state',qa.status());fs.writeFileSync('/tmp/willowmere-qa/canvas-'+id+'.png',world.toBuffer('image/png'));qa.cancel();}
qa.force('pilgrim',42);get('#sheet-shade').hidden=false;frame(1);if(qa.status().director.event!==null)throw Error('Event survived modal');console.log('blocked',qa.status());console.log('elements',Array.from(elements.keys()).filter(x=>x.includes('sheet')));get('#sheet-shade').hidden=true;qa.moveTo(1248,662);frame(30);if(!qa.force('bridge',42))throw Error('Bridge refused QA');frame(190);fs.writeFileSync('/tmp/willowmere-qa/canvas-bridge.png',world.toBuffer('image/png'));frame(120);if(qa.status().hero.x!==260)throw Error('Bridge failed altar respawn');console.log('PASS bridge altar respawn',qa.bridgeStatus());
// Exercise the real character-panel actions. Previews must not touch saved
// progress, teleport the actual hero, or use the bridge's XP penalty path.
const snapshot=memory.get(context.WillowmereProfiles.saveKey());
const realHero={...qa.status().hero};
for(const event of ['windows','pilgrim','ambient','scarecrow','bridge']){
  get('#character').onclick();
  events.get('#sheet-content:click')({target:{closest:()=>({dataset:{sheetAction:'preview-horror-'+event}})}});
  frame(1);
  if(get('#horror-preview-stop').hidden)throw Error('No End preview button for '+event);
  if(qa.status().director.event!==event)throw Error('Preview did not start '+event);
  get('#horror-preview-stop').onclick();
  if(!get('#horror-preview-stop').hidden)throw Error('Preview did not end '+event);
  if(JSON.stringify(qa.status().hero)!==JSON.stringify(realHero))throw Error('Preview moved real hero '+event);
  if(memory.get(context.WillowmereProfiles.saveKey())!==snapshot)throw Error('Preview changed saved progress '+event);
}
console.log('PASS all five safe in-game previews at 393x852');
})();
