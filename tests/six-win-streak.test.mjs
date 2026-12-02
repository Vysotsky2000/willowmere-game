import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import streak from '../badges/six-win.js';
import badges from '../badges/progress.js';

const noon = n => new Date(2026, 9, n, 12);
const medals = save => badges.describe(save).items.filter(b=>b.kind==='Streak'&&b.earned).map(b=>b.id);

test('six defeated enemies complete a local date once, across reload and the month boundary',()=>{
  let save={};
  for(let n=1;n<=14;n++){
    const date=noon(24+n);
    const wins=streak.record(save,'pack-A-'+n,3,date);
    assert.deepEqual([wins.victories,wins.current,wins.completed],[3,n-1,false]);
    save=JSON.parse(JSON.stringify(save));
    assert.equal(streak.record(save,'pack-A-'+n,3,date).victories,3);
    const full=streak.record(save,'pack-B-'+n,3,date);
    assert.deepEqual([full.victories,full.current,full.completed],[6,n,true]);
    assert.equal(streak.record(save,'another-'+n,1,date).completed,false);
    assert.deepEqual(medals(save),[3,7,14].filter(day=>day<=n).map(day=>'six-win-'+day));
  }
  assert.equal(streak.status(save,noon(39)).current,14);
  assert.deepEqual([streak.status(save,noon(40)).current,streak.status(save,noon(40)).best],[0,14]);
  delete save.badgeBook; // Older Badge Book writers can omit unfamiliar IDs.
  assert.deepEqual(medals(save),['six-win-3','six-win-7','six-win-14']);
  assert.equal(streak.record(save,'first-back',2,noon(40)).victories,2);
  assert.equal(streak.status({},noon(40)).best,0);
});
test('leave a partial pack, tutorial, test run or reward-free replay without earning a day',()=>{
  for(const hp of [3,0]){
    const pack={members:[{hp:0},{hp:0},{hp:1}]};
    assert.equal(streak.countBattle({hp,pack}),0);
  }
  assert.equal(streak.countBattle({hp:0,pack:{members:[{hp:0},{hp:0},{hp:0}]}}),3);
  assert.equal(streak.countBattle({hp:0}),1);
  assert.equal(streak.countBattle({hp:2}),0);
  for(const search of ['?tutorial=1','?qa=1','?debug','?test=1','?replay=1','?practice=1'])
    assert.equal(streak.gameMode(search),false);
  for(const [save,id,amount] of [[{testKit:true},'abc',1],[{},'',1],[{},'a',0]]){
    assert.equal(streak.record(save,id,amount),null);
    assert.equal(save.sixWinStreak,undefined);
  }
});
test('Firebase rule allowlist covers exactly the shared badge catalog',()=>{
  const rules=JSON.parse(readFileSync(new URL('../players/database.rules.json',import.meta.url)));
  const validator=rules.rules.players.$uid.achievements.$id['.validate'];
  const ids=validator.match(/\^\(([^)]+)\)\$/)[1].split('|');
  assert.deepEqual(ids.sort(),badges.catalog.filter(b=>!b.localOnly).map(b=>b.id).sort());
});

test('old saves light only known weekdays, including across a Sunday, and retain a proven good week',()=>{
  const sat=new Date(2026,11,5,12),sun=new Date(2026,11,6,12),mon=new Date(2026,11,7,12);
  const day=streak.status({},sat).day;
  const legacy={sixWinStreak:{day,completedDay:day,current:5,best:5,victories:6}};
  assert.deepEqual(streak.status(legacy,sun).lights,[false,true,true,true,true,true,false]);
  assert.equal(streak.status(legacy,mon).weeklyDays,0);
  assert.equal(streak.record(legacy,'first-back',1,mon).regularEarned,true);
  delete legacy.badgeBook;
  assert(badges.describe(legacy,true).items.find(b=>b.id==='village-regular').earned);
  assert(!badges.describe(legacy).items.some(b=>b.id==='village-regular'));
  // Five consecutive days split 3/2 over Monday do not earn a weekly medal.
  const split={sixWinStreak:{day:day+3,completedDay:day+3,current:5,best:5,victories:6}};
  assert.equal(streak.status(split,new Date(2026,11,8,12)).regularEarned,false);
});
