const fs=require('fs'),vm=require('vm'),assert=require('assert');
const s=fs.readFileSync('dist/village/index.html','utf8').match(/<script>([\s\S]*?)<\/script>/)[1];
const pixels=new Uint8ClampedArray(require('child_process').execFileSync('python3',['-c',"from PIL import Image; import sys; sys.stdout.buffer.write(Image.open('dist/village/walkable_full.png').convert('RGBA').tobytes())"],{maxBuffer:8*1024*1024}));
const controls={},noop=()=>{},context=new Proxy({getImageData:()=>({data:pixels})},{get:(o,k)=>o[k]||noop});
const sandbox={document:{getElementById:id=>controls[id]||(controls[id]={getContext:()=>context,addEventListener:noop}),createElement:()=>({getContext:()=>context})},Image:class{decode(){return Promise.resolve()}},requestAnimationFrame:noop,console,innerWidth:393,innerHeight:852,devicePixelRatio:1};vm.createContext(sandbox);vm.runInContext(s,sandbox);
sandbox.__pixels=pixels;vm.runInContext('data=__pixels',sandbox);
const graph=JSON.parse(fs.readFileSync('dist/village/route_graph.json'));
let checks=0;for(const [name,[points]] of Object.entries(graph.paths)){
 for(const end of [points[0],points[points.length-1]]){
  sandbox.__end={x:end[0],y:end[1]};vm.runInContext('route=[];plan(__end)',sandbox);
  const result=vm.runInContext('({route,status:status.textContent,valid:ok(hero.x,hero.y)&&route.every((p,i)=>segment(i?route[i-1]:hero,p))})',sandbox);
  assert.ok(result.route.length,name+': '+result.status);assert.ok(result.valid,name+' invalid segment');checks++; vm.runInContext('for(let frame=0;route.length&&frame<2000;frame++){tick(last+40);if(!ok(hero.x,hero.y))throw Error("Movement escaped mask")} if(route.length)throw Error("Movement stuck")',sandbox);
 }
}console.log('PASS '+checks+' routes from bridge spawn to all village, stair, gate and dock endpoints');
assert.equal(vm.runInContext('ok(10,10)',sandbox),false);console.log('PASS off-route collision blocking');
