import test from 'node:test';
import assert from 'node:assert/strict';
import {advanceShoe,shoeState,gauge,sizes,workshop,prints,farrierLead,horseNote,
  nextLead,shoeObjective,trackNote} from '../west-forest/farrier-story.mjs';
import {progress,nextHorse} from '../west-forest/herd.mjs';
import {horseLead,rowanStage,advanceRowan} from '../west-forest/stable-boy.mjs';
import {firstRide} from '../west-forest/first-ride.mjs';
import {workshopPath} from '../west-forest/farrier-room.mjs';
import {anvil,smith,mare,roomFloor} from '../west-forest/farrier-paint.mjs';
import {pathTo,places,distance,clearLine,ground,feetFree} from '../west-forest/movement.mjs';

const horses=['bracken','ripple','ember'];
function profile(count=0) {
  return {xp:55,gold:72,hp:4,inventory:{millRootToken:true},
    shopOwned:{'runed-shield':true},equipment:{shield:'runed-shield'},skills:{Ride:2},
    story:{stableBoy:'trusted',healerRescued:true,westHerd:{
      started:true,home:horses.slice(0,count),following:[],trained:count===3}}};
}

test('The shoe keeps one measurement, pays nothing and never changes trust, herd or gear',()=>{
  for(const width of sizes) for(const count of [0,1,2,3]) {
    const save=profile(count),original=structuredClone(save);
    if(count===3)save.story.westRideDelivery=original.story.westRideDelivery='packed';
    const {left,right}=gauge(width);
    assert.equal(left+right,width);
    assert.equal(sizes.filter(w=>w===left+right).length,1);
    assert.ok(left>=5&&right<=8);
    assert.equal(advanceShoe(save,'fit',width),false);
    assert.equal(advanceShoe(save,'measure',0),false);
    assert.equal(advanceShoe(save,'measure',width),true);
    assert.equal(advanceShoe(save,'measure',width),false);
    const resumed=JSON.parse(JSON.stringify(save));
    assert.deepEqual(shoeState(resumed),{width,fitted:false});
    for(const other of sizes.filter(n=>n!==width)) {
      assert.equal(advanceShoe(resumed,'fit',other),false);
      assert.equal(advanceShoe(resumed,'measure',other),false);
      assert.deepEqual(resumed,save);
    }
    assert.equal(advanceShoe(resumed,'fit',width),true);
    assert.equal(advanceShoe(resumed,'fit',width),false);
    assert.equal(advanceShoe(resumed,'measure',width),false);
    const loaded=JSON.parse(JSON.stringify(resumed));
    assert.deepEqual(shoeState(loaded),{width,fitted:true});
    assert.deepEqual(loaded,{...original,story:{...original.story,westFarrier:{version:1,width,fitted:true}}});
    assert.equal(rowanStage(loaded),'found');
    assert.equal(firstRide(loaded),firstRide(original));
    assert.deepEqual(nextHorse(progress(loaded)),nextHorse(progress(original)));
    assert.ok(horseNote(progress(loaded),shoeState(loaded)).includes(trackNote));
    if(count===3)assert.equal(nextLead(progress(loaded)).id,null);
  }
  const other={story:{westFarrier:{version:4,width:11,fitted:true}}};
  assert.equal(advanceShoe(other,'measure',13),false);
  assert.equal(advanceShoe(null,'fit',11),false);
});

test('Cottage access never spends or repeats the one-time loft reset for an older hero',()=>{
  for(const count of [0,1,2,3]) for(const barnAt of [0,1,2]) {
    let s=profile(count);
    if(count===3)s.story.westRideDelivery='delivered';
    const original=structuredClone(s);
    for(let step=0;step<3;step++) {
      if(step===barnAt) {
        assert.equal(rowanStage(s),'found');
        const pre=structuredClone(s);
        assert.ok(advanceRowan(s,'found','trusted'));
        assert.deepEqual(s,{...pre,story:{...pre.story,stableRaftersV1:true}});
      }
      if(step<2)assert.ok(advanceShoe(s,step?'fit':'measure',13));
      s=JSON.parse(JSON.stringify(s));
      assert.equal(rowanStage(s),step>=barnAt?'trusted':'found');
    }
    assert.equal(advanceRowan(s,'found','trusted'),false);
    assert.equal(advanceShoe(s,'fit',13),false);
    assert.deepEqual(s,{...original,story:{...original.story,stableRaftersV1:true,
      westFarrier:{version:1,width:13,fitted:true}}});
  }
});

