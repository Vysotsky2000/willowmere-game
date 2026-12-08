import test from 'node:test';
import assert from 'node:assert/strict';
import talk from '../sister-conversations.js';

test('named village conversations only unlock after a settled theft',()=>{
  assert.equal(talk.label,'Have you seen my sister?');
  assert.equal(talk.eligible({story:{sisterCompass:true}}),false);
  assert.equal(talk.eligible({story:{compassMemoryTaken:true,memoryThief:{phase:'face'}}}),false);
  assert.equal(talk.eligible({testKit:true,story:{compassMemoryTaken:true}}),false);
  assert.equal(talk.eligible({story:{compassMemoryTaken:true}}),true);
  assert.equal(talk.bonus({stats:{CHA:14},skills:{Diplomacy:2}}),4);
});

test('each resident has a distinct initial reaction and follow-up question',()=>{
  const roster=['alden','torren','mara','ilya','garrick','nell','librarian','alchemist','brina','oren','edra','sella','nera','rowan','wellNeighbors'];
  assert.deepEqual(Object.keys(talk.speakers).sort(),roster.sort());
  for(const column of [1,2,3,4,5]){
    const lines=Object.values(talk.speakers).map(record=>record[column]);
    assert(lines.every(line=>typeof line==='string'&&line.trim().length>0));
    assert.equal(new Set(lines).size,lines.length);
  }
  assert.equal(talk.heading('mara'),'Charisma · Ask Mara');
});
