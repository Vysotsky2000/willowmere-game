import test from 'node:test';
import assert from 'node:assert/strict';
import raid from '../shop/forge-raid.js';
import inventory from '../assets/willowmere-inventory.js';
import campaign from '../village-campaign.js';

test('the Root Map chapter, open door and rescue have independent save gates',()=>{
 const save={story:{},gold:17,xp:46,torrenOrders:{watch:3}};
 assert.equal(raid.phase(save),'quiet');
 save.story.libraryQuestComplete=true;
 assert.equal(campaign.canEnter(save,'shop'),false);
 Object.assign(save.story,{shopDoorOpen:true,outfitterQuest:'active',outfitterStage:1,outfitterBench:{groups:2}});
 assert.equal(campaign.canEnter(save,'shop'),true);
 const old=structuredClone(save);
 assert.equal(raid.transition(save,'ropes','free'),false);
 assert.ok(raid.transition(save,'raid','ropes'));
 const restored=JSON.parse(JSON.stringify(save));
 assert.equal(raid.transition(restored,'raid','ropes'),false);
 assert.ok(raid.transition(restored,'ropes','free'));
 assert.equal(raid.transition(restored,'ropes','free'),false);
 delete restored.story.forgeRescue;assert.deepEqual(restored,old);
});
test('taunts distinguish an equipped wooden blade, a carried bow and a legacy cellar rat victory',()=>{
 const s={weapon:0,shopOwned:{shortbow:true},story:{tavernRatsCleared:true}};
 assert.match(raid.line(s,'hook',inventory.wornId(s,'weapon')),/twig/);
 assert.doesNotMatch(raid.line(s,'bristle'),/Rat King/);
 inventory.equip(s,'shortbow');
 assert.doesNotMatch(raid.line(s,'hook',inventory.wornId(s,'weapon')),/twig/);
 s.shopOwned['duke-needle']=true;assert.match(raid.line(s,'bristle'),/Rat King/);
});
test('forge cards offer unique choices and mostly cross tens, including each opening move',()=>{
 for(let i=0;i<20;i++){
  const cards=raid.deck();assert.equal(new Set(cards.map(c=>c.a+'-'+c.b)).size,cards.length);
  assert.ok(cards[0].a%10<cards[0].b);
  assert.ok(cards.slice(0,3).filter(c=>c.a%10<c.b).length>=2);
  for(const c of cards){
   assert.ok(c.a>=10&&c.a<=99&&c.b>0&&c.b<=9);
   assert.equal(c.answer,c.a-c.b);assert.ok(c.choices.includes(c.answer));
   assert.equal(new Set(c.choices).size,3);
   assert.ok(c.choices.every(choice=>Number.isInteger(choice)&&choice>0&&choice<c.a),
    'all choices could come from taking teeth away');
   if(c.a%10>0&&c.a%10<c.b)assert.ok(c.choices.includes(c.a-c.a%10),
    'stopping at the tens boundary is a meaningful wrong answer');
  }
 }
});

test('existing repaired saves keep trading and the Bellkeeper handoff',()=>{
 const save={story:{libraryQuestComplete:true,outfitterQuestComplete:true},gold:22};
 const before=structuredClone(save);
 assert.equal(raid.phase(save),'free');
 assert.equal(raid.transition(save,'raid','ropes'),false);
 assert.deepEqual(save,before);
});
