import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
import {Script} from 'node:vm';

const load=file=>readFileSync(new URL('../dist/'+file,import.meta.url),'utf8');
const library=load('house-books/index.html');
const village=load('village-2d/index.html');
const combat=load('combat/index.html');
for(const [name,html] of [['library',library],['village',village],['combat',combat]]){
 let scripts=0;
 for(const match of html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)){
  new Script(match[1],{filename:name+'#'+(++scripts)});
 }
 assert(scripts>0,name+' inline gameplay must parse as JavaScript');
}
for(const image of ['library-interior-v1.webp','inkbound-librarian-v1.webp']){
 assert(statSync(new URL('../dist/house-books/'+image,import.meta.url)).size>100_000,image+' art exists');
}
for(const id of ['libraryPageRead','libraryShadeDefeated','libraryCabinetOpen','libraryQuestComplete']){
 assert(library.includes(id),id+' persists to the chosen character');
}
for(const mechanic of ['Willo'+ 'wmereIndoorGeometry','WillowmereIndoorJoystick','willowmere-library-return','window.WillowmereSkillChallenge.openQuick']){
 assert(library.includes(mechanic),mechanic+' is wired into the room');
}
assert(village.includes("id:'library'"),'library has a selectable building on the map');
assert(village.includes("location.assign('/house-books/')"),'village enters library');
assert(combat.includes("location.replace('/house-books/')"),'victory returns to the same library');
assert(combat.includes("'ink-wraith':{name:"),'library boss is registered in math combat');
assert(combat.includes("libraryRootMap=true"),'victory awards root map as an inventory clue');
console.log('PASS House of Books: art, math interactions, save flags, village door, and combat return');
