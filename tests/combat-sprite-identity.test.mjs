import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const html=readFileSync(new URL('../combat/index.html',import.meta.url),'utf8');
const start=html.indexOf('/* Independent original raster sprites;');
const end=html.indexOf('})(window.MQ);',start)+'})(window.MQ);'.length;
const script=new vm.Script(html.slice(start,end));
const standalone=['slime','candlegrin','crow','hound','veilmoth','briar-revenant','rat-duke',
 'ink-wraith','bellwraith','night-witness','listener','shadecat','moonshade','cottage-wisp','cursed-hairball'];

function scene(id,shelfShade=false){
 const draws=[],requests=[];
 class Image{set src(path){requests.push(path);}}
 const noop=()=>{};
 const context=new Proxy({drawImage(image,...args){draws.push({image,src:args.slice(0,4)});}},
  {get:(obj,k)=>k in obj?obj[k]:noop});
 const M={battle:{id,shelfShade},$:()=>({classList:{contains:()=>false}})};
 script.runInNewContext({window:{MQ:M,innerWidth:393,matchMedia:()=>({matches:false})},
  document:{hidden:false},requestAnimationFrame:noop,Image});
 const B=M.BattleArt;
 Object.assign(B,{ctx:context,w:393,h:852});
 const image=(width,complete=true)=>({naturalWidth:width,naturalHeight:width,complete});
 B.images.foes=image(1254);B.images.combat=image(1536);
 B.images.moonshade=image(256);
 let time=200;
 function frame(){
  draws.length=0;B.frame(time+=40);
  return draws.filter(d=>d.image!==B.images.combat || d.src[1]>=550);
 }
 return {B,image,frame,requests};
}

test('every dedicated enemy keeps its own image through pending, failed and ready frames',()=>{
 for(const id of standalone){
  const {B,image,frame}=scene(id);
  for(const pending of [undefined,image(0,false),image(256,false),image(0,true)]){
   B.images[id]=pending;assert.deepEqual(frame(),[],id);
  }
  const ready=B.images[id]=image(256);
  assert.deepEqual(frame().map(d=>d.image),[ready],id);
 }
});

test('the shelf waits for its own art even when an ordinary Moon Shade is ready',()=>{
 const {B,image,frame}=scene('moonshade',true);
 const ordinary=B.images.moonshade;
 assert.deepEqual(frame(),[]);
 B.images.shelfShade=image(0);assert.deepEqual(frame(),[]);
 const shelf=B.images.shelfShade=image(320);
 assert.deepEqual(frame().map(d=>d.image),[shelf]);
 assert.notEqual(ordinary,shelf);
});

test('ordinary atlas enemies keep their own cells, including the beetle combat atlas',()=>{
 for(const [id,rect] of [['goblin',[855,40,399,520]],['beetle',[0,550,385,420]]]){
  const {frame}=scene(id);
  assert.deepEqual(frame().map(d=>d.src),[rect],id);
 }
});

test('a shared battle document requests each Moon Shade variant only for its encounter',()=>{
 const {B,requests}=scene('moonshade',true);
 delete B.images.moonshade;
 B.loadEnemy({id:'moonshade',shelfShade:true});
 B.loadEnemy({id:'moonshade',shelfShade:true});
 assert.deepEqual(requests,['/house-books/shelf-shade-v1.svg']);
 B.loadEnemy({id:'moonshade',shelfShade:false});
 assert.deepEqual(requests,['/house-books/shelf-shade-v1.svg','/assets/moon-shade-hollow-choir-v1.webp']);
});

test('Briar Toad keeps the historical slime ID without loading the slime atlas',()=>{
 const {B,requests}=scene('slime');
 delete B.images.slime;delete B.images.foes;
 B.loadEnemy({id:'slime'});B.loadEnemy({id:'slime'});
 assert.deepEqual(requests,['/combat/briar-toad-v1.svg']);
 assert.match(html,/slime:\{name:"Briar Toad",icon:"",hp:4,attack:1,armor:0,xp:9,gold:8/);
 assert.match(html,/slime:\[5,false\]/);
});
