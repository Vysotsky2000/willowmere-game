

(function(M){
"use strict";
var X=M.explore={
canvas:null,ctx:null,world:null,active:false,waypoints:[],targetSpot:null,
keys:{},lastTime:0,clock:0,cameraX:0,cameraY:0,
walked:0,nextEncounter:280,firstFrame:true,approach:null,
pixelW:980,pixelH:620,savedAt:0,ready:false,joy:{x:0,y:0},touchPointer:null,nearby:null,targetMarker:null,facing:"se",lastGrain:0
};
var W=M.WorldArt;
var SPEED=145,GRID=30;
function clamp(v,a,b){return Math.max(a,Math.min(b,v));}
function distance(ax,ay,bx,by){return Math.hypot(ax-bx,ay-by);}
function gridCoord(v){return Math.round(v/GRID);}
function key(x,y){return y*1000+x;}
function reachable(x,y){return (W.canStand||W.canWalk)(x*GRID,y*GRID);}
function clearSegment(ax,ay,bx,by){var n=Math.max(1,Math.ceil(Math.hypot(bx-ax,by-ay)/4));for(var i=1;i<=n;i++)if(!(W.canStand||W.canWalk)(ax+(bx-ax)*i/n,ay+(by-ay)*i/n))return false;return true;}
// Search a lattice anchored at the player's exact position: every edge is 2:1.
function aStar(sx,sy,tx,ty){
function point(u,v){return {x:sx+(u-v)*12,y:sy+(u+v)*6};}
var du=(tx-sx)/24+(ty-sy)/12,dv=(ty-sy)/12-(tx-sx)/24;
var gu=Math.round(du),gv=Math.round(dv);
function valid(u,v){var p=point(u,v);return (W.canStand||W.canWalk)(p.x,p.y);}
if(!valid(gu,gv)){var found=false;for(var r=1;r<=8&&!found;r++)for(var u=-r;u<=r&&!found;u++)for(var v=-r;v<=r&&!found;v++)if(valid(gu+u,gv+v)){gu+=u;gv+=v;found=true;}if(!found)return [];}
var open=[{u:0,v:0,g:0,f:Math.abs(gu)+Math.abs(gv),parent:null}],best=new Map([['0,0',0]]),closed=new Set(),last=null;
var dirs=[[1,0],[-1,0],[0,1],[0,-1]],count=0;
while(open.length&&count++<18000){var ix=0;for(var i=1;i<open.length;i++)if(open[i].f<open[ix].f)ix=i;
var cur=open.splice(ix,1)[0],key=cur.u+','+cur.v;if(closed.has(key))continue;closed.add(key);
if(cur.u===gu&&cur.v===gv){last=cur;break;}
var from=point(cur.u,cur.v);
for(var d of dirs){var u=cur.u+d[0],v=cur.v+d[1],k=u+','+v,to=point(u,v),g=cur.g+1+(W.isRoadCorridor&&!W.isRoadCorridor(to.x,to.y)?.16:0);
if(closed.has(k)||g>=(best.get(k)??Infinity)||!valid(u,v)||!clearSegment(from.x,from.y,to.x,to.y))continue;
best.set(k,g);open.push({u:u,v:v,g:g,f:g+Math.abs(gu-u)+Math.abs(gv-v),parent:cur});}}
if(!last)return [];var path=[];while(last.parent){path.push(point(last.u,last.v));last=last.parent;}path.reverse();
// Finish at the exact tap with two isometric legs, never an arbitrary diagonal.
var end=path.length?path[path.length-1]:{x:sx,y:sy},dx=tx-end.x,dy=ty-end.y;
var corners=[{x:end.x+dx/2+dy,y:end.y+dx/4+dy/2},{x:end.x+dx/2-dy,y:end.y-dx/4+dy/2}];
if((W.canStand||W.canWalk)(tx,ty))for(var corner of corners)if(clearSegment(end.x,end.y,corner.x,corner.y)&&clearSegment(corner.x,corner.y,tx,ty)){if(distance(end.x,end.y,corner.x,corner.y)>.001)path.push(corner);if(distance(corner.x,corner.y,tx,ty)>.001)path.push({x:tx,y:ty});break;}
var out=[];for(var p of path){if(out.length>1){var q=out[out.length-1],r=out[out.length-2];if(Math.abs((q.x-r.x)*(p.y-q.y)-(q.y-r.y)*(p.x-q.x))<.001){out[out.length-1]=p;continue;}}out.push(p);}return out;
}
X.isoDirection=function(x,y){var dirs=[{x:2,y:1,name:'se'},{x:-2,y:1,name:'sw'},{x:2,y:-1,name:'ne'},{x:-2,y:-1,name:'nw'}],len=Math.hypot(x,y)||1,best=null,score=-Infinity;
for(var d of dirs){var dot=(x*d.x+y*d.y)/(len*Math.sqrt(5))+(d.name===X.facing?.12:0);if(dot>score){best=d;score=dot;}}return best;};
X.findPath=aStar;
X.walkTo=function(x,y,spot){
var s=M.s;
var path=aStar(s.worldX,s.worldY,x,y);
if(!path.length){M.toast("That route is blocked. Try another path.");return;}
X.waypoints=path;X.targetSpot=spot||null;
// A* can snap an obstructed tap to the nearest walkable tile; show that
// reachable destination rather than a misleading marker inside a wall.
var goal=path[path.length-1];X.targetMarker={x:goal.x,y:goal.y,t:0};
var label=M.$("nearby-place");
if(label)label.textContent=spot?"Walking to "+spot.name+"…":"Walking through Willowmere…";
};
X.walkToPlace=function(id){
var poi=W.pois.find(function(p){return p.id===id;});
if(!poi){M.toast("That destination is unavailable.");return;}
X.walkTo(poi.entryX,poi.entryY,poi);
};
X.tap=function(ev){
if(!M.s.started||M.battle||M.levelling||!M.$("overlay").classList.contains("hidden"))return;
var bounds=X.canvas.getBoundingClientRect();
if(!bounds.width||!bounds.height)return;
var x=X.cameraX+(ev.clientX-bounds.left)*X.pixelW/bounds.width;
var y=X.cameraY+(ev.clientY-bounds.top)*X.pixelH/bounds.height;
// Test the visible artwork at its actual screen position *before* unprojecting
// terrain height. The old generous POI rectangles swallowed taps on roads.
var hit=W.hitPOIAt?W.hitPOIAt(x,y):null;
if(hit){X.walkTo(hit.entryX,hit.entryY,hit);return;}
if(W.pickGround){var ground=W.pickGround(x,y);x=ground.x;y=ground.y;}
X.walkTo(x,y,null);
};

X.attachTouchControls=function(){
var pad=M.$("touch-pad"),knob=M.$("touch-knob"),interact=M.$("touch-interact"),places=M.$("touch-places");
if(!pad||!knob||!interact)return;
function update(e){
var box=pad.getBoundingClientRect();
var cx=box.left+box.width/2,cy=box.top+box.height/2;
var dx=e.clientX-cx,dy=e.clientY-cy,len=Math.hypot(dx,dy);
var maxDist=Math.min(box.width,box.height)*.34;
var mag=Math.min(maxDist,len);
var nx=len>0?dx/len*mag:0,ny=len>0?dy/len*mag:0;
X.joy.x=Math.abs(nx)<5?0:nx/maxDist;
X.joy.y=Math.abs(ny)<5?0:ny/maxDist;
knob.style.transform="translate("+Math.round(nx)+"px,"+Math.round(ny)+"px)";
}
function end(e){
if(X.touchPointer!==null&&e&&e.pointerId!==X.touchPointer)return;
X.touchPointer=null;X.joy.x=0;X.joy.y=0;
knob.style.transform="translate(0px,0px)";
pad.classList.remove("engaged");
}
pad.addEventListener("pointerdown",function(e){
if(X.touchPointer!==null||!M.s.started||M.battle||!M.$("overlay").classList.contains("hidden"))return;
e.preventDefault();X.touchPointer=e.pointerId;
if(pad.setPointerCapture)pad.setPointerCapture(e.pointerId);
X.waypoints=[];X.targetSpot=null;
pad.classList.add("engaged");update(e);
});
pad.addEventListener("pointermove",function(e){
if(X.touchPointer!==e.pointerId)return;
e.preventDefault();update(e);
});
["pointerup","pointercancel","lostpointercapture"].forEach(function(type){pad.addEventListener(type,end);});
if(places)places.addEventListener("click",function(){
 if(!M.s.started||M.battle||M.levelling||!M.$("overlay").classList.contains("hidden"))return;
 end();
 var html='<span class="badge">VILLAGE MAP</span><h2>Where would you like to go?</h2><p>Choose a landmark and your character will walk there automatically. You can still use the thumbstick whenever you prefer.</p><div class="options">';
 W.pois.forEach(function(p){html+='<button class="option" data-action="walk-spot" data-value="'+M.esc(p.id)+'">'+M.esc(p.name)+'</button>';});
 html+='</div><p>Village atmosphere</p><div class="options">';['Dusk','Night','Rain','Fog','Snow','Clear'].forEach(function(name){html+='<button class="option" data-action="weather" data-value="'+name+'">'+name+'</button>';});html+='</div>';M.open(html,true);
});
interact.addEventListener("click",function(){
if(!M.s.started||M.battle||M.levelling)return;
var p=X.nearby;if(!p){M.toast("Walk closer to a doorway or notice board.");return;}
X.waypoints=[];X.targetSpot=null;M.visit(p.id);
});
X.releaseTouch=end;
};
X.findNearby=function(){
var s=M.s,near=null,dist=Infinity;
for(var i=0;i<W.pois.length;i++){
 var p=W.pois[i],d=distance(s.worldX,s.worldY,p.entryX,p.entryY);
 // A nearby doorway must be reachable without a wall in between.
 if(d<dist&&d<78&&clearSegment(s.worldX,s.worldY,p.entryX,p.entryY)){near=p;dist=d;}
}
return near;
};

X.resume=function(){
X.approach=null;X.waypoints=[];X.targetSpot=null;X.targetMarker=null;
if(X.releaseTouch)X.releaseTouch();
X.nextEncounter=(M.s.steps||0)+(M.s.roamWins===0?260:330+Math.floor(Math.random()*180));
X.savedAt=0;
};
X.onKey=function(e,pressed){
var k=e.key.toLowerCase();
if(["arrowup","arrowdown","arrowleft","arrowright","w","a","s","d"].includes(k)){
if(M.s.started&&!M.battle&&M.$("overlay").classList.contains("hidden"))e.preventDefault();
X.keys[k]=pressed;
if(pressed){X.waypoints=[];X.targetSpot=null;}
}
};
X.step=function(dt,now){
var s=M.s;X.moving=false;
if(X.swimMotion){
 var motion=X.swimMotion,t=Math.min(1,(now-motion.started)/motion.duration);
 var smooth=t*t*(3-2*t);
 s.worldX=motion.x0+(motion.x1-motion.x0)*smooth;
 s.worldY=motion.y0+(motion.y1-motion.y0)*smooth;
 X.clock+=dt*9;X.moving=true;
 if(t>=1){X.swimMotion=null;X.swimPromptCooldown=now+900;
  s.worldX=motion.x1;s.worldY=motion.y1;M.save();M.toast('You reach the far bank!',1000);}
 return;
}
var wantsMove=X.waypoints.length||Math.hypot(X.joy.x,X.joy.y)>.04||Object.values(X.keys).some(Boolean);
X.walkSpeed=wantsMove?Math.min(1,(X.walkSpeed||0)+dt/0.11):0;
var speed=SPEED*X.walkSpeed;
if(!s.started||M.battle||M.levelling||!M.$("overlay").classList.contains("hidden"))return;
if(X.approach){
var a=X.approach;
if(now-a.started>1000){
X.approach=null;X.waypoints=[];X.targetSpot=null;
M.save();M.startBattle(a.enemy,"roam");
}
return;
}
var movementX=0,movementY=0,arrived=null;
if(X.keys.arrowleft||X.keys.a)movementX--;
if(X.keys.arrowright||X.keys.d)movementX++;
if(X.keys.arrowup||X.keys.w)movementY--;
if(X.keys.arrowdown||X.keys.s)movementY++;
movementX+=X.joy.x;
movementY+=X.joy.y;
var movingKeys=Math.hypot(movementX,movementY)>.04;
if(movingKeys){X.waypoints=[];X.targetSpot=null;
var len=Math.hypot(movementX,movementY);
var analogScale=Math.min(1,len);
var direction=X.isoDirection(movementX,movementY);
movementX=direction.x/Math.sqrt(5)*speed*dt*analogScale;movementY=direction.y/Math.sqrt(5)*speed*dt*analogScale;
}else if(X.waypoints.length){
var p=X.waypoints[0],dist=distance(s.worldX,s.worldY,p.x,p.y);
if(dist<Math.max(1,speed*dt)&&clearSegment(s.worldX,s.worldY,p.x,p.y)){
movementX=p.x-s.worldX;movementY=p.y-s.worldY;X.waypoints.shift();
if(!X.waypoints.length){
var spot=X.targetSpot;X.targetSpot=null;
if(spot)arrived=spot;
}
}else{
movementX=(p.x-s.worldX)/dist*Math.min(dist,speed*dt);
movementY=(p.y-s.worldY)/dist*Math.min(dist,speed*dt);
}
}
if(movementX||movementY){
X.facing=movementY<-Math.abs(movementX)*.4?(movementX>0?"ne":"nw"):(movementX<0?"sw":"se");
var ox=s.worldX,oy=s.worldY;
var nx=ox+movementX,ny=oy+movementY;
if(clearSegment(ox,oy,nx,ny)){s.worldX=nx;s.worldY=ny;}
else if(W.isSwimmableWater&&W.isSwimmableWater(nx,ny)&&
        now>(X.swimPromptCooldown||0)&&!M.pendingSwim&&
        M.$('overlay').classList.contains('hidden')){
  X.waypoints=[];X.targetSpot=null;
  M.offerRiverSwim();
}
else {
  // Slide along an isometric wall without ever stepping through its footprint.
  var uv=W.unproject(nx,ny),from=W.unproject(ox,oy);
  var choices=[W.project(uv.u,from.v),W.project(from.u,uv.v)];
  choices.sort(function(a,b){return distance(ox,oy,b.x,b.y)-distance(ox,oy,a.x,a.y);});
  for(var choice of choices){if(clearSegment(ox,oy,choice.x,choice.y)){
    s.worldX=choice.x;s.worldY=choice.y;break;
  }}
}
var moved=distance(ox,oy,s.worldX,s.worldY);
X.moving=moved>.01;s.steps=(s.steps||0)+moved;X.walked+=moved;X.clock+=moved/28;
// Safe paving doesn't advance the next random encounter. On leaving the
// lantern-lit road, grant a little distance before wilderness combat returns.
if(W.isVillagePath&&W.isVillagePath(s.worldX,s.worldY))X.nextEncounter=Math.max(X.nextEncounter,s.steps+185);
if(s.steps>=X.nextEncounter&&now>X.encounterCooldown&&X.isOutskirts()){
X.spawnEncounter(now);
}
}
if(arrived){M.visit(arrived.id);M.hud();}
if(now-X.savedAt>3500){X.savedAt=now;M.save();}
};
X.isOutskirts=function(){
 if(W.isVillagePath&&W.isVillagePath(M.s.worldX,M.s.worldY))return false;
 if(W.isOutskirts)return W.isOutskirts(M.s.worldX,M.s.worldY);
 var p=W.unproject(M.s.worldX,M.s.worldY);
 // The safe central square stays calm; monsters are discovered by wandering outwards.
 return Math.hypot(p.u-17,p.v-17)>7.5;
};
X.encounterCooldown=0;
X.spawnEncounter=function(now){
var pool=["slime","rat","beetle"];
var s=M.s;
var foe=pool[Math.floor(Math.random()*pool.length)];
if(s.activeJob!==null&&s.activeJob===s.questStage&&M.JOBS&&M.JOBS[s.activeJob]){
foe=M.JOBS[s.activeJob].target;
}
var candidates=[[48,24],[-48,24],[48,-24],[-48,-24]],spawn=null;
for(var delta of candidates){var ex=s.worldX+delta[0],ey=s.worldY+delta[1];if((W.canStand||W.canWalk)(ex,ey)&&!(W.isVillagePath&&W.isVillagePath(ex,ey))&&clearSegment(s.worldX,s.worldY,ex,ey)){spawn={x:ex,y:ey};break;}}
if(!spawn){X.nextEncounter=s.steps+80;return;}
X.approach={enemy:foe,started:now,x:spawn.x,y:spawn.y};
X.nextEncounter=s.steps+450+Math.random()*240;
X.encounterCooldown=now+9500;
var label=M.$("nearby-place");if(label)label.textContent="Something rustles in the grass…";
M.toast("A wandering creature approaches!",650);
};
X.render=function(t){
if(!X.ctx||!X.world||M.battle||document.hidden)return;
var ctx=X.ctx,s=M.s,w=X.pixelW,h=X.pixelH;
var targetX=clamp(s.worldX-w/2,0,Math.max(0,W.width-w)),targetY=clamp(s.worldY-(W.heightAt?W.heightAt(s.worldX,s.worldY):0)-h/2,0,Math.max(0,W.height-h));
 if(X.firstFrame){X.cameraX=targetX;X.cameraY=targetY;X.firstFrame=false;}
 else {var ease=1-Math.exp(-9*Math.min(.05,(t-(X.renderTime||t-16))/1000));X.cameraX+=(targetX-X.cameraX)*ease;X.cameraY+=(targetY-X.cameraY)*ease;}
X.renderTime=t;
 var camX=X.cameraX,camY=X.cameraY;
ctx.clearRect(0,0,w,h);
var litWorld=W.getLitGround?W.getLitGround(X.world):X.world;ctx.drawImage(litWorld,camX,camY,w,h,0,0,w,h);
ctx.save();ctx.translate(-camX,-camY);
 if(X.targetMarker&&X.waypoints.length){
  // Readable pixel-diamond destination marker confirms tap-to-move on phone.
  var mark=X.targetMarker,phase=Math.floor(t/160)%4;
  ctx.strokeStyle="#f7dda1";ctx.lineWidth=2;
  ctx.strokeRect(Math.round(mark.x-10-phase),Math.round(mark.y-5-phase),20+phase*2,10+phase*2);
  ctx.fillStyle="#f0d292";ctx.fillRect(Math.round(mark.x-2),Math.round(mark.y-2),4,4);
 }
if(W.drawObjects)W.drawObjects(ctx,camX,camY,s.worldX,s.worldY,"back",t);
else W.drawPerson(ctx,s.worldX,s.worldY,X.clock,2.65);
if(X.swimMotion){
 // Waterline and ripples cover the adventurer's legs during the crossing.
 var swirl=2.5+Math.sin(t/125)*1.3;
 ctx.save();ctx.fillStyle='#213e4b9e';ctx.beginPath();
 ctx.ellipse(s.worldX,s.worldY-3,18+swirl,7+swirl*.35,0,0,Math.PI*2);ctx.fill();
 ctx.strokeStyle='#a3c8c6b6';ctx.lineWidth=1.5;
 for(var wave=0;wave<3;wave++){
  ctx.beginPath();ctx.ellipse(s.worldX,s.worldY-4,
  21+wave*8+(t/100%4),7+wave*2,0,0,Math.PI*2);ctx.stroke();
 }
 ctx.restore();
}
var nearby=X.findNearby();X.nearby=nearby;
var interact=M.$("touch-interact");
if(interact){interact.disabled=!nearby;interact.textContent=nearby?"ENTER / TALK":"INTERACT";}

ctx.restore();
var glow=ctx.createRadialGradient(w/2,h/2,120,w/2,h/2,Math.max(w,h)*.65);
glow.addColorStop(0,"#00000000");glow.addColorStop(1,"#09131950");
ctx.fillStyle=glow;ctx.fillRect(0,0,w,h);
if(Math.floor(t/180)!==X.lastGrain){X.lastGrain=Math.floor(t/180);
for(var i=0;i<85;i++){ctx.fillStyle=i%2?"#e5cf9a10":"#101e1920";ctx.fillRect(Math.random()*w,Math.random()*h,1+Math.random()*2,1+Math.random()*2);}
}
var label=M.$("nearby-place");
if(label&&!X.waypoints.length&&!X.approach){
label.textContent=nearby?"Nearby: "+nearby.name:(W.isVillagePath&&W.isVillagePath(s.worldX,s.worldY)?"Lamplit streets are safe · tap to walk":"Tap a road or use the thumbstick");
}
};
X.frame=function(now){
var dt=X.lastTime?Math.min(.08,(now-X.lastTime)/1000):.016;
X.lastTime=now;
X.step(dt,now);
X.render(now);
requestAnimationFrame(X.frame);
};
X.init=function(){
var canvas=M.$("walk-map");
if(!canvas||typeof canvas.getContext!=="function"||typeof requestAnimationFrame!=="function")return;
X.canvas=canvas;X.ctx=canvas.getContext("2d");
if(!X.ctx)return;
X.resize=function(){var box=canvas.getBoundingClientRect();if(!box.width||!box.height)return;var scale=window.innerWidth<=680?1.65:1.25;X.pixelW=Math.min(W.width,Math.round(box.width*scale));X.pixelH=Math.min(W.height,Math.round(box.height*scale));canvas.width=X.pixelW;canvas.height=X.pixelH;X.firstFrame=true;};
X.resize();window.addEventListener('resize',X.resize);window.addEventListener('blur',function(){X.keys={};if(X.releaseTouch)X.releaseTouch();});
X.world=W.build();
if(!X.world)return;
X.ready=true;
canvas.addEventListener("pointerup",function(e){if(e.pointerType==="mouse"&&e.button!==0)return;X.tap(e);});
document.addEventListener("keydown",function(e){X.onKey(e,true);});
document.addEventListener("keyup",function(e){X.onKey(e,false);});
X.attachTouchControls();
var plaque=M.$('walk-label')||document.querySelector('.walk-label'),tapCount=0,lastTap=0;
if(plaque)plaque.addEventListener('click',function(){var now=Date.now();
 tapCount=now-lastTap<750?tapCount+1:1;lastTap=now;
 if(tapCount>=3){tapCount=0;W.showWorldGeometry(!W.debugCollision);
  M.toast(W.debugCollision?'Collision inspector ON':'Collision inspector OFF',1000);}
});
X.resume();
requestAnimationFrame(X.frame);
};
})(window.MQ);

