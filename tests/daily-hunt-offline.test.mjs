import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
const path = f=>new URL('../'+f,import.meta.url);
test('daily-hunt release is local and does not boot or call the Players roster',()=>{
  assert.equal(existsSync(path('players')),false);
  for(const name of ['village-2d/index.html','combat/index.html','healer/index.html','alchemist-workshop/index.html',
    'alchemist-workshop/search-room.js','sluice-warden/index.html','sluice-warden/duel.js','west-forest/index.html',
    'west-forest/trail.mjs','badges/six-win.js','badges/todays-hunt.js']) {
    const source=readFileSync(path(name),'utf8');
    assert.doesNotMatch(source,/WillowmerePlayers|firebaseio[.]com|firebasedatabase[.]app|\/players\//i,name);
  }
  assert.doesNotMatch(readFileSync(path('village-2d/index.html'),'utf8'),/id="players"|shown in Players/);
});
