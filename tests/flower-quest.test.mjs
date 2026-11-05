import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const village=readFileSync(new URL('../dist/village-2d/index.html',import.meta.url),'utf8');
function between(start,end){
  const a=village.indexOf(start),b=village.indexOf(end,a+start.length);
  assert(a>=0&&b>a,`missing quest block: ${start}`);
  return village.slice(a,b);
}

// Exercise the actual quest handler and dialogue functions, without a browser
// or writes to a real character save.
let saved={story:{},inventory:{},gold:12},panel;
const context={
  readProgress:()=>structuredClone(saved),
  saveProgress:s=>{saved=structuredClone(s);},
  questPanel:(title,line,art,choices)=>{panel={title,line,art,choices};},
  villagerArt:'/assets/portrait-flower-villager-v1.webp'
};
const functions=between('function inspectFlowerVillager(){','function askFlowerVillager(){');
const accept=between("if(action==='villager-accept'){","if(action==='villager-question')");
runInNewContext(`${functions}\nfunction acceptQuest(action){${accept}}\nthis.inspect=inspectFlowerVillager;this.accept=acceptQuest;`,context);

context.inspect();
assert(panel.choices.some(c=>c.action==='villager-accept'),'unaccepted quest offers a real accept action');
context.accept('villager-accept');
assert.equal(saved.story.villagerFlowerAsked,true,'accepting persists the active quest');
assert.match(panel.title,/A flower for a favour/,'acceptance shows a distinct acknowledged state');
assert.match(panel.line,/Garrick|river/i,'Nell tells the player where to go');
assert(!panel.choices.some(c=>c.action==='villager-accept'),'no false reaccept loop after acceptance');
assert(panel.choices.some(c=>c.action==='close'),'hero can leave to collect the flower');

context.inspect();
assert(!panel.choices.some(c=>c.action==='villager-accept'),'accepted state survives reopening the dialogue');
saved.inventory.villagerFlower=true;
context.inspect();
assert(panel.choices.some(c=>c.action==='villager-deliver'),'returning with a flower offers delivery');

saved.story.villagerMotiveKnown=true;
saved.inventory.villagerFlower=false;
context.inspect();
assert.match(panel.line,/bargain still stands/,'knowing Nell’s motive does not cancel the quest');
assert(!panel.choices.some(c=>c.action==='villager-accept'),'motive dialogue stays in the accepted state');

console.log('PASS Nell flower quest: acceptance acknowledged, persisted, directed, and deliverable');
