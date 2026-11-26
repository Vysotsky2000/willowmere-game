import test from 'node:test';
import assert from 'node:assert/strict';
import badges from '../badges/progress.js';
import art from '../badges/art.js';

const id='mill-gatekeeper';
const didWin=()=>({story:{sluiceWardenDefeated:true},inventory:{sluiceSeal:true}});
const item=s=>badges.describe(s).items.find(x=>x.id===id);

test('The original seal and win backfill the illustrated badge once, without awarding a second seal',()=>{
 const hero=didWin();
 assert.equal(item(hero).count,1);
 assert.equal(item(hero).earned,true);
 assert.equal(badges.describe(hero).nextReveal,id);
 assert.equal(badges.reveal(hero,id),true);
 const reload=JSON.parse(JSON.stringify(hero));
 assert.equal(badges.describe(reload).nextReveal,null);
 assert.equal(badges.reveal(reload,id),false);
 assert.deepEqual(reload.inventory,{sluiceSeal:true});
 assert.deepEqual(reload.story,{sluiceWardenDefeated:true});
 assert.match(art.url(id),/^data:image\/svg\+xml,/);
});

test('Neither the quest clue, a lone legacy flag, nor a practice preview earns a badge',()=>{
 for(const hero of [{},{inventory:{millRootToken:true}},{story:{sluiceWardenDefeated:true}},{inventory:{sluiceSeal:true}}]){
  assert.equal(item(hero).earned,false);
  assert.equal(badges.pin(hero,id),false);
  assert.equal(badges.reveal(hero,id),false);
 }
 const inspectedExistingHero={...didWin(),testKit:true};
 assert.equal(badges.describe(inspectedExistingHero).nextReveal,null);
 assert.equal(badges.reveal(inspectedExistingHero,id),false);
});

test('A cached area can rewrite classic facts without wiping the milestone, seen state or favorite',()=>{
 const hero=didWin();
 assert(badges.pin(hero,id));
 assert(badges.reveal(hero,id));
 // The old progress script rewrites its owned badgeBook blob, not the root save.
 hero.badgeBook={facts:['4x7'],foes:[],blocks:0,earned:[],seen:[],testStory:[],pinned:null};
 assert.equal(badges.describe(hero).pinned,id);
 assert.equal(badges.describe(hero).nextReveal,null);
 assert.equal(badges.describe(hero).items.find(x=>x.id==='sevens-scout').count,1);
 assert.equal(badges.sync(hero),false);
 hero.story.healerCatFreed=true;
 assert(badges.pin(hero,'friend-of-moth'));
 assert.equal(badges.describe(hero).pinned,'friend-of-moth');
 assert(badges.pin(hero,null));
 assert.equal(badges.describe(hero).pinned,null);
 assert.equal(badges.describe(hero).nextReveal,'friend-of-moth');
});
