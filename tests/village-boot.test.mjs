import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {buildVillageBoot,expandVillageBoot} from '../tools/village-boot.mjs';

const read=file=>fs.readFileSync(new URL('../'+file,import.meta.url),'utf8');
test('the published village boot contains exact ordered source bytes, with fewer requests',()=>{
  const html=read('village-2d/index.html');
  const {output,files}=buildVillageBoot(html,read);
  assert.equal(output,html);
  assert.equal(files.size,9);
  for(const [name,bytes] of files)assert.equal(read('village-2d/'+name),bytes);
  const expanded=expandVillageBoot(html);
  assert.ok([...expanded.matchAll(/<script[^>]*\bsrc=/g)].length > [...html.matchAll(/<script[^>]*\bsrc=/g)].length+40);
  assert.match(expanded,/herd-state\.js[^\n]*\n[^\n]*woodland-travel\.js/);
  assert.match(html,/hero-appearance-v2\.js/); // uses document.currentScript
});

test('changed sources change the bundle URL, and parser-sensitive scripts are rejected',()=>{
  const page='<!-- village-boot:demo\n/a.js\n/b.js\n-->';
  const before=buildVillageBoot(page,file=>`window.${file[0]}=true;`);
  const after=buildVillageBoot(page,file=>`window.${file[0]}=false;`);
  assert.notEqual(before.output,after.output);
  for(const special of ['document.currentScript;', 'document.write("x");', '/* header */\n"use strict";'])
    assert.throws(()=>buildVillageBoot(page,()=>special),/needs its own tag/);
});
