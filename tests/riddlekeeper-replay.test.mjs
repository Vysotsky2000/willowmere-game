import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import badge from '../badges/progress.js';
import moth from '../healer/moth-dialogue.js';
const source=readFileSync(new URL('../badges/book.js',import.meta.url),'utf8');
function mounted(hero){
 const listeners={};
 const host={innerHTML:'',querySelector:()=>null,addEventListener(k,v){listeners[k]=v;},removeEventListener(){}};
 const win={WillowmereBadgeProgress:badge,WillowmereMothDialogue:moth};
 vm.runInNewContext(source,{window:win});
 win.WillowmereBadgeBook.mount({root:host,read:()=>structuredClone(hero),write:s=>Object.assign(hero,s),name:'Test'});
 const click=action=>listeners.click({target:{closest:()=>({dataset:{badgeAction:action}})}});
 return {host,click};
}
test('Already-cured hero can earn the seventh badge without being scratched or gaining XP',()=>{
 const hero={story:{healerCatFreed:true},hp:3,xp:2};
 const {host,click}=mounted(hero);
 assert.match(host.innerHTML,/1 \/ 7 earned/);
 assert.match(host.innerHTML,/Try Moth’s riddles/);
 click('riddle-start');assert.match(host.innerHTML,/Alden’s notes · 0 \/ 3/);
 click('riddle-answer-1');assert.match(host.innerHTML,/Not quite/);
 click('riddle-answer-2');assert.match(host.innerHTML,/collar/);assert.equal(hero.hp,3);
 click('riddle-answer-0');assert.match(host.innerHTML,/1 \/ 3/);click('riddle-next');
 click('riddle-answer-0');assert.match(host.innerHTML,/2 \/ 3/);click('riddle-next');
 click('riddle-answer-1');assert.match(host.innerHTML,/Riddlekeeper earned/);
 assert.ok(badge.describe(hero).items.find(x=>x.id==='riddlekeeper').earned);
 assert.doesNotMatch(host.innerHTML,/Try Moth’s riddles/);
 assert.equal(hero.xp,2);assert.equal(hero.hp,3);assert.equal(hero.story.healerRescued,undefined);
});
test('Two possessed solves carry into post-cure practice, while pre-cure and Test Kit cannot use it',()=>{
 const hero={story:{healerCatFreed:false}};
 badge.riddle(hero,'bell');badge.riddle(hero,'whiskers');
 assert.doesNotMatch(mounted(hero).host.innerHTML,/Try Moth’s riddles/);
 hero.story.healerCatFreed=true;
 const {host,click}=mounted(hero);click('riddle-start');assert.match(host.innerHTML,/grow shorter/);
 click('riddle-answer-1');assert.match(host.innerHTML,/Riddlekeeper earned/);
 const kit={testKit:true,story:{healerCatFreed:true,mothRiddlesSolved:[]}};
 assert.doesNotMatch(mounted(kit).host.innerHTML,/Try Moth’s riddles/);
});
