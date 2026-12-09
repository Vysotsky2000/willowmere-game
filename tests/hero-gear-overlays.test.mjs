import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';

const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const inventoryPages=['village-2d','healer','shop','tavern','house-books','forest-cottage','garden-roots','alchemist-workshop','combat'];
function renderer(){
 let save={};
 class Image{complete=true;naturalWidth=1448;naturalHeight=1086}
 const scope={Image,window:{},localStorage:{getItem:()=>JSON.stringify(save)},performance:{now:()=>0}};
 vm.runInNewContext(read('assets/hero-appearance-v2.js'),scope);
 const appearance=scope.window.WillowmereAppearance;
 return (s,options)=>{
  save=s;appearance.invalidate();
  const calls=[];
  const ctx=new Proxy({},{
   get:(_,name)=> (...args)=>{
     calls.push([name,...args.map(a=>a instanceof Image?a.src:a)]);
     if(name==='createRadialGradient')return {addColorStop(at,color){calls.push(['stop',at,color]);}};
    },
   set:(_,name,value)=>(calls.push([name,typeof value==='object'?'gradient':value]),true)
  });
  assert.equal(appearance.draw(ctx,options),true);
  return calls;
 };
}

test('Boots, greaves and hand fittings leave all painted limb poses identical',()=>{
 const draw=renderer();
 for(const [face,row] of [['down',0],['right',1],['up',2],['left',1]])for(let frame=0;frame<4;frame++){
  const view={x:49,y:72,face,row,frame,height:100,shadow:true};
  const s={shopEquip:{torso:'cracked-leather',helm:'leather-cap',weapon:'stone-sword'}};
  const base=draw(s,view);
  for(const gear of [
   {boots:'patched-boots',greaves:'leather-greaves',gauntlets:'cloth-wraps'},
   {boots:'hobnail-boots',greaves:'rusty-greaves',gauntlets:'worn-gauntlets'}
  ]){
   assert.deepEqual(draw({...s,shopEquip:{...s.shopEquip,...gear}},view),base);
   assert.deepEqual(draw({...s,equipment:gear},view),base);
  }
 }
});

test('Helmets, painted coats and held gear still draw; every shared page loads the fresh renderer',()=>{
 const draw=renderer();
 const view={x:49,y:72,face:'down',row:0,frame:0,height:100};
 const calls=s=>draw(s,view).filter(([name])=>name==='drawImage');
 const base=calls({});
 assert.equal(base.length,1);
 assert.match(base[0][1],/hero-walk-cloth/);
 assert.match(calls({shopEquip:{torso:'rusted-mail'}})[0][1],/hero-walk-mail/);
 const helm=calls({shopEquip:{helm:'dented-helm'}});
 assert.equal(helm.length,2);
 assert.match(helm[1][1],/hero-fittings/);
 assert.equal(helm[1][3],0);
 assert.equal(calls({shopEquip:{helm:'leather-cap'}})[1][3],128);
 assert.equal(calls({shopEquip:{weapon:'stone-sword'}}).length,2);
 const bow=calls({shopEquip:{weapon:'shortbow'},shopOwned:{shortbow:true}});
 assert.equal(bow.length,2);
 assert.match(bow[1][1],/field-shortbow-v1/);
 for(const page of inventoryPages){
  const version=page==='combat'?'normalgear1':page==='village-2d'?'banks-footing1':'boot-contact1';
  assert(read(page+'/index.html').includes('hero-appearance-v2.js?v='+version),page);
 }
});

test('both existing helmets stay on the surveyed crown across idle, mirrored steps and the wrap',()=>{
 const draw=renderer();
 const fitted=[[80,79,80,79],[84,83,84,83],[75,76,76,77]];
 for(const [row,faces] of [[0,['down']],[1,['right','left']],[2,['up']]]){
  for(const face of faces)for(const torso of ['old-padded','cracked-leather','rusted-mail','legacy-fallback']){
   for(const frame of [1,0,1,2,3,1])for(const height of [49.6,290]){
    const gear={torso};const view={x:201,y:462,face,row,frame,height,fallback:{naturalWidth:1448,naturalHeight:1086}};
    const save={armor:torso==='legacy-fallback'?3:0,shopEquip:gear};
    for(const helm of ['dented-helm','leather-cap']){
     const actual=draw({...save,shopEquip:{...gear,helm}},view),bare=draw(save,view);
     const moves=actual.filter(([op])=>op==='drawImage'),bareMoves=bare.filter(([op])=>op==='drawImage');
     assert.equal(moves.length,2);assert.deepEqual(moves[0],bareMoves[0]);
     const w=row===1?24:25;
     assert.deepEqual(moves[1],['drawImage','/assets/hero-fittings-v1.svg',row*128,helm==='dented-helm'?0:128,128,128,
      fitted[row][frame]-w/2,(row===2?-3:-5)-(helm==='leather-cap'&&row===0?3:0),w,w]);
     assert.equal(actual.some(p=>p[0]==='scale'&&p[1]===-1&&p[2]===1),face==='left');
    }
   }
  }
 }
});
