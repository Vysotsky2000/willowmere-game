

/* Original raster assets, orthographic 2:1 ground coordinates and depth-sorted objects. */
(function(M){
'use strict';
var W=M.WorldArt, N=30, TW=96, TH=48, OX=1500, OY=220;
W.width=3000;W.height=1900;W.TW=TW;W.TH=TH;
W.project=function(u,v){return {x:OX+(u-v)*TW/2,y:OY+(u+v)*TH/2};};
W.unproject=function(x,y){var a=(x-OX)/(TW/2),b=(y-OY)/(TH/2);return {u:(a+b)/2,v:(b-a)/2};};
var rects=[[0,0,490,450],[490,0,400,440],[900,0,354,445],[0,450,490,395],[510,430,340,425],[880,460,374,390],[80,838,295,416],[510,855,270,399],[865,850,350,404]];
var objects=[],assets={},ready=false;
// Android GPUs can discard large offscreen canvas textures under memory
// pressure. Render the actual sprites into the visible canvas on phones;
// reserve the full-world architecture atlas for roomy desktop browsers.
W.lowMemoryGraphics=!!((window.matchMedia&&window.matchMedia('(max-width: 720px)').matches)||/Android|iPhone|iPod|Mobile/i.test(navigator.userAgent));
// Separate world materials, lighting and atmosphere; gameplay does not depend on these.
W.environment={ambient:'#182b38',ambientStrength:.08,windowGlow:1,wetness:0,fog:0,snow:0};
W.setEnvironment=function(values){
 values=values||{};
 Object.keys(W.environment).forEach(function(k){
  if(k==='ambient'){if(typeof values[k]==='string'&&/^#[0-9a-f]{6}$/i.test(values[k]))W.environment[k]=values[k];}
  else if(typeof values[k]==='number'&&Number.isFinite(values[k]))W.environment[k]=Math.max(0,Math.min(1,values[k]));
 });
};
// Future weather can sample these materials without changing collision or render order.
W.surfaceAt=function(x,y){var p=W.unproject(x,y);
 if(p.v>=20&&p.v<22)return p.u>=13.45&&p.u<=14.55?'stone-bridge':'water';
 if(p.u>=3&&p.u<=9&&p.v>=3&&p.v<=8)return 'rock';
 return road(p.u,p.v)?'stone':'earth';
};
rects.push([0,0,1792,896]);
function add(kind,u,v,width,id,name,entry){
 var p=W.project(u,v),r=rects[kind],height=width*r[3]/r[2];
 var o={kind:kind,u:u,v:v,x:p.x,y:p.y,w:width,h:height,r:r,id:id};objects.push(o);
 if(id){var e=W.project(entry[0],entry[1]);W.pois.push({id:id,name:name,x:p.x-width/2,y:p.y-height,w:width,h:height,entryX:e.x,entryY:e.y});}
}
W.pois=[];
add(0,11,10,330,'tavern','The Old Stag',[13.1,11]);
add(1,17,10,270,'smith','Blacksmith',[18.7,11.5]);
add(2,10,16,235,'alchemist','Alchemist',[11.8,17]);
add(3,20,18.5,310,'stable','Stables',[20,18.5]);
add(4,8,24,230,'tower','Ruined Tower',[9.8,24.5]);
add(7,15,14.5,100,'square','Village Well',[16,14.5]);
add(8,13,17.8,95,'board','Notice Board',[14,18]);
[[6,11],[6,17],[23,12],[23,18],[14,5],[20,5],[19,25]].forEach(function(p){add(5,p[0],p[1],215);});
// Tree belts leave the main roads and bridge open.
for(var i=2;i<29;i+=2){if(i<12||i>16)add(6,i,2,150+(i%3)*12);if(i<22||i>26)add(6,2,i,160);if(i<12||i>16)add(6,28,i,155);if(i<6||i>10)add(6,i,28,160);}
[[8,6],[20,21],[24,23],[4,23],[11,25],[22,7],[26,19]].forEach(function(p){add(6,p[0],p[1],165);});
function landmark(id,name,u,v){var p=W.project(u,v);W.pois.push({id:id,name:name,x:p.x-40,y:p.y-30,w:80,h:60,entryX:p.x,entryY:p.y});}
landmark('bridge','Stream Bridge',14,21);landmark('forest','Forest Trail',25,14);
objects=objects.filter(function(o){return !(o.kind===6&&o.u>=3&&o.u<=9&&o.v>=3&&o.v<=8);});
add(9,6,7,470);
 // Architectural geometry is registered against the painted *foundation*, not
 // the sprite's bottom-center placement point.  Each polygon is traced against
 // the actual stone/timber contact line in the corresponding image atlas cell.
 // Coordinates are normalized [0,1] within the rendered image, ordered around
 // the ground-level footprint: west, south/front, east, north/back.
 var buildingShapes={
  tavern:{poly:[[.13,.73],[.50,.88],[.88,.76],[.55,.57]],door:[.27,.83]},
  smith:{poly:[[.10,.75],[.52,.91],[.94,.77],[.60,.57]],door:[.54,.94]},
  alchemist:{poly:[[.15,.75],[.47,.91],[.87,.76],[.57,.57]],door:[.53,.94]},
  stable:{poly:[[.10,.77],[.48,.91],[.91,.77],[.59,.58]],door:[.36,.87]},
  // Small cottages and the ruined tower use the same architecture contract.
  cottage:{poly:[[.12,.75],[.48,.92],[.89,.79],[.56,.60]]},
  tower:{poly:[[.21,.76],[.50,.96],[.80,.80],[.54,.60]]}
 };
 function polygonContains(poly,u,v){
  var inside=false;
  for(var i=0,j=poly.length-1;i<poly.length;j=i++){
   var a=poly[i],b=poly[j];
   if(((a.v>v)!==(b.v>v))&&(u<(b.u-a.u)*(v-a.v)/(b.v-a.v)+a.u))inside=!inside;
  }
  return inside;
 }
 function edgeDistance(poly,u,v){var best=Infinity;
  for(var i=0;i<poly.length;i++){
   var a=poly[i],b=poly[(i+1)%poly.length],du=b.u-a.u,dv=b.v-a.v;
   var t=Math.max(0,Math.min(1,((u-a.u)*du+(v-a.v)*dv)/(du*du+dv*dv||1)));
   best=Math.min(best,Math.hypot(u-a.u-du*t,v-a.v-dv*t));
  }
  return best;
 }
 function opaqueFootprint(o,shape){
  var width=o.property?o.drawW:o.w,height=o.property?o.drawH:o.h;
  var left=o.x-width/2,top=o.property?o.drawTop:o.y-height;
  var screen=shape.poly.map(function(q){return {x:left+q[0]*width,y:top+q[1]*height};});
  // World positions are unraised ground coordinates. Elevation only affects
  // rendering, not walking physics. All tests use the same ground transform.
  o.footScreen=screen;
  o.footPoly=screen.map(function(p){return W.unproject(p.x,p.y);});
  o.frontEdge=[screen[0],screen[1],screen[2]];
  o.groundDepth=screen[1].y;
 }
 var propertyCells={tavern:[0,0],smith:[1,0],alchemist:[0,1],stable:[1,1]};
 objects.forEach(function(o){
  var cell=propertyCells[o.id],shape=cell?buildingShapes[o.id]:o.kind===5?buildingShapes.cottage:o.kind===4?buildingShapes.tower:null;
  if(cell){
   o.property=cell;o.drawW=o.w*1.16;o.drawH=o.drawW;o.drawTop=o.y-o.drawH*.86;
   var poi=W.pois.find(function(p){return p.id===o.id;});
   var door=shape.door;
   poi.entryX=o.x+(door[0]-.5)*o.drawW;
   poi.entryY=o.drawTop+door[1]*o.drawH;
   poi.x=o.x-o.drawW/2;poi.y=o.drawTop;poi.w=o.drawW;poi.h=o.drawH;
  }
  if(shape)opaqueFootprint(o,shape);
 });
 W.objects=objects;
 function water(u,v){return v>=20&&v<22;}
 function bridge(u,v){return u>=13.45&&u<=14.55;}
 // Expose precise architectural footprints for tests and future doors/interiors.
 W.buildingFootprints=objects.filter(function(o){return !!o.footPoly;});
 W.pointWithinFootprint=function(o,x,y,buffer){
  var p=W.unproject(x,y),poly=o.footPoly;
  return polygonContains(poly,p.u,p.v)||edgeDistance(poly,p.u,p.v)<(buffer===undefined?(o.property?.155:.115):buffer);
 };
 W.canWalk=function(x,y){var p=W.unproject(x,y),u=p.u,v=p.v;
  if(u<1||v<1||u>N-1||v>N-1)return false;
  if(u>=3&&u<=9&&v>=3&&v<=8)return false;
  if(water(u,v)&&!bridge(u,v))return false;
  return !objects.some(function(o){
   if(o.footPoly)return W.pointWithinFootprint(o,x,y);
   var du=u-o.u,dv=v-o.v;
   // Trees, well, and notice board have small actual ground contacts.
   if(o.kind===6)return Math.hypot(du,dv)<.39;
   var radius=o.kind===7?.65:o.kind===8?.22:o.kind===9?1.4:o.kind===10?.16:.45;
   return Math.hypot(du,dv)<radius;
  });
 };
 // Feet have a finite physical radius: do not allow the sword/coat or
 // stepping animation to place a boot beyond a foundation edge. This is
 // shared by tap-pathfinding and thumbstick collision.
 W.canStand=function(x,y){
  if(!W.canWalk(x,y))return false;
  // A boot-sized isometric ellipse, not six asymmetric probe points. The
  // diagonal corners are crucial when sliding past house corners and fences.
  for(var k=0;k<12;k++){
   var a=k*Math.PI/6;
   if(!W.canWalk(x+Math.cos(a)*9,y+Math.sin(a)*4.5))return false;
  }
  return true;
 };
 // Build 25: continuous paved walking corridors follow the crossroads,
 // branch toward village services and continue across the stone bridge.
 // Road safety always respects real collision rather than permitting a
 // shortcut through a building or a decorative object.
 W.villageRoadSegments=[
  [[14,6.8],[14,19.9]],[[14,22.1],[14,27.1]],
  [[7.2,13.5],[23.8,13.5]],
  [[12.3,13.5],[12.1,17.6]],[[17.8,13.5],[19.1,18.1]],
  [[12.9,13.5],[13.0,11.1]],[[17.8,13.5],[18.1,11.1]],
  [[14,23.5],[10,24.3]]
 ];
 function distanceToRoadSegment(p,a,b){
  var dx=b[0]-a[0],dy=b[1]-a[1],t=Math.max(0,Math.min(1,((p.u-a[0])*dx+(p.v-a[1])*dy)/(dx*dx+dy*dy||1)));
  return Math.hypot(p.u-a[0]-t*dx,p.v-a[1]-t*dy);
 }
 W.isRoadCorridor=function(x,y){
  var p=W.unproject(x,y);
  if(p.u<5||p.u>27||p.v<5||p.v>28)return false;
  // The bridge deck continues the same protected lane across the stream.
  if(p.u>=13.45&&p.u<=14.55&&p.v>=19.9&&p.v<=22.2)return true;
  return W.villageRoadSegments.some(function(seg){return distanceToRoadSegment(p,seg[0],seg[1])<.92;});
 };
 W.isVillagePath=function(x,y){return W.isRoadCorridor(x,y)&&W.canStand(x,y);};
 // Slender street lamps stay at the *edge* of the pavement. Skip any post
 // that would overlap an existing foundation or obstruct a narrow lane.
 W.streetLamps=[];
 [[11.7,8.6],[16.9,8.5],[11.7,12.0],[17.0,15.8],
  [11.8,19.0],[16.5,19.0],[12.1,23.3],[16.1,25.0]].forEach(function(uv){
  var p=W.project(uv[0],uv[1]);
  if(!W.canStand(p.x,p.y))return;
  var o={kind:10,u:uv[0],v:uv[1],x:p.x,y:p.y,w:59,h:126};
  objects.push(o);W.streetLamps.push(o);
 });
 W.isSwimmableWater=function(x,y){var p=W.unproject(x,y);
  return water(p.u,p.v)&&!bridge(p.u,p.v)&&p.u>2&&p.u<28;
 };
 // Door targets are found in the free pavement nearest each illustrated step.
 // Searching around the old placement center was wrong for offset façades.
 objects.forEach(function(o){if(!o.property)return;
  var poi=W.pois.find(function(p){return p.id===o.id;});if(!poi)return;
  var door=W.unproject(poi.entryX,poi.entryY),best=null,bestCost=Infinity;
  for(var iu=-25;iu<=25;iu++)for(var iv=-25;iv<=25;iv++){
   var u=door.u+iu/10,v=door.v+iv/10,pt=W.project(u,v);
   if(!W.canStand(pt.x,pt.y))continue;
   var d=Math.hypot(pt.x-poi.entryX,pt.y-poi.entryY);
   var cost=d+.02*Math.hypot(u-door.u,v-door.v);
   if(cost<bestCost){bestCost=cost;best=pt;}
  }
  if(best){poi.entryX=best.x;poi.entryY=best.y;}
 });
 // A building covers an actor only when the actor's foot position is actually
 // behind its visible foundation edge at the actor's horizontal position.
 // This is spatially localized; using one global building Y-value caused
 // distant/invisible occlusion and characters standing in front to disappear.
 W.actorBehindObject=function(o,x,y){
  var width=o.property?o.drawW:o.w,top=o.property?o.drawTop:o.y-o.h;
  if(!o.footPoly){return x>=o.x-width*.56&&x<=o.x+width*.56&&y<o.y-3;}
  var left=o.x-width/2;
  if(x<left-5||x>left+width+5)return false;
  var fe=o.frontEdge,edge;
  if(x<=fe[1].x){var a=fe[0],b=fe[1];edge=a.y+(b.y-a.y)*Math.max(0,Math.min(1,(x-a.x)/(b.x-a.x||1)));}
  else {var a=fe[1],b=fe[2];edge=a.y+(b.y-a.y)*Math.max(0,Math.min(1,(x-a.x)/(b.x-a.x||1)));}
  // On the front pavement the actor is always drawn above the façade.
  return y<edge-8&&y>top-105;
 };
 // Optional nonintrusive collision inspector, disabled in the production UI.
 W.debugCollision=false;
 W.debugLightSources=false;
 W.showWorldGeometry=function(on){W.debugCollision=!!on;W.debugLightSources=!!on;};
// River materials are gameplay surfaces, not a special color in the raster art.
W.isSwimmableWater=function(x,y){var p=W.unproject(x,y);
 return water(p.u,p.v)&&!bridge(p.u,p.v)&&p.u>2&&p.u<28;
};
// The visual doorway is not a walkable wall. Select a ground approach next
// to it, then let the existing interaction proximity trigger the dialogue.
objects.forEach(function(o){if(!o.property)return;
 var poi=W.pois.find(function(p){return p.id===o.id;});if(!poi)return;
 var ox=poi.entryX,oy=poi.entryY,best=null,bestCost=Infinity;
 for(var iu=-26;iu<=26;iu++)for(var iv=-26;iv<=26;iv++){
  var u=o.u+iu/10,v=o.v+iv/10,pt=W.project(u,v);
  if(!W.canStand(pt.x,pt.y))continue;
  var d=Math.hypot(pt.x-ox,pt.y-oy);
  // Prefer doorway adjacency, penalize an approach behind the whole building.
  var cost=d+.035*Math.hypot(u-o.u,v-o.v);
  if(cost<bestCost){bestCost=cost;best=pt;}
 }
 if(best){poi.entryX=best.x;poi.entryY=best.y;}
});
W.isOutskirts=function(x,y){var p=W.unproject(x,y);return p.u>22||p.v>22||p.u<7||p.v<7;};
function load(name,path){var im=new Image();assets[name]=im;im.src=path;return new Promise(function(resolve){im.onload=resolve;im.onerror=function(){M.toast('Artwork failed to load. Reload when connected.',3500);resolve();};});}
function tile(c,u,v,type){var p=W.project(u,v),im=assets.terrain;if(!im.naturalWidth)return;
 var q=im.width/2,sx=(type%2)*q,sy=Math.floor(type/2)*q;
 c.save();c.translate(p.x,p.y);c.transform(1,.5,-1,.5,0,0);
 c.drawImage(im,sx,sy,q,q,0,0,TW/2+.4,TW/2+.4);c.restore();
}
function road(u,v){return (u>=12&&u<=16)||(v>=12&&v<=15)||(u>=7&&u<=23&&v>=9&&v<=18)||(v>=23&&v<=25&&u>=7&&u<=15);}
W.build=function(){var c=document.createElement('canvas');c.width=W.width;c.height=W.height;var ctx=c.getContext('2d');
 function paint(){ctx.fillStyle='#0c1820';ctx.fillRect(0,0,c.width,c.height);
 // Every river tile remains water, including the space beneath the bridge arch.
 // The bridge itself is drawn as a separate elevated structure in depth order.
 if(assets.ground&&assets.ground.naturalWidth){if(W.paintElevatedGround)W.paintElevatedGround(ctx,assets.ground);else {ctx.save();ctx.translate(OX,OY);ctx.transform(1,.5,-1,.5,0,0);ctx.drawImage(assets.ground,0,0,N*48,N*48);ctx.restore();}}
 else for(var v=0;v<N;v++)for(var u=0;u<N;u++)tile(ctx,u,v,water(u,v)?2:road(u,v)?1:0);
 // Individual stone thresholds and worn approaches connect façades to the main lanes.
 W.pois.forEach(function(p){if(!['tavern','smith','stable','alchemist','tower'].includes(p.id))return;
 var e=W.unproject(p.entryX,p.entryY),target={u:15,v:e.v};
 if(e.v>22)target={u:14,v:24};
 var im=assets.terrain;if(!im||!im.naturalWidth)return;
 ctx.save();ctx.translate(OX,OY);ctx.transform(1,.5,-1,.5,0,0);
 var dx=(target.u-e.u)*48,dy=(target.v-e.v)*48,n=Math.max(1,Math.ceil(Math.hypot(dx,dy)/8));
 for(var i=0;i<=n;i++){var x=e.u*48+dx*i/n,y=e.v*48+dy*i/n;var pt=W.project(x/48,y/48),elevation=W.heightAt?W.heightAt(pt.x,pt.y):0;x-=elevation;y-=elevation;
 // Overlapping feathered raster stamps avoid sharp rectangular road edges.
 ctx.save();ctx.beginPath();ctx.ellipse(x,y,22,22,0,0,Math.PI*2);ctx.clip();ctx.globalAlpha=.48;ctx.drawImage(im,im.width/2,0,im.width/2,im.height/2,x-25,y-25,50,50);ctx.restore();}
 ctx.restore();
 });
 objects.forEach(function(o){if(o.kind>=7)return;
  ctx.save();
  if(o.footScreen){
   // Build 18: foundation contact is a short, soft seam along the two
   // *visible* wall-to-earth edges. Outlining the full diamond produced
   // artificial dark parallelograms behind every house. Back edges are
   // concealed by the building itself, and are deliberately not outlined.
   var elevation=W.heightAt?W.heightAt(o.x,o.y):0,front=o.frontEdge;
   ctx.translate(0,-elevation);
   ctx.beginPath();ctx.moveTo(front[0].x,front[0].y);
   ctx.lineTo(front[1].x,front[1].y);ctx.lineTo(front[2].x,front[2].y);
   ctx.save();ctx.filter='blur(5px)';ctx.strokeStyle='rgba(5,13,19,.25)';
   ctx.lineCap='round';ctx.lineJoin='round';ctx.lineWidth=8;ctx.stroke();ctx.restore();
   ctx.save();ctx.filter='blur(1.5px)';ctx.strokeStyle='rgba(4,9,14,.25)';
   ctx.lineCap='round';ctx.lineJoin='round';ctx.lineWidth=2.5;ctx.stroke();ctx.restore();
  }else {
   ctx.translate(o.x,o.y-3-(W.heightAt?W.heightAt(o.x,o.y):0));
   ctx.scale(1,.42);var radius=o.kind===6?29:17;
   var g=ctx.createRadialGradient(0,0,0,0,0,radius);
   g.addColorStop(0,'#050b0eb0');g.addColorStop(.65,'#06101455');g.addColorStop(1,'#06101400');
   ctx.fillStyle=g;ctx.fillRect(-radius,-radius,radius*2,radius*2);
  }
  ctx.restore();
 });
 W.drawStream(ctx,0,false);
 W.paintRiverbanks(ctx);
 W.groundRevision=(W.groundRevision||0)+1;

 }
 paint();Promise.all(pending).then(paint);return c;
};
// The cycle is indexed by distance, never by a dissolve between poses.
W.walkFrame=function(distance,moving){return moving?Math.floor(distance/7)%8:0;};
W.prepareWalk=function(im){
 var cv=document.createElement('canvas');cv.width=im.width;cv.height=im.height;
 var cc=cv.getContext('2d');cc.drawImage(im,0,0);var pixels=cc.getImageData(0,0,cv.width,cv.height).data;
 var frames=[];
 for(var r=0;r<2;r++)for(var k=0;k<8;k++){
 var x0=Math.floor(k*im.width/8),x1=Math.floor((k+1)*im.width/8),y0=Math.floor(r*im.height/2),y1=Math.floor((r+1)*im.height/2);
 var top=y1,bottom=y0;
 for(var y=y0;y<y1;y++)for(var x=x0;x<x1;x++)if(pixels[(y*im.width+x)*4+3]>70){top=Math.min(top,y);bottom=Math.max(bottom,y);}
 // Register the torso, not the cloak or outstretched sword, on the anchor.
 var total=0,sum=0;for(var yy=Math.floor(top+(bottom-top)*.25);yy<top+(bottom-top)*.45;yy++)for(var xx=x0;xx<x1;xx++)if(pixels[(yy*im.width+xx)*4+3]>70){sum+=xx;total++;}
 // Find the opaque sole at the bottom of this pose, rather than shadowing the torso.
 var soleSum=0,soleCount=0;for(var by=Math.max(top,bottom-5);by<=bottom;by++)for(var bx=x0;bx<x1;bx++)if(pixels[(by*im.width+bx)*4+3]>100){soleSum+=bx;soleCount++;}
 frames.push({sole:soleCount?soleSum/soleCount:(x0+x1)/2,x:x0,y:y0,w:x1-x0,h:y1-y0,anchor:total?sum/total:(x0+x1)/2,top:top,bottom:bottom});
 }
 W.walkFrames=frames;W.walkScale=80/Math.max.apply(null,frames.map(function(q){return q.bottom-q.top+1;}));
};
W.drawPerson=function(c,x,y,step,scale,facing){var im=assets.walk;if(!im||!im.naturalWidth)return;
 if(!W.walkFrames)W.prepareWalk(im);
 var back=facing==='ne'||facing==='nw',flip=facing==='sw'||facing==='nw';
 var frame=W.walkFrame(M.explore.walked||0,M.explore.moving);
 // Keep the nearest planted contact when stopping, rather than jumping across a stride.
 if(M.explore.moving)W.lastContact=frame<4?0:4;else frame=W.lastContact||0;
 var q=W.walkFrames[(back?8:0)+frame],z=W.walkScale;
 var soleX=(q.sole-q.anchor)*z*(flip?-1:1),now=M.explore.lastTime||0;
 W.footDust=W.footDust||[];
 var contact=Math.floor((M.explore.walked||0)/28);
 // Stance correction counteracts world translation at the sole while the hips travel.
 if(!W.plant||W.plant.contact!==contact||W.plant.facing!==facing||!M.explore.moving)
 W.plant={contact:contact,facing:facing,x:x+soleX,y:y};
 var plantDX=Math.max(-18,Math.min(18,W.plant.x-x-soleX));
 var plantDY=Math.max(-9,Math.min(9,W.plant.y-y));
 if(M.explore.moving&&contact!==W.lastFootfall){
 var ground=W.unproject(x,y);
 if((ground.v<20||ground.v>=22)&&W.environment.wetness<.3&&W.environment.snow<.3)W.footDust.push({x:x+soleX,y:y+1,at:now,seed:contact});
 W.lastFootfall=contact;
 }
 W.footDust=W.footDust.filter(function(p){return now-p.at<360;}).slice(-4);
 c.save();
 W.footDust.forEach(function(p){var age=(now-p.at)/360;if(age<0)return;
 for(var i=0;i<5;i++){var angle=i*2.4+p.seed,spread=2+age*7;
 c.globalAlpha=(1-age)*.22;c.fillStyle=i%2?'#a08b65':'#6c5b41';c.beginPath();c.ellipse(p.x+Math.cos(angle)*spread,p.y+Math.sin(angle)*spread*.35-age*1.5,1+age*1.2,.6+age*.5,0,0,Math.PI*2);c.fill();}
 });c.restore();
 c.save();c.translate(x,y);
 // Tight ambient contact under the body plus a darker sole directly under the boot.
 c.save();c.translate(soleX*.45,1);c.scale(1,.28);
 var shadow=c.createRadialGradient(0,0,0,0,0,12);
 shadow.addColorStop(0,'#070b10a0');shadow.addColorStop(1,'#070b1000');
 c.fillStyle=shadow;c.beginPath();c.ellipse(0,0,12,12,0,0,Math.PI*2);c.fill();c.restore();
 c.fillStyle='#060a0eb0';c.beginPath();c.ellipse(soleX+plantDX,1+plantDY,4.5,1.3,0,0,Math.PI*2);c.fill();
 if(flip)c.scale(-1,1);
 var split=Math.floor(q.top+(q.bottom-q.top)*.70);
 c.drawImage(im,q.x,q.y,q.w,split-q.y,(q.x-q.anchor)*z,(q.y-q.bottom)*z+1,q.w*z,(split-q.y)*z);
 for(var sy=split;sy<q.y+q.h;sy+=3){var sh=Math.min(3,q.y+q.h-sy),weight=Math.max(0,Math.min(1,(sy-split)/(q.bottom-split)));
 c.drawImage(im,q.x,sy,q.w,sh,(q.x-q.anchor)*z+plantDX*weight*(flip?-1:1),(sy-q.bottom)*z+1+plantDY*weight,q.w*z,sh*z+.3);}
 c.restore();
};
// Draw a continuous stream surface in ground space, keeping the banks stationary.
// Continuous water through the whole valley. The river must never stop under
// the bridge: an actual stone arch hangs above it, rather than hiding a land tile.
W.drawStream=function(c,t,animated){
 var im=assets.stream;if(!im||!im.naturalWidth)return;
 c.save();c.translate(OX,OY);c.transform(1,.5,-1,.5,0,0);
 c.beginPath();
 // Narrow dynamic clip preserves static mossy banks. Both clips run below bridge.
 var start=animated?20.12:19.91,finish=animated?21.89:22.10;
 c.rect(0,start*48,N*48,(finish-start)*48);c.clip();
 var repeat=432;
 if(!animated){
  for(var x=0;x<N*48;x+=repeat)c.drawImage(im,x,19.5*48,repeat,144);
 }else{
  // Subtle traveling surface distortions sampled directly from painted water.
  // Keep the riverbanks motionless; only the water itself moves.
  for(var y=0;y<96;y+=4){
   var shift=(t*.0022+Math.sin(y*.13+t*.00065)*1.65)%repeat;
   c.globalAlpha=.80;
   var sy=(24+y)/144*im.height,sh=4/144*im.height;
   for(var x=-repeat;x<N*48;x+=repeat)c.drawImage(im,0,sy,im.width,sh,x+shift,20*48+y,repeat,4.2);
  }
 }
 c.restore();
};
// Deterministic, physically attached river edges. These are part of the
// cached ground, not independent scrolling textures pasted over the water.
W.paintRiverbanks=function(c){
 c.save();c.translate(OX,OY);c.transform(1,.5,-1,.5,0,0);
 var seed=17171;
 function rnd(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
 for(var side=0;side<2;side++){
  var yy=(side?22:20)*48;
  var shadow=c.createLinearGradient(0,yy-11,0,yy+11);
  if(!side){shadow.addColorStop(0,'#13232218');shadow.addColorStop(.38,'#070e13bb');shadow.addColorStop(1,'#0e222e00');}
  else{shadow.addColorStop(0,'#07182000');shadow.addColorStop(.55,'#071418ba');shadow.addColorStop(1,'#26332922');}
  c.fillStyle=shadow;c.fillRect(0,yy-11,N*48,22);
  for(var i=0;i<260;i++){
   var x=rnd()*N*48, offset=(rnd()-.5)*13, y=yy+offset;
   var edgeSide=side?1:-1;
   c.fillStyle=rnd()>.45?'#5b675147':'#9a967458';
   c.fillRect(Math.round(x),Math.round(y-edgeSide*3),1+rnd()*5,1+rnd()*2);
   if(rnd()>.67){
    c.fillStyle='#78947849';
    c.fillRect(Math.round(x+2),Math.round(y-edgeSide*7),1+rnd()*3,2+rnd()*4);
   }
  }
 }
 c.restore();
};
// Shadow and eddies under the arch reinforce that the water passes underneath.
W.drawBridgeWater=function(c,bp,t){
 c.save();
 var gx=bp.x+34,gy=bp.y+24;
 var shade=c.createRadialGradient(gx,gy,9,gx,gy,101);
 shade.addColorStop(0,'#061119ba');shade.addColorStop(.50,'#0a171e76');shade.addColorStop(1,'#09172100');
 c.fillStyle=shade;c.beginPath();c.ellipse(gx,gy,105,32,-.12,0,Math.PI*2);c.fill();
 // Fine whitewater and moon reflections visible at the arch's exit.
 var seed=7782;
 function rnd(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
 for(var i=0;i<24;i++){
  var dx=-24+rnd()*126,dy=18+rnd()*30;
  var flow=Math.sin(t*.0013+i*1.91)*2.4;
  c.globalAlpha=.12+rnd()*.17;c.fillStyle=i%3?'#c8c5a2':'#dbe9e3';
  c.fillRect(gx+dx+flow,gy+dy,2+rnd()*12,.7+rnd()*1.3);
 }
 c.restore();
};
// Wooden trade signs are physically fixed to the buildings. Their detailed
// grain/rivets are rasterized once and reused, never billboard-style map labels.
var shopSigns={
 tavern:{label:'THE OLD STAG',offset:-.065,height:.285,w:112},
 smith:{label:'BLACKSMITH',offset:.13,height:.305,w:98},
 alchemist:{label:'ALCHEMIST',offset:.11,height:.265,w:106},
 stable:{label:'STABLES',offset:-.095,height:.285,w:87}
};
W.shopSignCache={};
W.makeShopSign=function(label,w){
 var k=label+':'+w;if(W.shopSignCache[k])return W.shopSignCache[k];
 var a=document.createElement('canvas');a.width=w;a.height=37;
 var c=a.getContext('2d');if(!c)return a;
 var seed=label.length*4831;
 function rnd(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
 // Warm iron-bound walnut; no floating translucent panel.
 c.fillStyle='#181512';c.fillRect(1,5,w-2,30);
 c.fillStyle='#3b2518';c.fillRect(3,7,w-6,26);
 var grain=c.createLinearGradient(0,8,0,33);
 grain.addColorStop(0,'#60402b');grain.addColorStop(.4,'#3a241a');grain.addColorStop(.66,'#50321f');grain.addColorStop(1,'#241911');
 c.fillStyle=grain;c.fillRect(5,9,w-10,22);
 for(var i=0;i<210;i++){
  var x=6+rnd()*(w-13),y=9+rnd()*21;
  c.globalAlpha=.10+rnd()*.17;
  c.fillStyle=rnd()>.5?'#d9a66e':'#100d0d';
  c.fillRect(x,y,2+rnd()*13,.45+rnd()*.65);
 }
 c.globalAlpha=1;
 // Carved edge and corner rivets.
 c.strokeStyle='#a17746';c.lineWidth=1;c.strokeRect(4.5,8.5,w-9,23);
 c.strokeStyle='#1a1715';c.strokeRect(6.5,10.5,w-13,19);
 for(var x of [11,w-11])for(var y of [14,27]){
  c.fillStyle='#d5ae70';c.fillRect(x-2,y-2,4,4);
  c.fillStyle='#674927';c.fillRect(x-1,y-1,2,2);
 }
 c.textAlign='center';c.textBaseline='middle';
 c.font='bold '+(w<95?12:13)+'px Georgia,serif';
 c.shadowColor='#100b09';c.shadowBlur=2;c.shadowOffsetY=1;
 c.fillStyle='#ead29c';c.fillText(label,w/2,20,w-21);
 c.shadowBlur=0;c.shadowOffsetY=0;
 W.shopSignCache[k]=a;return a;
};
// Build 18: building taps use the visible raster silhouette, not the large
// rectangular sprite bounds. This prevents tapping a nearby road from
// accidentally walking to the blacksmith or tavern instead.
var propertyTapMask=null,propertyTapSource=null;
function propertyOpaqueAt(o,x,y){
 var img=assets.properties;if(!img||!img.naturalWidth)return null;
 var cell=img.width/2,z=W.heightAt?W.heightAt(o.x,o.y):0;
 var fx=(x-(o.x-o.drawW/2))/o.drawW,fy=(y+z-o.drawTop)/o.drawH;
 if(fx<0||fx>=1||fy<0||fy>=1)return false;
 try{
  if(propertyTapSource!==img||!propertyTapMask){
   // Quarter-resolution alpha sampling is enough for finger hit testing,
   // and avoids retaining a full 1792x1792 pixel buffer on Android.
   var cv=document.createElement('canvas');cv.width=Math.ceil(img.width/4);cv.height=Math.ceil(img.height/4);
   var cc=cv.getContext('2d',{willReadFrequently:true});cc.drawImage(img,0,0,cv.width,cv.height);
   propertyTapMask=cc.getImageData(0,0,cv.width,cv.height);
   propertyTapSource=img;
  }
  var mw=propertyTapMask.width,mh=propertyTapMask.height;
  var px=Math.min(mw-1,Math.max(0,Math.floor((o.property[0]+fx)*mw/2)));
  var py=Math.min(mh-1,Math.max(0,Math.floor((o.property[1]+fy)*mh/2)));
  return propertyTapMask.data[(py*mw+px)*4+3]>95;
 }catch(e){return null;}
}
W.hitPOIAt=function(x,y){
 // Entries and mounted wooden signs are intentionally easy to tap.
 var visible=[];
 for(var i=0;i<objects.length;i++){
  var o=objects[i];if(!o.property)continue;
  var poi=W.pois.find(function(p){return p.id===o.id;});if(!poi)continue;
  var z=W.heightAt?W.heightAt(o.x,o.y):0;
  if(Math.hypot(x-poi.entryX,y-(poi.entryY-z))<27)return poi;
  var sg=shopSigns[o.id];
  if(sg&&Math.abs(x-(o.x+o.w*sg.offset))<sg.w/2+7&&
    Math.abs(y-(o.y-o.h*sg.height-z+16))<24)return poi;
  var hit=propertyOpaqueAt(o,x,y);
  if(hit===true||(hit===null&&x>=poi.x+18&&x<=poi.x+poi.w-18&&y>=poi.y+20-z&&y<=poi.y+poi.h-12-z))visible.push({poi:poi,depth:o.groundDepth||o.y});
 }
 // Overlapping roofs are hit in the same depth order in which they are drawn.
 if(visible.length){visible.sort(function(a,b){return b.depth-a.depth;});return visible[0].poi;}
 // Small non-building landmarks have a deliberately narrow target region.
 for(var i=0;i<W.pois.length;i++){
  var p=W.pois[i];if(['tavern','smith','alchemist','stable'].includes(p.id))continue;
  if(Math.hypot(x-p.entryX,y-p.entryY)<32)return p;
  if(p.id==='tower'&&x>=p.x+12&&x<=p.x+p.w-12&&y>=p.y+18&&y<=p.y+p.h-12)return p;
 }
 return null;
};
W.drawShopSign=function(c,o){
 if(!o.id||!shopSigns[o.id])return;
 var conf=shopSigns[o.id],w=conf.w,sgn=W.makeShopSign(conf.label,w);
 var x=Math.round(o.x+o.w*conf.offset),y=Math.round(o.y-o.h*conf.height);
 // Dark wall contact, two iron hanging points and a little warm lantern spill.
 c.save();
 c.fillStyle='#0d1011b9';c.fillRect(x-w/2+2,y+28,w-2,4);
 c.strokeStyle='#17191a';c.lineWidth=3;
 for(var sx of [-w*.34,w*.34]){
  c.beginPath();c.moveTo(x+sx,y-12);c.lineTo(x+sx,y+7);c.stroke();
  c.strokeStyle='#927248';c.lineWidth=1;c.stroke();c.lineWidth=3;c.strokeStyle='#17191a';
 }
 c.drawImage(sgn,x-w/2,y-1,w,37);
 c.restore();
};
W.drawEnemy=function(c,x,y,id,t){var im=assets.hero;if(im&&im.naturalWidth)c.drawImage(im,0,512,384,480,x-30,y-37,60,45);};
W.drawRegisteredBridge=function(c,im,front){
var a=W.project(13.2,22.6),b=W.project(14.8,22.6),d=W.project(13.2,19.4);
var sx=im.width/1536,sy=im.height/1024,ux=270*sx,uy=130*sy,vx=960*sx,vy=-570*sy,det=ux*vy-uy*vx;
var ax=((b.x-a.x)*vy-(d.x-a.x)*uy)/det,bx=((b.y-a.y)*vy-(d.y-a.y)*uy)/det,ay=((d.x-a.x)*ux-(b.x-a.x)*vx)/det,by=((d.y-a.y)*ux-(b.y-a.y)*vx)/det;
c.save();c.transform(ax,bx,ay,by,a.x-ax*210*sx-ay*720*sy,a.y-bx*210*sx-by*720*sy);
if(front){c.beginPath();c.moveTo(480*sx,850*sy);c.lineTo(1440*sx,280*sy);c.lineTo(im.width,im.height);c.lineTo(0,im.height);c.closePath();c.clip();}
W.drawMaterial(c,im,0,0);c.restore();
};
W.drawObjects=function(c,cx,cy,px,py,phase,t){
 var im=assets.buildings;if(!im||!im.naturalWidth)return;
 c.save();c.filter=W.materialFilter();W.drawStream(c,t,true);c.restore();
 if(W.drawWeatherGround)W.drawWeatherGround(c,cx,cy,t);
 var bridgeImage=assets.bridge,bp=W.project(14,21);
 if(bridgeImage&&bridgeImage.naturalWidth){
  W.drawBridgeWater(c,bp,t);
  // The original arch stays transparent, revealing the actual moving river.
  W.drawRegisteredBridge(c,bridgeImage);
 }
 // Local lighting is composited over both ground and architecture below.
   var actors=[{hero:true,x:px,y:py}];
  var encounter=M.explore.approach;
  if(encounter&&encounter.x!==undefined)actors.push({enemy:true,x:encounter.x,y:encounter.y,id:encounter.enemy});
  // Architecture and actors share world-depth geometry. We draw all scenery,
  // then recover the alpha-correct foreground architectural silhouette over
  // an actor only where that actor's body is physically behind the facade.
  // This avoids the old detached transparent building and roof artifacts.
  function drawOne(o,ctx,unculled){
   ctx=ctx||c;
   if(!unculled&&(o.x+o.w/2<cx||o.x-o.w/2>cx+M.explore.pixelW||o.y<cy-30||o.y-o.h>cy+M.explore.pixelH+30))return;
   ctx.save();
   ctx.translate(0,-(W.heightAt?W.heightAt(o.x,o.y):0));
   if(o.property&&assets.properties&&assets.properties.naturalWidth){var cell=assets.properties.width/2;
     W.drawMaterial(ctx,assets.properties,o.property[0]*cell,o.property[1]*cell,cell,cell,o.x-o.drawW/2,o.drawTop,o.drawW,o.drawH);
   }else if(o.kind===9){var cliff=assets.cliff;if(cliff&&cliff.naturalWidth)W.drawMaterial(ctx,cliff,o.x-o.w/2,o.y-o.h,o.w,o.h);}
   else if(o.kind===10){var post=assets.streetlamp;if(post&&post.naturalWidth)W.drawMaterial(ctx,post,o.x-o.w/2,o.y-o.h,o.w,o.h);}
   else if(o.r&&o.r.length===4)W.drawMaterial(ctx,im,o.r[0],o.r[1],o.r[2],o.r[3],o.x-o.w/2,o.y-o.h,o.w,o.h);
   // A future new world object with no sprite atlas rectangle must never
   // abort the entire scenery layer (the Build 25 Android failure mode).
   ctx.restore();
   ctx.save();ctx.translate(0,-(W.heightAt?W.heightAt(o.x,o.y):0));W.drawShopSign(ctx,o);ctx.restore();
  }
  var sorted=W.sortedObjects||(W.sortedObjects=objects.slice().sort(function(a,b){
   var da=a.footPoly?a.groundDepth:a.y,db=b.footPoly?b.groundDepth:b.y;
   return da-db;
  }));
  // Ground receives the majority of each lamp's illumination. Opaque walls
  // and roofs are drawn over it, so the floor light cannot brighten rooftops.
  // Static ground lighting is precomposited into the weather-specific terrain cache.
  var readyKey=[assets.properties,assets.buildings,assets.cliff,assets.streetlamp].map(function(img){return img&&img.naturalWidth||0;}).join('/');
  var scene=W.staticArchitecture;
  if(!W.lowMemoryGraphics&&(!scene||scene.weather!==W.weatherName||scene.readyKey!==readyKey)){
   var cv=document.createElement('canvas');cv.width=W.width;cv.height=W.height;
   var cc=cv.getContext('2d');
   sorted.forEach(function(o){drawOne(o,cc,true);});
   // Cool ambient affects opaque walls before their local light sources.
   if(W.drawAmbientMaterial)W.drawAmbientMaterial(cc,W.width,W.height,true);
   // Facades receive small source-local bounce, not the ground lightmap.
   if(W.drawFacadeBounce)W.drawFacadeBounce(cc);
   // Emissive bloom is clipped to architectural pixels and baked once per
   // weather preset. It can no longer paint over an actor or through a roof.
   if(W.drawEmitterHalos)W.drawEmitterHalos(cc,0,0,0,true);
   scene={weather:W.weatherName,readyKey:readyKey,canvas:cv};
   W.staticArchitecture=scene;
  }
  // Dynamic cast shadows belong to the ground, not to the character sprite.
  // Architecture composited afterward naturally covers any hidden portions.
  if(W.drawActorCastShadow)actors.forEach(function(a){
   var z=W.heightAt?W.heightAt(a.x,a.y):0;
   W.drawActorCastShadow(c,a.x,a.y-z,a.y);
  });
  if(W.lowMemoryGraphics){
   // Drawing only the camera-visible sprites avoids a 3000x1900 offscreen
   // texture and eliminates the empty-but-cached architecture on Android.
   sorted.forEach(function(o){drawOne(o,c,false);});
  }else{
   c.drawImage(scene.canvas,cx,cy,M.explore.pixelW,M.explore.pixelH,cx,cy,M.explore.pixelW,M.explore.pixelH);
  }
  // The small stream source remains animated, not frozen into the static atlas.
  if(W.drawSpring)W.drawSpring(c,t);
  actors.forEach(function(a){
   var z=W.heightAt?W.heightAt(a.x,a.y):0;
   var actorBoost=W.actorLightAt?W.actorLightAt(a.x,a.y):0;
   c.save();c.filter='brightness('+Math.min(1.06,Math.max(.55,W.materialLevel())+actorBoost).toFixed(3)+')';
   if(a.enemy)W.drawEnemy(c,a.x,a.y-z,a.id,t/1000);
   else W.drawPerson(c,a.x,a.y-z,M.explore.clock,1,M.explore.facing);c.restore();
  });
  // Occlusion is local to each actor; drawing the raster sprite through a
  // tightly clipped area preserves real timber/stone silhouettes and roofs.
  // A character on the front doorstep remains visible, but one passing behind
  // the back wall disappears under the artwork rather than floating on its roof.
  actors.forEach(function(a){
   var actorY=a.y-(W.heightAt?W.heightAt(a.x,a.y):0);
   for(var i=0;i<sorted.length;i++){
    var o=sorted[i],oHeight=W.heightAt?W.heightAt(o.x,o.y):0;
    if(!W.actorBehindObject(o,a.x,a.y))continue;
    var dw=o.property?o.drawW:o.w,dh=o.property?o.drawH:o.h;
    var top=(o.property?o.drawTop:o.y-o.h)-oHeight;
    if(a.x<o.x-dw/2-30||a.x>o.x+dw/2+30||actorY<top-6||actorY-112>top+dh+6)continue;
    c.save();c.beginPath();c.rect(a.x-40,actorY-112,80,123);c.clip();drawOne(o);c.restore();
   }
  });
  if(W.debugCollision){
   c.save();c.lineWidth=2;c.strokeStyle='#ff5f67';c.fillStyle='#fc383326';
   W.buildingFootprints.forEach(function(o){c.beginPath();o.footScreen.forEach(function(p,i){if(i===0)c.moveTo(p.x,p.y);else c.lineTo(p.x,p.y);});c.closePath();c.fill();c.stroke();});
   c.restore();
  }
if(bridgeImage&&bridgeImage.naturalWidth)W.drawRegisteredBridge(c,bridgeImage,true);
 // Ambient material tint was already applied to the terrain and architecture
 // caches before local emission. Do not tint the final frame over the lamps.
 if(W.drawDebugEmitters)W.drawDebugEmitters(c);
 if(W.environment.fog>0){c.save();c.globalAlpha=Math.min(.35,W.environment.fog);c.fillStyle='#a5bbc4';c.fillRect(cx,cy,M.explore.pixelW,M.explore.pixelH);c.restore();}
 if(W.drawWeatherAir)W.drawWeatherAir(c,cx,cy,t);
 // All trade names are now mounted on their actual wooden shop signs.
};
var pending=[];
if(typeof Image==='function')pending=[load('properties','assets/properties-neutral.webp'),load('ground','./assets/asset-adcc386f9448d49b.webp'),load('cliff','./assets/asset-51837aaf7f58833f.webp'),load('terrain','./assets/asset-11d378362d8a4892.webp'),load('buildings','assets/buildings-neutral.webp'),load('hero','./assets/asset-7e8e866e56555c1b.webp'),load('walk','./assets/asset-59df275c7cd4a8cc.webp'),load('stream','./assets/asset-f58863e0a5524fa1.webp'),load('bridge','./assets/asset-5286a9d75a46840f.webp')];
pending.push(load('streetlamp','assets/streetlamp-v25.webp'));
M.RasterVillage={ready:Promise.all(pending),objects:objects};
function spawn(){var p=W.project(15,17);M.s.worldX=p.x;M.s.worldY=p.y;M.s.worldVersion=6;M.s.district='willowmere';}
if(M.s.worldVersion!==6){spawn();M.save();}
else if(!W.canStand(M.s.worldX,M.s.worldY)){
 var old=W.unproject(M.s.worldX,M.s.worldY),found=null;
 for(var ring=1;ring<=30&&!found;ring++){
  var radius=ring*.12;
  for(var k=0;k<48;k++){var a=k*Math.PI/24;
   var pt=W.project(old.u+Math.cos(a)*radius,old.v+Math.sin(a)*radius);
   if(W.canStand(pt.x,pt.y)){found=pt;break;}
  }
 }
 if(found){M.s.worldX=found.x;M.s.worldY=found.y;M.save();}
 else {spawn();M.save();}
}
var select=M.selectClass;M.selectClass=function(name){select(name);spawn();M.save();if(M.explore)M.explore.firstFrame=true;};
var visit=M.visit;M.visit=function(id){if(id==='square'){M.rest();return;}visit(id);};
})(window.MQ);


