import test from 'node:test';
import assert from 'node:assert/strict';
import campaign from '../village-campaign.js';

test('a rescued Torren offers the compass to existing saves without changing their gates or rewards',()=>{
 const old={gold:20,xp:6,inventory:{riverPerch:true},story:{libraryQuestComplete:true,forgeRescue:'ropes'}};
 assert.equal(campaign.compassAvailable(old),false);
 for(const story of [{forgeRescue:'free'},{outfitterQuestComplete:true}]){
  const s={...structuredClone(old),story:{...story}},original=structuredClone(s);
  assert.equal(campaign.compassAvailable(s),true);
  const before=campaign.describe(s);
  assert.equal(campaign.keepSisterCompass(s),true);
  assert.equal(campaign.keepSisterCompass(s),false);
  assert.equal(campaign.describe(s).next,before.next);
  assert.deepEqual(campaign.describe(s).houses,before.houses);
  assert.equal(s.gold,original.gold);assert.equal(s.xp,original.xp);
  assert.deepEqual(s.inventory,{...original.inventory,sisterCompass:true});
  assert.deepEqual(s.story,{...original.story,sisterCompass:true});
 }
 assert.equal(campaign.compassAvailable({...old,testKit:true,story:{forgeRescue:'free'}}),false);
 assert.equal(campaign.compassAvailable({story:{outfitterQuestComplete:true,cottageComplete:true}}),false);
});

test('the optional compass recap only remembers witnessed scenes, independent of the main trail',()=>{
 const s={story:{forgeRescue:'free'}};
 assert.equal(campaign.sisterLead(s),null);
 campaign.keepSisterCompass(s);
 const compassRecap='You remember your sister giving you the brass compass.';
 for(const flag of ['outfitterQuestComplete','cottageComplete','alchemistWorkshopComplete','gardenRootsComplete','sluiceWardenDefeated']){
  s.story[flag]=true;
  assert.equal(campaign.describe(s).sisterLead,compassRecap);
 }
 assert.equal(campaign.sisterLead({story:{sluiceWardenDefeated:true}}),null);
 s.story.compassMemoryTaken=true;
 assert.equal(campaign.sisterLead(s),'You still have her compass. You can’t remember her face.');
 assert.equal(campaign.sisterLead({...s,testKit:true}),null);
});
