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
   get:(_,name)=> (...args)=>calls.push([name,...args.map(a=>a instanceof Image?a.src:a)]),
   set:(_,name,value)=>(calls.push([name,value]),true)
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
 for(const page of inventoryPages)assert.match(read(page+'/index.html'),/hero-appearance-v2\.js\?v=stable-gear1/);
});