test('Rowan directs the hero to a real path, leaving required stalls and late delivery intact',()=>{
  const unknown=progress({}),q=progress(profile());
  const lead=(q,shoe,delivery)=>farrierLead(horseLead(q,false,delivery),q,shoe,false,delivery);
  assert.equal(lead(unknown).target,'innerStalls');
  assert.match(lead(unknown).clue,/stalls.*farrier’s cottage/);
  assert.equal(lead(q).target,'roomExit');
  assert.match(lead(q).clue,/farrier’s cottage/);
  assert.match(lead(q,{fitted:true}).clue,/split oak/);
  const following={...q,following:['bracken']};
  assert.equal(lead(following).target,'innerStalls');
  assert.equal(nextLead(following).id,'home');
  assert.equal(nextLead(unknown).id,'home');
  assert.equal(shoeObjective(q,null,false,'forest',false),undefined);
  assert.equal(shoeObjective(q,null,true,'stable',false)[0],'gate');
  assert.equal(shoeObjective(q,null,true,'forest',false)[0],'farrier');
  assert.equal(shoeObjective(q,{fitted:false},false,'forest',false)[0],'farrier');
  assert.equal(shoeObjective(q,{fitted:true},true,'forest',true)[0],'prints');
  assert.equal(shoeObjective(following,null,true,'stable',false),undefined);
  assert.match(lead(progress(profile(3)),null,'packed').clue,/feed/);
  assert.equal(nextLead(progress(profile(3))).id,null);
  assert.match(lead(progress(profile(3)),null,'delivered').clue,/farrier/);
  assert.match(lead(progress(profile(3)),null,'ready').clue,/feed/);
  assert.equal(shoeObjective(progress(profile(3)),null,true,'forest',true),undefined);
  for(const i of [0,1,2]) {
    const partial=progress(profile(i));
    const next=nextLead(partial).horse;
    assert.equal(next.id,horses[i]);
    assert.ok(lead(partial).clue.includes(next.name));
    assert.ok(lead(partial).clue.includes('farrier’s cottage'));
    assert.equal(nextLead(partial).id,['oak','pool','glade'][i]);
  }
});

test('The western eave, old hitching peg, hoofprints and three wild approaches share the normal road',()=>{
  assert.ok(distance(places.hut,workshop)>52);
  const origin={x:1492,y:482},untouched=new Set();
  assert.equal(places.hut.x,418);
  assert.equal(places.hut.y,239);
  for(const i of [0,1,2]) {
    const h=nextHorse(progress(profile(i)));
    const props=[{...h,rx:19,ry:6}];
    const free=(x,y)=>feetFree('forest',x,y,props,untouched);
    for(const [start,goal] of [[origin,workshop],[origin,places.hut],[workshop,prints],
      [workshop,places.hut],[prints,places.home],[workshop,places.home]]) {
      const route=pathTo('forest',start,goal,props,untouched);
      assert.ok(route?.length);
      let a=start;
      for(const b of route) {assert.ok(clearLine(a,b,free));a=b;}
    }
    let found=false;
    for(let k=0;k<12;k++) {
      const angle=k*Math.PI/6,end={x:h.x+31*Math.cos(angle),y:h.y+31*Math.sin(angle)};
      if(!clearLine(end,h,(x,y)=>ground('forest',x,y,untouched)))continue;
      if(pathTo('forest',prints,end,props,untouched)?.length) {found=true;break;}
    }
    assert.ok(found,h.id);
  }
});

test('Standing at, behind and beside each painted object respects the separate foot boundaries',()=>{
  const start={x:170,y:427};
  for(const o of [anvil,smith,mare]) {
    assert.equal(roomFloor(o.x,o.y),false);
    assert.deepEqual(workshopPath(start,o),[]);
    for(const [x,y] of [[o.x+o.rx+3,o.y],[o.x-o.rx-3,o.y],[o.x,o.y+o.ry+3],[o.x,o.y-o.ry-3]]) {
      if(x<15)continue; // The anvil is flush to the left wall.
      assert.ok(workshopPath(start,{x,y}).length,[x,y]);
    }
  }
  assert.deepEqual(workshopPath(start,{x:301,y:145}),[]);
  assert.deepEqual(workshopPath(start,{x:38,y:244}),[]);
  for(let x=15;x<386;x+=12)for(let y=266;y<533;y+=12) {
    if(!roomFloor(x,y))continue;
    let before=start;
    const route=workshopPath(start,{x,y});
    assert.ok(route.length);
    for(const p of route){assert.ok(clearLine(before,p,roomFloor));before=p;}
  }
});

