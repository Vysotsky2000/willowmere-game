import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source=fs.readFileSync(new URL('../tavern/index.html',import.meta.url),'utf8');
const start=source.indexOf('function tavernObjective(story)');
const end=source.indexOf('function render(now)',start);
assert.ok(start>0&&end>start);
const objective=vm.runInNewContext(source.slice(start,end)+'\ntavernObjective');

test('a Last Candle objective stays concise and tracks the real progression',()=>{
  const story={};
  assert.match(objective(story).hint,/cellar/);
  story.tavernRatScoutsDefeated=true;
  assert.match(objective(story).hint,/sacks.*bottom right/);
  assert.equal(objective(story).target,'pantry');
  story.tavernRatsCleared=true;
  assert.equal(objective(story).target,'cellar');
  story.tavernClueRead=true;
  assert.equal(objective(story).target,'candle');
  story.tavernShadeCleared=true;
  assert.equal(objective(story).target,'mara');
  for(const wanted of ['tavernShadeCleared','tavernClueRead','tavernRatsCleared']) {
    assert.ok(objective(story).hint.length<48);
    assert.equal(objective(story).visible,true);
    delete story[wanted];
  }
  story.tavernQuestComplete=true;
  assert.equal(objective(story).visible,false);
  assert.equal(objective(story).target,null);
});
