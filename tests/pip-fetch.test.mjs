import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

function load(ctx,...names){
  for(const name of names){
    const file=new URL('../east-village/'+name+'.js',import.meta.url);
    vm.runInContext(readFileSync(file,'utf8'),ctx,{filename:name});
  }
  return ctx;
}
const {round,next,spot,mouth,motion}=load(vm.createContext({}),'pip-fetch').WillowmerePipFetch;

test('each catch sets the next distance, with one valid landing and room to tap',()=>{
  const queue=[round()],seen=new Set(),distances=new Set();
  assert.equal(queue[0].to,6);
  for(const q of queue){
    const key=[q.from,q.change].join(',');
    if(seen.has(key))continue;
    seen.add(key);distances.add(q.to);
    assert.equal(q.from+q.change,q.to);
    assert.ok(Math.abs(q.change)>=1&&Math.abs(q.change)<=4);
    assert.equal(q.spots.length,3);
    assert.equal(q.spots.filter(n=>n===q.to).length,1);
    for(const [i,n] of q.spots.entries()){
      assert.ok(Number.isInteger(n)&&n>=2&&n<=10);
      const {x,y}=spot(n);
      assert.ok(x>42&&x<358&&y>=300&&y<=524);
      if(i)assert.ok((spot(q.spots[i-1]).y-y)*.8>46,'space between spots at 320px');
    }
    for(const choice of [0,.4,.8,.999]){
      const after=next(q,()=>choice);
      assert.equal(after.from,q.to);
      assert.notEqual(after.to,q.from);
      queue.push(after);
    }
  }
  assert.deepEqual([...distances].sort((a,b)=>a-b),[2,3,4,5,6,7,8,9,10]);
  assert.ok(next(round()).change<0,'first game includes subtraction');
});

test('a catch meets Pip’s mouth above the chosen mark, a miss hits the floor and both return',()=>{
  for(let n=2;n<=10;n++)for(const hit of [false,true]){
    const first=new Map();
    for(let t=0;t<=3100;t+=10){
      const frame=motion(n,hit,t),{phase,dog,stick}=frame;
      if(!first.has(phase))first.set(phase,frame);
      if(phase==='bring'||phase==='catch')assert.deepEqual(stick,mouth(dog));
      assert.ok(stick.x>=0&&stick.x<=400&&stick.y>=0&&stick.y<=640);
    }
    const action=hit?'catch':'bounce';
    assert.deepEqual([...first.keys()],['flight',action,'bring','drop','ready']);
    const {stick,dog}=first.get(action),at=spot(n);
    assert.ok(Math.abs(stick.x-at.x)<.01);
    if(hit)assert.ok(dog.lift>25&&stick.y<at.y-65);
    else assert.ok(dog.lift===0&&Math.abs(stick.y-at.y)<5);
    assert.equal(first.get('ready').stick.y,first.get('flight').stick.y);
    assert.equal(first.get('ready').dog.x,first.get('flight').dog.x);
    assert.deepEqual([0,300,800,1200].map(t=>motion(n,hit,t,true).phase),['flight',action,'bring','ready']);
  }
});

test('Oren offers fetch only after he remembers Pip, independent of the fireside choice or save slot',()=>{
  let choices=[],request,selected=true;
  const ctx=load(vm.createContext({WillowmerePipFetch:{open:args=>{request=args;}}}),'night-trail','night-chapter');
  const save={story:{eastHouses:{dog:'home'},pipNight:{}}};
  const chapter=ctx.WillowmereNightChapter.bind({
    read:()=>save,write:()=>assert.fail('no quest receipts or rewards'),active:()=>selected,
    world:{speak:(_line,_art,list)=>{choices=list;}}
  });
  const option=label=>choices.find(([name])=>name===label);
  for(const stage of [undefined,'bakery','inspect','thief','return','sella','sounding','finished']){
    choices=[];
    save.story.pipNight={stage};
    if(stage==='finished')save.story.pipNight.hearth='hand';
    const before=JSON.stringify(save);
    chapter.talk([['Build with rootwood',()=>{}]]);
    const play=option('Play fetch');
    const restored=['sella','sounding','finished'].includes(stage);
    assert.equal(Boolean(play),restored);
    if(restored){
      assert.ok(option('Sit with Pip')&&option('How is Pip?')&&option('Build with rootwood'));
      play[1]();
      assert.ok(request.active());
      selected=false;
      assert.equal(request.active(),false);
      selected=true;
    }
    assert.equal(JSON.stringify(save),before);
  }
  save.story.eastHouses.dog='trail';
  assert.equal(request.active(),false);
  assert.equal(chapter.talk([]),false);
});
