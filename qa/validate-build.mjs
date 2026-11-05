import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const source=readFileSync(new URL('../dist/index.html',import.meta.url),'utf8');
const blocks=[...source.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)];
for(const [,code] of blocks)new vm.Script(code);
assert.equal(blocks.length,14,'Expected all original inline game scripts');
assert.match(source,/MATH QUEST · 26/);
assert.match(source,/W\.lowMemoryGraphics/);
assert.match(source,/W\.isVillagePath/);
assert.match(source,/W\.streetLamps/);
assert.match(source,/o\.r&&o\.r\.length===4/);
console.log('Math Quest Build 26: 14 JS blocks parse; mobile fallback, safe roads and lamppost guards present.');
