import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
const script = readFileSync(new URL('../east-village/building-puzzle-music.js', import.meta.url), 'utf8');

function page(pref = {}){
  let marker = false, callback;
  const speech = {hidden:true, querySelector(selector){
    assert.equal(selector, '[data-building-puzzle]');
    return marker;
  }};
  const calls = [], events = {};
  runInNewContext(script, {
    document:{getElementById:()=>speech},
    localStorage:{getItem:key=>pref[key]},
    window:{WillowmereBattleMusic:{scene:id=>calls.push(id), stop:()=>calls.push('stop')},
      addEventListener:(name, fn)=>events[name]=fn},
    MutationObserver:class{ constructor(fn){callback=fn;} observe(){} }
  });
  return {calls,pref,
    dialog(open, puzzle){speech.hidden=!open; marker=puzzle; callback();},
    storage(key){events.storage({key});}};
}

test('only visible building questions select the authored puzzle scene; redraws do not restart it',()=>{
  const p=page();
  p.dialog(true,false);
  assert.deepEqual(p.calls,[]);
  p.dialog(true,true);
  p.dialog(true,true);
  assert.deepEqual(p.calls,['puzzle']);
  p.dialog(true,false);
  assert.deepEqual(p.calls,['puzzle','stop']);
  p.dialog(true,true);
  p.dialog(false,true);
  assert.deepEqual(p.calls,['puzzle','stop','puzzle','stop']);
});

test('both player audio mute preferences are honored, including storage changes in an open puzzle',()=>{
  for (const key of ['willowmere-ambient-audio-v1','willowmere-overworld-music-enabled-v1']){
    const p=page({[key]:'0'});
    p.dialog(true,true);
    assert.deepEqual(p.calls,[]);
    p.pref[key]='1';p.storage(key);
    p.pref[key]='0';p.storage(key);
    assert.deepEqual(p.calls,['puzzle','stop']);
  }
});
