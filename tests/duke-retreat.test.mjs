import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {runInNewContext} from 'node:vm';

const html=readFileSync(new URL('../combat/index.html',import.meta.url),'utf8');
const defeat=html.slice(html.indexOf('M.defeat=function(){'),html.indexOf('M.endBattle=function(){'));

function lose(id='rat-duke',source='tavern',story={healerRescued:true,tavernRatScoutsDefeated:true}){
  const state={gold:7,xp:12,hp:0,maxHp:8,lossCount:0,weapon:0,story:{...story}};
  const M={
    KEY:'disposable',battle:{id,source,enemy:{armor:0,taunt:'Go away'}},s:state,WEAPONS:[{damage:1}],
    clearDukeSpeech(){},animateBattle(){},dice(){return 2;},save(){},hud(){},esc:x=>x,
    open(markup){this.markup=markup;},options(buttons){this.buttons=buttons;return '';}
  };
  const history={replaceState(next){this.state=next;}};
  runInNewContext(defeat+'\nM.defeat(); M.defeat();',{M,history,window:{},sessionStorage:{removeItem(){}}});
  return {M,state,history};
}

test('Duke Gnaw challenges the hero to return without bypassing Alden or rewriting story',()=>{
  const {M,state,history}=lose();
  assert.match(M.markup,/duke-retreat.*Duke Gnaw.*Back to my pantry/);
  assert.match(M.markup,/Search the tavern’s pantry sacks/);
  assert.equal(M.buttons.length,1);
  assert.equal(M.buttons[0].action,'end-battle');
  assert.equal(M.buttons[0].text,'Wake at the healer’s house');
  assert.equal(history.state.aldenRescueFor,'disposable');
  assert.equal(state.hp,8);
  assert.equal(state.gold,5);
  assert.equal(state.xp,12);
  assert.equal(state.lossCount,1);
  assert.deepEqual(state.story,{healerRescued:true,tavernRatScoutsDefeated:true});
});

test('Only an unfinished actual tavern Duke loss shows the challenge',()=>{
  for(const args of [
    ['cellar-rats','tavern'],['rat-duke','roam'],
    ['rat-duke','tavern',{healerRescued:true,tavernRatsCleared:true}],
    ['rat-duke','tavern',{}]
  ]) assert.doesNotMatch(lose(...args).M.markup,/duke-retreat|Back to my pantry/);
});
