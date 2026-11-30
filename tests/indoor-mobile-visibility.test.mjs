import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Script} from 'node:vm';
import test from 'node:test';

const source=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');

for(const room of ['tavern','house-books','forest-cottage']){
 test(`${room} no longer obscures the indoor hero on a phone`,()=>{
   const html=source(`${room}/index.html`);
   assert.doesNotMatch(html,/class="nameplate"|class="name"/,'remove large permanent room plaque');
   if(room==='forest-cottage'){
     assert.match(html,/<p id="hint" class="objective" role="status" aria-live="polite"/);
     assert.match(html,/\.top button\{grid-row:1;justify-self:end/,'keep the compact Village button on the right');
     assert.match(html,/\.objective\{grid-row:2;grid-column:1;justify-self:start;max-width:min\(235px,72vw\)/,'one compact clue below the top controls');
     assert.match(html,/\.note\{grid-row:3;justify-self:center/,'toast stays below the clue even when it wraps');
     assert.match(html,/<div class="top">[^]*?<button id="leave">[^<]+<\/button><button id="walk-guide"[^>]*aria-describedby="hint"[^>]*>Walk there<\/button><button id="workshop-guide"[^>]*aria-describedby="hint"[^>]*hidden>Find the Workshop<\/button><div id="note" class="note" role="status"><\/div><\/div>/);
   }else{
     if(room==='house-books')assert.match(html,/<p id="hint" role="status" aria-live="polite"/);
     else assert.match(html,/<p id="hint" class="screen-reader-only" role="status" aria-live="polite"/);
     assert.match(html,/justify-content:flex-end/,'keep the compact Village button on the right');
   }
   assert.match(html,/innerWidth<600\?\.84/,'slightly wider mobile scene');
   assert.match(html,/height:290,fallback:/,'smaller indoor hero');
   const overlay=room==='forest-cottage'?/fore\.draw\(g,foreground,hero,290,255\)/:/foregroundEngine\.draw\(g,foreground,hero,290,257\)/;
   assert.match(html,overlay,'occlusion uses unchanged matching hero dimensions');
   assert.doesNotMatch(html,/geometry\.foreground\(g,map/,'the original painting is never drawn over the hero');
   assert.match(html,/if\(hint\.textContent!==(?:nextHint|next\.text)\)/,'screen readers should announce a quest hint only when it changes');
   if(room==='house-books')assert.match(html,/map\.onerror=\(\)=>\{[^}]*toast\(/,'scene-load failures must remain visible');
   else{
     const retryLabel=room==='forest-cottage'?'Retry cottage':'Retry tavern';
     assert.match(html,new RegExp('<button id="retry-painting" type="button" hidden>'+retryLabel+'</button>'));
     assert.match(html,/map\.onerror=\(\)=>\{[^}]*hint\.textContent=[^;]+;[^}]*retryPainting\.hidden=false/,'keep the scene error visible and actionable');
   }
   for(const match of html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)){
     if(match[1].trim())new Script(match[1]);
   }
 });
}

test('only indoor illustrations change, never the 49.6-unit overworld hero',()=>{
 const village=source('village-2d/index.html');
 assert.match(village,/49\.6/);
});
