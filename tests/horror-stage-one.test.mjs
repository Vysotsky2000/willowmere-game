import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import test from 'node:test';
const scope={window:{}};vm.createContext(scope);
for(const file of ['horror-director','hollow-pilgrim','watching-windows'])vm.runInContext(readFileSync(new URL('../horror/'+file+'.js',import.meta.url),'utf8'),scope);
const state=()=>({hero:{x:500,y:500,face:'up'},moved:1,blocked:false});
test('director: interrupt, hidden time, non-overlap, quiet resumption and repeat suppression',()=>{
 let running=0,starts=0;
 const event=id=>({id,cooldown:150,eligible:()=>true,start(){running++;starts++;assert.equal(running,1);return true;},tick:()=>true,cancel(){running--;}});
 const d=scope.window.WillowmereHorrorDirector.create({events:[event('a'),event('b')],random:()=>0});
 assert.equal(d.force('a',state()),true);d.tick(.1,{...state(),blocked:true});assert.equal(running,0);
 const clock=d.status().clock;for(let i=0;i<1000;i++)d.tick(100,{...state(),blocked:true});assert.equal(d.status().clock,clock);
 for(let i=0;i<300;i++)d.tick(.1,state());assert.equal(starts,1);
 const s=state();s.hero.x=800;for(let i=0;i<2000;i++)d.tick(.1,s);assert.equal(d.status().event,'b');assert.equal(starts,2);
 d.cancel();assert.equal(running,0);assert.equal(d.force('a',{...s,blocked:true}),false);
});
test('Pilgrim checks every route segment and moving step against solid obstacles',()=>{
 const sprite={complete:true,naturalWidth:1024};const anchors=[{x:700,y:500},{x:800,y:500}];
 let allow=true;const free=(x,y)=>allow&&x>=650&&y===500;
 const p=scope.window.WillowmereHollowPilgrim.create({sprite,free,lineFree:(a,b)=>allow&&a.x<750&&b.x<750,anchors,routeTo:()=>[{x:800,y:500}]});
 assert.ok(p.start(state(),()=>.3));const before=p.status();for(let i=0;i<50;i++)p.tick(.05,state());assert.equal(p.status().x,before.x,'rejected path cannot cross a wall');
 p.cancel();assert.equal(p.actor(),null);allow=false;assert.equal(p.eligible(state()),false);
});
test('Pilgrim valid traversal stays on validated road segments',()=>{
 const p=scope.window.WillowmereHollowPilgrim.create({sprite:{complete:true,naturalWidth:1},free:()=>true,lineFree:()=>true,anchors:[{x:700,y:500},{x:800,y:500}],routeTo:()=>[{x:800,y:500}]});
 p.start(state(),()=>.3);for(let i=0;i<30;i++)p.tick(.05,state());assert.ok(p.status().x>700);assert.ok(p.status().x<=800);
});
test('all window paint stays under a closed pane clip, balanced canvas state',()=>{
 const buildings=Array.from({length:10},()=>({entry:[550,600]}));const sprite={complete:true,naturalWidth:100,naturalHeight:200};
 const w=scope.window.WillowmereWatchingWindows.create({buildings,sprite,face:sprite});w.start(state(),()=>.2);w.tick(1,state());let clipped=false,saved=0,paint=0;
 const g=new Proxy({save(){saved++;},restore(){saved--;clipped=false;},clip(){clipped=true;},drawImage(){assert.ok(clipped);paint++;},fillRect(){assert.ok(clipped);paint++;},fill(){assert.ok(clipped);paint++;}},{get:(o,k)=>o[k]||(()=>{})});w.draw(g,{});assert.ok(paint>2);assert.equal(saved,0);w.cancel();assert.equal(w.status(),null);
});
test('production integration preserves scale, saves, archives and single frame loop',()=>{
 const s=readFileSync(new URL('../village-2d/index.html',import.meta.url),'utf8');
 assert.match(s,/frame,height:49\.6,fallback/);assert.match(s,/attack:witnessCaptured/);assert.match(s,/horrorDirector.tick\(dt,horrorFrame\)/);
 assert.match(s,/includes\(location.hostname\).*horrorQA/);assert.doesNotMatch(s,/localStorage.clear\(/);
 for(const file of ['horror-director','hollow-pilgrim','watching-windows']){const code=readFileSync(new URL('../horror/'+file+'.js',import.meta.url),'utf8');assert.doesNotMatch(code,/requestAnimationFrame|setInterval|setTimeout|localStorage/);}
});

test('Pilgrim paths obey the production world mask and curved bridge',async()=>{
 const {createRequire}=await import('node:module');const require=createRequire(import.meta.url);const {createCanvas}=require('@napi-rs/canvas');
 const html=readFileSync(new URL('../village-2d/index.html',import.meta.url),'utf8');
 const start=html.indexOf('const buildings=['),end=html.indexOf('\n    ];',start)+7;
 const geometry=html.slice(html.indexOf('const foundations=['),html.indexOf('    function toast('));
 const worldScope={window:{},document:{createElement:()=>createCanvas(1,1)},performance:{now:()=>0},diagnostics:{},bootAt:0};
 vm.runInNewContext(`const W=1536,H=1024,poly=(...p)=>p;${html.slice(start,end)}${geometry};globalThis.world={free,lineFree,exactRoadRoute,buildings,bridgeCentre};`,worldScope);
 const {free,lineFree,exactRoadRoute,buildings,bridgeCentre}=worldScope.world;
 const anchors=buildings.map(b=>({x:b.entry[0],y:b.entry[1]}));
 const p=scope.window.WillowmereHollowPilgrim.create({sprite:{complete:true,naturalWidth:1},free,lineFree,routeTo:(a,b)=>exactRoadRoute(a,b)?.points,anchors});
 let starts=0,moves=0;for(const anchor of anchors){const s={hero:{...anchor,face:'left'},moved:0};for(const r of [.1,.3,.6,.9]){if(!p.start(s,()=>r))continue;starts++;let before=p.status();for(let frame=0;frame<100;frame++){if(!p.tick(.05,s))break;const after=p.status();assert.ok(free(after.x,after.y));assert.ok(lineFree(before,after));if(after.x!==before.x||after.y!==before.y)moves++;before=after;}p.cancel();}}
 assert.ok(starts>10);assert.ok(moves>10);
 const [a,b]=[bridgeCentre[0],bridgeCentre.at(-1)];const route=exactRoadRoute({x:a[0],y:a[1]},{x:b[0],y:b[1]});assert.ok(route);assert.ok(route.points.every((p,i)=>lineFree(i?route.points[i-1]:{x:a[0],y:a[1]},p)));
});
