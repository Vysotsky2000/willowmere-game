import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import test from 'node:test';
import vm from 'node:vm';

const require=createRequire(import.meta.url);
const source=readFileSync(new URL('../healer/index.html',import.meta.url),'utf8');

test('healer mobile view keeps the next action compact and visible',()=>{
  assert.doesNotMatch(source,/class="nameplate"/);
  assert.match(source,/class="heading"><button id="leave"/);
  assert.match(source,/\.heading\{[^}]*justify-content:flex-end/);
  assert.match(source,/<p id="hint" role="status" aria-live="polite"/);
  assert.match(source,/if\(hint\.textContent!==nextHint\)/,'avoid repeatedly announcing the quest hint');
});

test('only healer indoor framing is reduced; true-alpha foreground remains aligned',()=>{
  assert.match(source,/zoom=innerWidth<620\?\.84:/);
  assert.match(source,/height:290,fallback:heroAtlas/);
  assert.match(source,/WillowmereHealerForeground\.draw\(g,foreground,hero,290,257\)/);
  assert.doesNotMatch(source,/geometry\.foreground\(/);
  const overworld=readFileSync(new URL('../village-2d/index.html',import.meta.url),'utf8');
  assert.match(overworld,/49\.6/,'the outdoor hero size remains unchanged');
});

test('healer script remains valid and a failed scene has a visible retry',()=>{
  for(const match of source.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)){
    if(match[1].trim())new vm.Script(match[1]);
  }
  assert.match(source,/<button id="retry-painting" type="button" hidden>Retry cottage<\/button>/);
  assert.match(source,/map\.onerror=\(\)=>\{[^}]*hint\.textContent=[^;]+;[^}]*retryPainting\.hidden=false/);
  assert.match(source,/retryPainting\.onclick=loadPainting;\s*loadPainting\(\)/);
  assert.match(source,/if\(paintingAttempt\)url\.searchParams\.set\('retry'/);
});
