import assert from 'node:assert/strict';
import test from 'node:test';
import badges from '../badges/progress.js';
import art from '../badges/art.js';
import {advance,herd} from '../west-forest/herd.mjs';
import {advanceShoe,fitBracken} from "../west-forest/farrier-story.mjs";
import {art as packArt} from '../assets/collection-view.mjs';
const id='west-trail-rider',mill='mill-gatekeeper';
const badge=s=>badges.describe(s).items.find(i=>i.id===id);
const full=()=>({story:{westHerd:{started:true,trained:true,home:herd.map(h=>h.id)}}});

test('Trail rider needs three real stall returns and the completed riding lesson',()=>{
 const s={skills:{Ride:2}};
 advance(s,'start');assert.equal(badge(s).count,0);
 for(const [i,h] of herd.entries()){
  advance(s,'befriend',h.id);assert.equal(badge(s).count,i);
  advance(s,'return');assert.equal(badge(s).count,i+1);
  assert.equal(badge(s).earned,false);
  assert.equal(badges.pin(s,id),false);
 }
 assert.equal(advanceShoe(s,'measure',13),true);assert.equal(advanceShoe(s,'fit',13),true);
 assert.equal(fitBracken(s),true);
 assert.equal(badges.reveal(s,id),false);assert.equal(advance(s,'learn'),true);
 assert.equal(badge(s).earned,true);assert.equal(badge(s).count,4);
 assert.equal(s.skills.Ride,3);assert.equal(advance(s,'learn'),false);
 assert.equal(badges.describe(s).nextReveal,id);
 assert.equal(badges.reveal(s,id),true);assert.equal(badges.reveal(s,id),false);
 assert.equal(s.inventory,undefined);assert.equal(s.xp,undefined);
 assert.equal(art.url(id),'/badges/west-trail-rider.svg');
 assert.match(packArt({...badge(s),kind:'badge'}),/src="\/badges\/west-trail-rider\.svg"/);
});

test('An old qualified save is read only until a real reveal, then keeps one favorite across different badges',()=>{
 const s=full(),other={story:{westHerd:{started:true,trained:true,home:['bracken','bracken','goat']}}};
 const json=JSON.stringify(s);
 assert.equal(badge(s).earned,true);assert.equal(JSON.stringify(s),json);
 assert.equal(badge(other).count,1);assert.equal(badge(other).earned,false);
 assert.equal(badge({testKit:true,...s}).earned,false);
 assert.equal(badges.reveal({testKit:true,...s},id),false);
 assert.equal(badges.reveal(s,id),true);assert.equal(badges.pin(s,id),true);
 // Legacy areas can rewrite badgeBook. Independent medal acknowledgement persists.
 s.badgeBook={facts:['4x7'],foes:[],blocks:0,earned:[],seen:[],testStory:[],pinned:null};
 const restored=JSON.parse(JSON.stringify(s));
 assert.equal(badges.describe(restored).nextReveal,null);
 assert.equal(badges.describe(restored).pinned,id);
 assert.equal(badges.describe(other).pinned,null);
 assert.equal(badges.describe({...restored,testKit:true}).pinned,id);
 restored.story.sluiceWardenDefeated=true;restored.inventory={sluiceSeal:true};
 assert.equal(badges.pin(restored,mill),true);
 assert.equal(badges.describe(restored).pinned,mill);
 assert.equal(restored.westTrailRiderBadge.pinned,false);
 assert.equal(badges.pin(restored,id),true);
 assert.equal(badges.describe(restored).pinned,id);
 assert.equal(restored.millGatekeeperBadge.pinned,false);
 assert.equal(badges.pin(restored,null),true);
 assert.equal(badges.describe(restored).pinned,null);
});
