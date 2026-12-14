import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';

const html=readFileSync(new URL('../tavern/index.html',import.meta.url),'utf8');
const between=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
function tavern(story,saved=true){
 const out={window:{},maraPortrait:'./mara-portrait-v1.webp',maraKitchen(){},read:()=>({story}),save:()=>saved,
  openDialog(heading,line,choices,art,speaker){out.card={heading,line,choices,art,speaker};}};
 vm.runInNewContext(between('function mara(){','function maraKitchen(){')+between('function pantry(){','function cellar(){'),out);
 return out;
}

test('Lantern Tavern speech belongs to the actual speaker, not the shared illustration',()=>{
 const t=tavern({});t.mara();
 assert.equal(t.card.speaker,'mara');
 t.card.choices.find(c=>c.label.endsWith('?')).act();
 assert.equal(t.card.speaker,'mara');
 assert.match(t.card.line,/Alden/);
 const won=tavern({tavernShadeCleared:true}),failed=tavern({tavernShadeCleared:true},false);
 won.mara();failed.mara();
 assert.equal(won.card.art,failed.card.art);
 assert.equal(won.card.speaker,'mara');
 assert.equal(failed.card.speaker,undefined,'a save error is not Mara speaking');
 const duke=tavern({tavernRatScoutsDefeated:true});duke.pantry();
 assert.equal(duke.card.speaker,'duke');
 assert.match(duke.card.art,/duke-gnaw/);
});

test('Switching from direct speech to narration clears the old mouth cue and typewriter spacer',()=>{
 const row={parentElement:{scrollTop:99},dataset:{},classList:{toggle(){}}};
 const t={portrait:{parentElement:row,style:{},classList:{add(){},remove(){}}},route:[],joystick:null,keys:new Set(),shade:{},
  speech:{parentElement:{dataset:{}}},lastCandleArt:'candle',title:{},actions:{},clearInterval(){},dialogTimer:0,fullLine:'',typing:false,matchMedia:()=>({matches:true})};
 vm.runInNewContext(between('function openDialog(','function closeDialog('),t);
 t.openDialog('Mara','Listen.',[],'portrait','mara');
 assert.equal(row.dataset.speaker,'mara');assert.equal(row.parentElement.scrollTop,0);
 assert.equal(t.speech.parentElement.dataset.line,'Listen.');
 t.openDialog('Tavern','The candle flickers.',[],'portrait');
 assert.equal(row.dataset.speaker,undefined);assert.equal(t.speech.parentElement.dataset.line,'');
 assert.equal(t.speech.textContent,'The candle flickers.');
});
