import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import test from 'node:test';
import vm from 'node:vm';

const require=createRequire(import.meta.url);
const source=readFileSync(new URL('../healer/index.html',import.meta.url),'utf8');

test('healer mobile view removes the obscuring title and instructions',()=>{
  assert.doesNotMatch(source,/class="nameplate"/);
  assert.match(source,/class="heading"><button id="leave"/);
  assert.match(source,/\.heading\{[^}]*justify-content:flex-end/);
  assert.match(source,/<p id="hint" class="screen-reader-only" role="status" aria-live="polite"/);
  assert.match(source,/if\(hint\.textContent!==accessibleHint\)/,'avoid repeatedly announcing the hidden hint');
});

test('only healer indoor framing is reduced; true-alpha foreground remains aligned',()=>{
  assert.match(source,/zoom=innerWidth<620\?\.84:/);
  assert.match(source,/height:290,fallback:heroAtlas/);
  assert.match(source,/WillowmereHealerForeground\.draw\(g,foreground,hero,290,257\)/);
  assert.doesNotMatch(source,/geometry\.foreground\(/);
  const overworld=readFileSync(new URL('../village-2d/index.html',import.meta.url),'utf8');
  assert.match(overworld,/49\.6/,'the outdoor hero size remains unchanged');
});

test('healer script remains valid and a missing scene still shows a visible error',()=>{
  for(const match of source.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)){
    if(match[1].trim())new vm.Script(match[1]);
  }
  assert.match(source,/map\.onerror=\(\)=>\{[^}]*toast\(/);
});
