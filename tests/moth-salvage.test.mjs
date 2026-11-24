import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import salvage from '../healer/moth-salvage.js';
import riverFishing from '../assets/river-fishing.js';
import haunting from '../healer/haunting.js';
const html=readFileSync(new URL('../healer/index.html',import.meta.url),'utf8');

test('Moth’s keepsakes are gated by his cure, per hero, persistent, and rewarded once',()=>{
 let hero={xp:9,story:{healerShades:7}},other={story:{healerCatFreed:true}};
 assert.equal(salvage.stage(hero.story),'locked');
 assert.equal(salvage.accept(hero.story),false);
 assert.equal(salvage.collect(hero.story,'journal'),undefined);
 hero.story.healerCatFreed=true;
 assert.equal(salvage.stage(hero.story),'offer');
 assert.equal(salvage.at(hero.story,'journal'),undefined);
 assert.equal(salvage.accept(hero.story),true);
 assert.equal(salvage.accept(hero.story),false);
 assert.equal(salvage.collect(hero.story,'medicineChest').id,'bell');
 assert.equal(salvage.collect(hero.story,'medicineChest'),undefined);
 assert.equal(salvage.turnIn(hero),false);
 hero=JSON.parse(JSON.stringify(hero));
 assert.deepEqual(salvage.missing(hero.story).map(x=>x.id),['ribbon']);
 assert.equal(salvage.collect(hero.story,'journal').id,'ribbon');
 assert.equal(salvage.turnIn(hero),true);
 assert.equal(salvage.turnIn(hero),false);
 assert.equal(salvage.stage(hero.story),'done');
 assert.equal(hero.xp,12);
 assert.equal(hero.story.healerRescued,undefined);
 assert.equal(salvage.stage(other.story),'offer');
});

test('Cottage handlers preserve original journal and chest alongside optional pickups',()=>{
 let hero={xp:13,story:{healerCatFreed:true,healerChestSearched:true}},dialog,reads=0,chests=0;
 const ctx={read:()=>hero,save:s=>{hero=structuredClone(s);},mothSalvage:salvage,riverFishing,toast(){},
  openDialog:(title,text,choices)=>{dialog={title,text,choices};}};
 const start=html.indexOf(' function curedMoth('),end=html.indexOf(' function speakCat(',start);
 vm.runInNewContext(html.slice(start,end),ctx);
 ctx.checkMothKeepsake('journal',()=>reads++);assert.equal(reads,1);
 ctx.curedMoth();assert.equal(dialog.title,'Moth’s missing treasures');dialog.choices[0].act();
 assert.match(dialog.text,/journal.*chest/i);
 ctx.checkMothKeepsake('journal',()=>reads++);dialog.choices[1].act();assert.equal(reads,2);
 ctx.checkMothKeepsake('journal',()=>reads++);dialog.choices[0].act();
 assert.equal(dialog.title,'Blue ribbon');
 ctx.checkMothKeepsake('medicineChest',()=>chests++);dialog.choices[1].act();assert.equal(chests,1);
 ctx.checkMothKeepsake('medicineChest',()=>chests++);dialog.choices[0].act();
 assert.equal(dialog.title,'Brass bell');assert.match(dialog.text,/both keepsakes/);
 ctx.curedMoth(); const give=dialog.choices[0].act;give();give();
 assert.equal(hero.xp,16);assert.equal(hero.story.healerChestSearched,true);
 ctx.curedMoth();assert.deepEqual(Array.from(dialog.choices,c=>c.label),['Pet him','Scratch behind his ears','Pull his tail']);
 dialog.choices[2].act();assert.equal(dialog.title,'A very clear no');assert.match(dialog.text,/out of reach/);
 assert.equal(hero.xp,16);
});

test('Moving shadows travel on the floor below the hero, respect accessibility, and end at the rescue',()=>{
 const a=haunting.sample(1450),b=haunting.sample(3420);
 assert.equal(a.length,1);assert.equal(b.length,1);assert.ok(b[0].x>a[0].x+140);
 assert.equal(haunting.sample(0).length,0);
 assert.ok(haunting.sample(1800,{subtle:true})[0].opacity<haunting.sample(1800)[0].opacity);
 assert.deepEqual(haunting.sample(2200,{reduced:true}),[]);
 assert.deepEqual(haunting.sample(5000,{enabled:false}),[]);
 assert.match(html,/enabled:!progress.healerRescued&&scareMode!==\x27off\x27,reduced:calm/);
 assert.ok(html.indexOf('g.drawImage(map,0,0,W,H)')<html.indexOf('haunting.draw(g,'));
 assert.ok(html.indexOf('haunting.draw(g,')<html.indexOf('WillowmereAppearance.draw(g,'));
});
