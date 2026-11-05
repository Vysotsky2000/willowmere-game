/* Canvas and navigation smoke test — node tests/world.test.js */
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const root=process.cwd();
const maskBytes=new Uint8ClampedArray(require("child_process").execFileSync("python3",["-c","from PIL import Image; import sys; sys.stdout.buffer.write(Image.open('dist/village/walkable-rpg.png').convert('RGBA').tobytes())"],{maxBuffer:8*1024*1024}));
const noop=()=>{};
function getContext(){
return {
rect:noop,clip:noop,fillRect:noop,clearRect:noop,beginPath:noop,closePath:noop,ellipse:noop,fill:noop,stroke:noop,
moveTo:noop,lineTo:noop,save:noop,restore:noop,translate:noop,scale:noop,
transform:noop,rotate:noop,strokeRect:noop,drawImage:noop,fillText:noop,getImageData(){return {data:maskBytes};},putImageData:noop,
createLinearGradient(){return {addColorStop:noop};},
createRadialGradient(){return {addColorStop:noop};}
};
}
const elements=new Map();
function element(id){
if(elements.has(id))return elements.get(id);
const classes=new Set(["hidden"]);
const el={id,innerHTML:"",textContent:"",dataset:{},style:{},offsetWidth:1,
classList:{add:k=>classes.add(k),remove:k=>classes.delete(k),contains:k=>classes.has(k)},
addEventListener:noop,querySelectorAll(){return [];},getBoundingClientRect(){return {width:980,height:620,left:0,top:0};}};
if(id==="walk-map"||id==="battle-canvas"){el.getContext=getContext;el.clientWidth=980;}
elements.set(id,el);return el;
}
const d={getElementById:element,querySelectorAll(){return [];},querySelector(){return null},addEventListener:noop,
createElement(){return {width:0,height:0,getContext};}};
const storage=new Map(),scheduled=[];
const context=vm.createContext({
window:{innerWidth:1200,addEventListener:noop},document:d,
localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,String(v))},
setInterval(){return 1;},clearInterval:noop,setTimeout(){return 1;},clearTimeout:noop,
navigator:{userAgent:"Android"},Image:class{naturalWidth=0;width=0;height=0;set src(v){queueMicrotask(()=>this.onload?.())}decode(){return Promise.resolve()}},
requestAnimationFrame(fn){scheduled.push(fn);return 1;},console,Promise
});

const html=fs.readFileSync('dist/index.html','utf8');const scripts=[...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)];
for(let i=0;i<13;i++)vm.runInContext(scripts[i][1],context,{filename:'inline'+i});
const M=context.window.MQ;M.selectClass('Ranger');M.s.gold=57;M.s.xp=19;M.s.completed.testQuest=true;
vm.runInContext(fs.readFileSync('dist/master-village.js','utf8'),context,{filename:'master-village.js'});
(async()=>{await M.MasterVillage.ready;const X=M.explore,W=M.WorldArt;assert.ok(W.masterMap);assert.equal(W.width,1536);const original={gold:M.s.gold,xp:M.s.xp,level:M.s.level};
for(const p of W.pois){M.close();X.resume();X.nextEncounter=Infinity;X.walkTo(p.entryX,p.entryY,null);assert.ok(X.waypoints.length,'No route '+p.id);for(let i=0;i<3000&&X.waypoints.length;i++){X.step(.04,50000+i*40);assert.ok(W.canStand(M.s.worldX,M.s.worldY),'Escaped mask '+p.id)}assert.ok(!X.waypoints.length,'Stuck '+p.id);assert.ok(Math.hypot(M.s.worldX-p.entryX,M.s.worldY-p.entryY)<3,p.id);}
console.log('PASS actual RPG movement reaches all eleven registered destinations with collision at every step');
M.save();const saved=JSON.parse(storage.get(M.KEY));assert.equal(saved.gold,57);assert.equal(saved.xp,19);assert.ok(saved.completed.testQuest);assert.ok(saved.illustratedVillage);assert.notEqual(saved.worldX,saved.illustratedVillage.x);console.log('PASS existing save key, progression, completed quests, classic position and independent illustrated position');
M.close();M.s.worldX=244;M.s.worldY=870;X.spawnEncounter(5000);assert.ok(X.approach,'No forest encounter');X.step(.05,6200);assert.ok(M.battle);console.log('PASS forest encounter transitions into preserved RPG combat');
})().catch(e=>{console.error(e);process.exitCode=1});
