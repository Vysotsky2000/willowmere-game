import test from 'node:test';
import assert from 'node:assert/strict';
import travel from '../west-forest/woodland-travel.js';

test('walking depends on Dex while mounted pace ignores Dex and follows Ride rank',()=>{
  const agile={stats:{DEX:18},skills:{Ride:1}}, steady={stats:{DEX:10},skills:{Ride:1}};
  assert(travel.pace(agile,false)>travel.pace(steady,false));
  assert.equal(travel.pace(steady,true),travel.pace(agile,true));
  assert(travel.pace({skills:{Ride:5}},true)>travel.pace(steady,true));
  assert.equal(travel.pace({stats:{DEX:'bad'}},false,180),180);
  assert(travel.pace({skills:{Ride:999}},true)<360);
});
test('a scrape is ignored; a sustained stop rolls once and re-arms after free movement',()=>{
  const hit=travel.contact();
  for(let n=0;n<10;n++)assert.equal(hit(.05,3,7,n*50),false);
  for(let n=0;n<3;n++)assert.equal(hit(.05,0,7,500+n*50),false);
  assert.equal(hit(.05,0,7,650),true);
  assert.equal(hit(.17,0,7,2200),false);
  assert.equal(hit(.02,5,7,2250),false);
  assert.equal(hit(.17,0,7,2400),true);
  assert.deepEqual(travel.impact(2,false,()=>.4),{die:9,bonus:2,dc:9,stayed:true});
  assert.equal(travel.impact(2,true,()=>.4).stayed,false);
  assert.equal(travel.impact(4,true,()=>.4).stayed,true);
});
