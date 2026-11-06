import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Script} from 'node:vm';
import test from 'node:test';

const source=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');

for(const room of ['tavern','house-books','forest-cottage']){
 test(`${room} no longer obscures the indoor hero on a phone`,()=>{
   const html=source(`${room}/index.html`);
   assert.doesNotMatch(html,/class="nameplate"|class="name"/,'remove large permanent room plaque');
   assert.match(html,/<p id="hint" class="screen-reader-only" role="status" aria-live="polite"/);
   assert.match(html,/justify-content:flex-end/,'only the compact Village button should remain at the top');
   assert.match(html,/innerWidth<600\?\.84/,'slightly wider mobile scene');
   assert.match(html,/height:290,fallback:/,'smaller indoor hero');
   assert.match(html,/geometry\.foreground\(g,map,hero,290,25[57]\)/,'occlusion uses matching hero dimensions');
   assert.match(html,/if\(hint\.textContent!==nextHint\)/,'screen readers should announce a quest hint only when it changes');
   assert.match(html,/map\.onerror=\(\)=>\{[^}]*toast\(/,'scene-load failures must remain visible');
   for(const match of html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)){
     if(match[1].trim())new Script(match[1]);
   }
 });
}

test('only indoor illustrations change, never the 49.6-unit overworld hero',()=>{
 const village=source('village-2d/index.html');
 assert.match(village,/49\.6/);
});