test('Bracken needs the completed Ripple job and three returned horses; fits once and survives reload',async()=>{
  const {fitBracken}=await import('../west-forest/farrier-story.mjs');
  const {advance,canBeginLesson,herd}=await import('../west-forest/herd.mjs');
  const s={story:{anotherQuest:'kept'},skills:{Ride:2}};
  assert.ok(advance(s,'start'));
  assert.ok(advanceShoe(s,'measure',13));
  assert.equal(fitBracken(s),false);
  assert.ok(advanceShoe(s,'fit',13));
  for (const h of herd) {
    assert.ok(advance(s,'befriend',h.id));
    assert.equal(fitBracken(s),false, 'following is not home');
    assert.ok(advance(s,'return'));
  }
  assert.equal(canBeginLesson(s),false);
  assert.equal(advance(s,'learn'),false);
  assert.ok(fitBracken(s));
  assert.equal(fitBracken(s),false);
  assert.deepEqual(shoeState(s),{width:13,fitted:true});
  const resumed=JSON.parse(JSON.stringify(s));
  assert.equal(resumed.story.anotherQuest,'kept');
  assert.equal(resumed.skills.Ride,2);
  assert.equal(canBeginLesson(resumed),true);
  assert.ok(advance(resumed,'learn'));
  assert.equal(resumed.skills.Ride,3);
  assert.equal(canBeginLesson(resumed),false);
  delete resumed.story.westFarrier;
  assert.equal(progress(resumed).trained,true,'legacy training is not revoked');
  assert.equal(advance(resumed,'learn'),false);
});

test('farrier interaction explicitly fits Bracken and gives a next step',async()=>{
  const {openWorkshop}=await import('../west-forest/farrier-room.mjs?v=bracken-shoe1');
  const {fitBracken}=await import('../west-forest/farrier-story.mjs');
  const {canBeginLesson}=await import('../west-forest/herd.mjs');
  const data={story:{westHerd:{started:true,home:['bracken','ripple','ember']},
    westFarrier:{version:1,width:13,fitted:true}}};
  const voice={setAttribute(){}}, hud={querySelector(){return null;}}, moving={};
  const root={dataset:{},setAttribute(){},querySelector(sel){return {'.farrier-voice':voice,'.farrier-hud':hud,'.moving-shoe':moving}[sel];}};
  const prior=globalThis.document;
  const priorWindow=globalThis.window;
  try {
    globalThis.window={};
    globalThis.document={createElement:()=>root,querySelector:()=>({append(){}}),
      body:{classList:{add(){}}},addEventListener(){}};
    openWorkshop({images:{},shoe:shoeState(data),quest:progress(data),
      lessonReady:false,save:action=>action==='bracken' && fitBracken(data)});
    assert.equal(root.dataset.stage,'bracken');
    assert.match(hud.innerHTML,/Shoe Bracken/);
    assert.equal(canBeginLesson(data),false);
    root.onclick({target:{closest:()=>({dataset:{do:'bracken'}})}});
    assert.equal(root.dataset.stage,'bracken-done');
    assert.match(hud.innerHTML,/West Stable/);
    assert.equal(canBeginLesson(data),true);
  } finally {globalThis.document=prior;globalThis.window=priorWindow;}
});

test('Missing horse leads give a search clue, not a route action',()=>{
  for (const count of [0,1,2]) {
    const q=progress(profile(count)),lead=nextLead(q);
    assert.equal(lead.horse.id,horses[count]);
    assert.match(lead.hint,/hoofprints/);
    assert.equal(lead.label,undefined);
  }
  const following=progress(profile());following.following=['bracken'];
  assert.deepEqual(nextLead(following),{id:'home',hint:'Take your horses to the stalls.',label:'To West Stable'});
  assert.equal(nextLead(progress(profile(3))).id,null);
});
