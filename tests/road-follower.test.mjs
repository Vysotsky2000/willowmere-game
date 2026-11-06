import {readFileSync} from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const nodes=[];function element(){const e={style:{},children:[],append(x){this.children.push(x)},setAttribute(){},remove(){this.removed=true}};nodes.push(e);return e;}
let scares=0;const c={window:{WillowmereMoonScare:{play(){scares++;return Promise.resolve();}}},document:{createElement:element,body:{append(){}}},Math};vm.createContext(c);vm.runInContext(readFileSync(new URL('../road-follower.js',import.meta.url),'utf8'),c);
const hero={x:500,y:500};const f=c.window.WillowmereRoadFollower.create({hero,quiet:()=>false,notify(){},attack(){}});f.tick(200,400,false);
let wrong=nodes.find(n=>n.onclick&&Number(n.textContent)%7);wrong.onclick({stopPropagation(){}});hero.x=800;
for(let i=0;i<100;i++)f.tick(.1,0,false);assert.equal(scares,0,'moving away escapes the remembered location');
while(true){const right=nodes.find(n=>n.onclick&&!n.removed&&Number(n.textContent)%7===0);if(!right)break;right.onclick({stopPropagation(){}});if(nodes[0].hidden)break;}
assert.equal(nodes[0].hidden,true,'six correct numbers dismiss the encounter');
console.log('PASS wrong-answer location escape and successful dismissal');
let check; c.window.WillowmereSkillChallenge={openQuick(config){check=config;}};
const h={x:500,y:500};const start=nodes.length;
const f2=c.window.WillowmereRoadFollower.create({hero:h,bushes:[{x:500,front:500}],quiet:()=>false,notify(){},attack(){}});f2.tick(200,400,false);
const hideButton=nodes.slice(start).find(n=>n.textContent==='Hide · maths + d20');hideButton.onclick();assert.ok(f2.isChecking());check.onComplete({success:true});assert.ok(f2.isHidden());
f2.tick(.1,0,false);h.x+=10;f2.tick(.1,10,false);assert.equal(f2.isHidden(),false,'Movement breaks concealment');
// Step outside the hunter's reach while the re-hide cooldown expires. Staying
// at the original hiding bush for nine seconds could legitimately get caught,
// making this cooldown test depend on the creature's random patrol direction.
h.x=1500;f2.tick(9,0,false);h.x=500;
hideButton.onclick();check.onComplete({success:true});for(let i=0;i<130;i++)f2.tick(.1,0,false);assert.equal(f2.isActive(),false,'Staying hidden escapes the creature');
console.log('PASS Hide roll pause, successful concealment, movement reveal and escape');
