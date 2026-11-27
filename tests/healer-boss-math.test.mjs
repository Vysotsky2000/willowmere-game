import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../combat/index.html',import.meta.url),'utf8');
const method=html.match(/const battleTables=[\s\S]*?M\.creatureQuestion=function\(id,phase\)\{[\s\S]*?\n\};/)[0];
function ctx(source,origin,side=n=>Math.ceil(n/2)){
 const M={battle:{source},dice:side};vm.runInNewContext(method,{M,sessionStorage:{getItem:()=>origin}});return M;
}
test('The sickbed shade opens with 4 × 6 − 5 and subsequent problems stay two steps',()=>{
 const M=ctx('healer','shade-bed');
 const first=M.creatureQuestion('moonshade');
 assert.equal(first.question,'4 × 6 − 5 = ?');assert.equal(first.answer,19);assert.equal(first.hint,'Multiply first.');
 assert.notEqual(M.creatureQuestion('moonshade').question,first.question);
});
test('Cottage-only named fights use positive two-step answers while ordinary fights stay at one step',()=>{
 for(const id of ['moonshade','shadecat'])for(const side of [()=>1,n=>n,n=>Math.ceil(n/2)]){
  const M=ctx('healer','shade-table',side);
  const q=M.creatureQuestion(id);
  const [_,a,b,op,k]=q.question.match(/^(\d+) × (\d+) ([−+]) (\d+) = \?$/);
  assert.equal(q.answer,Number(a)*Number(b)+(op==='−'?-1:1)*Number(k));assert.ok(q.answer>0);
 }
 assert.equal(ctx('tavern','tavern-shade').creatureQuestion('moonshade').kind,'Missing factor');
 for(const [id,kind] of [['cottage-wisp','Missing factor'],['cursed-hairball','Multiplication'],['rat','Multiplication']])
  assert.equal(ctx('healer','').creatureQuestion(id).kind,kind);
 assert.match(html,/battle-math-hint/);
});
