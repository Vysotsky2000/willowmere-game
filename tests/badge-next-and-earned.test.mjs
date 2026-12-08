import {expandVillageBoot} from '../tools/village-boot.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import P from '../badges/progress.js';
import moth from '../healer/moth-dialogue.js';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
function show(hero,onMap){
 const listeners={};
 const host={innerHTML:'',querySelector:()=>null,addEventListener(k,v){listeners[k]=v;},removeEventListener(){}};
 const win={WillowmereBadgeProgress:P,WillowmereMothDialogue:moth};
 vm.runInNewContext(read('badges/book.js'),{window:win});
 win.WillowmereBadgeBook.mount({root:host,read:()=>structuredClone(hero),write:s=>Object.assign(hero,s),onMap});
 return {host,press:a=>listeners.click({target:{closest:()=>({dataset:{badgeAction:a}})}}),
  card:()=>host.innerHTML.match(/<section class="badge-next"[\s\S]+?<\/section>/)?.[0]};
}
test('Suggestion starts reachable, then follows genuine progress and does not expose the later story',()=>{
 const s={};
 assert.match(show(s).card(),/Roadwarden.*Look for roaming foes.*0 \/ 3/);
 P.roamWin(s,'slime',true);P.roamWin(s,'rat',true);
 assert.match(show(s).card(),/one more kind.*2 \/ 3/);
 assert.doesNotMatch(show({...s,story:{healerRescued:true}}).card(),/Find battles/);
 P.roamWin(s,'crow',true);
 P.math(s,7,3);P.math(s,7,4);P.math(s,7,5);
 assert.match(show(s).card(),/Sevens Scout.*7 × 6.*3 \/ 5/);
 assert.match(show(s).card(),/data-badge-action="practice-sevens-scout"/);
 assert.doesNotMatch(show(s).card(),/Garden Cartographer|Bellwraith/);
 assert.equal(show({...s,testKit:true}).card(),undefined);
});
test('Earned reveal is seen once only after acknowledgement, survives reopening, and leaves earlier saves intact',()=>{
 const s={story:{healerCatFreed:true},hp:3,xp:9};
 const a=show(s);assert.match(a.host.innerHTML,/Badge unlocked.*Friend of Moth/);
 assert.equal(P.describe(s).nextReveal,'friend-of-moth');
 const b=show(s);assert.match(b.host.innerHTML,/Badge unlocked.*Friend of Moth/);
 b.press('dismiss-earned');assert.doesNotMatch(b.host.innerHTML,/Badge unlocked/);
 assert.equal(P.describe(s).nextReveal,null);
 assert.doesNotMatch(show(s).host.innerHTML,/Badge unlocked/);
 assert.equal(s.hp,3);assert.equal(s.xp,9);
});
test('Practice completes into an earned moment without XP, rerolls, or a daily reset',()=>{
 const s={xp:11};
 for(const n of [3,4,5,6])P.math(s,7,n);
 const {host,press,card}=show(s);
 assert.match(card(),/Sevens Scout.*4 \/ 5/);
 press('practice-sevens-scout');
 assert.match(host.innerHTML,/7 × 7 = \?/);
 press('answer-49');
 assert.match(host.innerHTML,/Badge unlocked.*Sevens Scout/);
 press('dismiss-earned');assert.doesNotMatch(host.innerHTML,/Badge unlocked/);
 assert.equal(s.xp,11);
 assert.match(expandVillageBoot(read('village-2d/index.html')), /\/badges\/book\.js\?v=gentle-defense1/);
 assert.match(read('village-2d/index.html'),/\/badges\/book\.css\?v=badge5/);
});

test('A dedicated earned medal shows the same actual picture in the reveal and earned row',()=>{
 const s={story:{westHerd:{started:true,trained:true,home:['bracken','ripple','ember']},healerCatFreed:true}};
 const {host,press}=show(s),picture=/class="badge-study badge-study-image" src="\/badges\/west-trail-rider\.svg"/g;
 assert.equal([...host.innerHTML.matchAll(picture)].length,2);
 assert.doesNotMatch(host.innerHTML,/background-position:0% 150%/);
 assert.match(host.innerHTML,/<span aria-hidden="true" class="badge-study" style="background-position:50% 0%"><\/span>Friend of Moth/);
 press('dismiss-earned');
 assert.equal([...host.innerHTML.matchAll(picture)].length,1);
 assert.equal(P.describe(s).nextReveal,null);
});

test('Bellwraith practice stays available after earning Bellbreaker, without revealing it before the fight',()=>{
 const s={story:{cottageShadeDefeated:true}};
 const action=/Practise with Bellwraith’s echo/;
 for(let i=0;i<3;i++)P.shield(s);
 assert.equal(P.describe(s).items.find(x=>x.id==='bellbreaker').earned,true);
 assert.match(show(s).host.innerHTML,action);
 assert.doesNotMatch(show({...s,story:{}}).host.innerHTML,action);
 assert.doesNotMatch(show({...s,testKit:true}).host.innerHTML,action);
});

test('Roadwarden opens the real map connection when available, never in Test Kit',()=>{
 const s={};let opens=0;
 const view=show(s,()=>opens++);
 assert.match(view.card(),/Roadwarden.*Battle now.*Open Village Map/);
 view.press('roadwarden-map');
 assert.equal(opens,1);
 const kit=show({testKit:true},()=>opens++);
 assert.doesNotMatch(kit.host.innerHTML,/Open Village Map/);
 kit.press('roadwarden-map');
 assert.equal(opens,1);
});
