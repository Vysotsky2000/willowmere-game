import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const root=path.resolve(import.meta.dirname,'../dist');
const script=fs.readFileSync(path.join(root,'moon-scare.js'),'utf8');
const css=fs.readFileSync(path.join(root,'moon-scare.css'),'utf8');
const library=fs.readFileSync(path.join(root,'house-books/index.html'),'utf8');
const healer=fs.readFileSync(path.join(root,'healer/index.html'),'utf8');
const battle=fs.readFileSync(path.join(root,'combat/index.html'),'utf8');
const asset='/assets/moon-shade-hollow-choir-v1.webp';
const image=fs.readFileSync(path.join(root,asset));
assert.equal(image.subarray(0,4).toString('ascii'),'RIFF','scare uses an optimized WebP image');

const values=new Map();
const window={matchMedia:()=>({matches:false})};
vm.runInNewContext(script,{window,localStorage:{getItem:key=>values.get(key)||null,setItem:(key,value)=>values.set(key,value)},Image:class {},document:{}}, {filename:'moon-scare.js'});
const scare=window.WillowmereMoonScare;
assert.equal(scare.getMode(),'full');
assert.equal(scare.setMode('soft'),true);
assert.equal(scare.getMode(),'soft');
assert.equal(scare.setMode('off'),true);
assert.equal(scare.getMode(),'off');
assert.equal(scare.setMode('unknown'),false);
assert.equal(scare.getMode(),'off');
assert.equal(await scare.play(),false,'off means no overlay and no audio');

assert.match(css,/prefers-reduced-motion/);
assert.match(css,/\.wm-scare-gentle/);
assert.match(script,/Skip scare/);
assert.match(script,/onKey/);
for(const [name,html] of [['library',library],['healer',healer]]){
 assert.ok(html.includes('/moon-scare.css')&&html.includes('/moon-scare.js'),`${name} loads the shared scare`);
 assert.ok(html.includes('window.WillowmereMoonScare.play('),`${name} has a playable scare`);
 assert.ok(html.includes('Scare settings'),`${name} exposes intensity choice`);
 for(const match of html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)){
  new vm.Script(match[1],{filename:`${name}-inline.js`});
 }
}
assert.ok(library.includes('libraryArchiveEchoSeen'),'returning characters can see a new archive scare');
assert.ok(battle.includes(`image('moonshade','${asset}')`),'combat displays the same original creature');
console.log('PASS: Moon Shade portrait, settings, reduced motion, skippable scare, two interior triggers, and combat art');
