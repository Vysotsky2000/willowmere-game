import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
import vm from 'node:vm';

const root=new URL('../',import.meta.url);
const read=path=>readFileSync(new URL(path,root),'utf8');
const follower=read('dist/road-follower.js');
const village=read('dist/village-2d/index.html');
const combat=read('dist/combat/index.html');
const scare=read('dist/moon-scare.js');

const nodes=[];
const element=()=>{
  const e={style:{},hidden:false,children:[],append(x){this.children.push(x);},remove(){this.removed=true;},setAttribute(){}};
  nodes.push(e);return e;
};
let apparition=null,attacks=0;
const sandbox={
  window:{WillowmereMoonScare:{play(options){apparition=options;return Promise.resolve(true);}}},
  document:{createElement:element,body:{append(){}}},Math,
};
vm.createContext(sandbox);
vm.runInContext(follower,sandbox);
const hero={x:500,y:500};
const stalker=sandbox.window.WillowmereRoadFollower.create({hero,quiet:()=>false,notify(){},attack(){attacks++;}});
assert.equal(stalker.isActive(),false,'stalker begins inactive');
stalker.tick(200,450,false);
assert.equal(stalker.isActive(),true,'walking triggers the separate stalker event');
hero.x=650;hero.y=460;
stalker.tick(.016,0,false);
await new Promise(resolve=>setImmediate(resolve));
assert.equal(attacks,1,'a capture calls the special callback exactly once');
assert.equal(stalker.isActive(),false,'stalker stops after the capture');
assert.equal(apparition.image,'/assets/night-witness-face-v1.webp','stalker uses the new uncanny portrait');

assert.ok(village.includes('!roadFollower.isActive()&&moved>.01'),'ordinary random fights stop while stalker roams');
assert.ok(!village.includes("pool.push('moonshade')"),'Moon Shade is not a random outdoor encounter');
assert.ok(village.includes('attack:witnessCaptured'),'capture dispatches blackout/choice rather than standard combat');
assert.ok(village.includes("if(Number(state.weapon)<2||!Number.isFinite(Number(state.weapon)))"),'an iron sword is required');
assert.ok(village.includes('Math.min(2,xpBefore)'),'XP loss is capped to two');
assert.ok(village.includes("sessionStorage.setItem('willowmere-healer-wake','1')"),'rescued healer wake is preserved');
assert.ok(village.includes("hero.x=260;hero.y=216"),'altar wake has its own position');
assert.ok(village.includes("launchEncounter('night-witness')"),'strong weapons unlock a deliberate boss fight');
assert.ok(combat.includes("'night-witness':{name:\"The Night Witness\""),'boss has dedicated combat stats');
assert.ok(combat.includes("villageEncounter==='night-witness'&&Number(M.s.weapon)<2"),'the combat URL cannot bypass the iron-sword gate');
assert.ok(combat.includes("var xpLoss=witness?Math.min(2"),'losing the boss fight uses the same minor XP penalty');
assert.ok(combat.includes("sessionStorage.setItem('willowmere-altar-wake','1')"),'boss defeat without healer wakes at the altar');
assert.ok(scare.includes('options.image||image'),'special scare artwork does not replace indoor art');

for(const [name,html] of [['village',village],['combat',combat]]){
  const scripts=[...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)].map(match=>match[1]).filter(Boolean);
  for(const [index,script] of scripts.entries())new vm.Script(script,{filename:`${name}-${index}.js`});
}
const asset=statSync(new URL('dist/assets/night-witness-face-v1.webp',root));
assert.ok(asset.size>10000&&asset.size<2_000_000,'transparent scare asset exists and is web-sized');
console.log('PASS Night Witness capture, sword gate, XP/respawn rules, dedicated battle, asset, inline scripts');
