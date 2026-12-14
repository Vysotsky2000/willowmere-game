import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';

const html=readFileSync(new URL('../village-2d/index.html',import.meta.url),'utf8');
const src=html.slice(html.indexOf('const alchemistArt='),html.indexOf('function questPanel('));
function scene(){
 const classes=new Set(),words={},pair={classList:classes,append(){},insertAdjacentHTML(where,svg){pair.svg=svg;}};
 const painting={classList:classes,nextElementSibling:words,before(){}};
 const pic={naturalWidth:959,complete:true,closest:()=>painting,classList:{contains:()=>false}};
 const env={document:{createElement:()=>pair},sheetContent:{parentElement:{scrollTop:45},querySelector:()=>pic}};
 vm.runInNewContext(src+';this.art={gardenerArt,villagerArt,alchemistArt};',env);
 return {env,pair,painting,pic,classes};
}
test('Only direct quotes on the three speaking village paintings can carry a tail',()=>{
 for(const [name,x,y] of [['gardenerArt',687,125],['villagerArt',486,169],['alchemistArt',503,177]]){
  const {env,classes,pair}=scene();
  const voice=env.portraitSpeech,art=env.art[name];
  assert(!voice(art,'No one answered.'));
  assert.equal(env.sheetContent.parentElement.scrollTop,0);
  assert(!voice(art,'“Listen,” she said. “Did you hear it?”'));
  assert(!voice(art,'“Hello,” he whispered.'));
  assert(!voice('door.webp','“Keep out.”'));
  assert(!pair.svg);
  assert(voice(art,'“Listen to the night.”'));
  assert(classes.has('is-painted'));
  assert(pair.svg.includes(' '+x+' '+y+' '));
 }
});
test('A missing or delayed village portrait never leaves a floating cue',()=>{
 const {env,pic,painting,classes}=scene();
 pic.complete=false;pic.naturalWidth=0;
 env.portraitSpeech(env.art.villagerArt,'“Hello.”');
 assert(!classes.has('is-painted'));
 pic.onerror();
 assert(painting.hidden);
 assert(!classes.has('is-painted'));
});
