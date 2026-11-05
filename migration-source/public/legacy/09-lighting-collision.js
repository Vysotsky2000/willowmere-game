
/* Build 17: cached source-based ground light, directional doorway spill, symmetric
   boot collision, accessible doorways, and feathered foundation contact.
   2.5D point lights: authored emitters, ground-plane occluders and moving actor shadows.
   Horizontal ground coordinates are (screenX, screenY * 2); height is independent. */
(function(M){
'use strict';
var W=M.WorldArt;
// Dark materials are separate from emission, so darkness never dims the light pass.
W.materialLevel=function(){
 var levels={Clear:1,Dusk:.72,Night:.53,Rain:.56,Fog:.65,Snow:.78};
 return levels[W.weatherName]||.45;
};
var emissive=new WeakMap(),filteredMaterials=new WeakMap();
W.materialFilter=function(){var sat={Clear:1,Dusk:.91,Night:.80,Rain:.85,Fog:.79,Snow:.83};return 'brightness('+W.materialLevel()+') saturate('+(sat[W.weatherName]||.85)+')';};
// Build 20: ambient is a material property, not a translucent blanket
// painted over lanterns, characters and lit windows at the end of the frame.
W.drawAmbientMaterial=function(c,w,h,alphaClipped){
 var amount=W.environment.ambientStrength;
 if(!amount)return;
 c.save();c.globalCompositeOperation=alphaClipped?'source-atop':'source-over';
 c.globalAlpha=amount;c.fillStyle=W.environment.ambient;
 c.fillRect(0,0,w,h);c.restore();
};

W.drawMaterial=function(c,im){var args=Array.prototype.slice.call(arguments,2),level=W.materialLevel();
 // Mobile: avoid allocating and retaining two full-image filtered/emissive
 // copies for every building atlas. Draw the original asset directly so a
 // lost intermediary GPU texture cannot make an entire village invisible.
 if(W.lowMemoryGraphics){
  c.save();c.filter=W.materialFilter();c.drawImage.apply(c,[im].concat(args));c.restore();
  return;
 }
 var cache=filteredMaterials.get(im),weather=W.weatherName||'Night';
 if(!cache||cache.weather!==weather){
  var cv=document.createElement('canvas');cv.width=im.width;cv.height=im.height;
  var fc=cv.getContext('2d');fc.filter=W.materialFilter();fc.drawImage(im,0,0);
  cache={weather:weather,canvas:cv};filteredMaterials.set(im,cache);
 }
 c.drawImage.apply(c,[cache.canvas].concat(args));
 if(level>=1||!W.environment.windowGlow)return;
 var mask=emissive.get(im);
 if(!mask){mask=document.createElement('canvas');mask.width=im.width;mask.height=im.height;var mc=mask.getContext('2d');mc.drawImage(im,0,0);var pixels=mc.getImageData(0,0,im.width,im.height),d=pixels.data;
 for(var k=0;k<d.length;k+=4){var red=d[k],g=d[k+1],b=d[k+2];var warm=red>185&&g>108&&red>g*1.26&&g>b*1.24,blue=b>175&&g>112&&b>red*1.42&&b>g*1.09;var strength=warm?Math.pow(Math.max(0,(red-178)/77),1.55):blue?Math.pow(Math.max(0,(b-172)/83),1.55):0;d[k+3]*=Math.min(.94,strength);}
 mc.putImageData(pixels,0,0);emissive.set(im,mask);}
 c.save();c.globalAlpha=W.environment.windowGlow;c.drawImage.apply(c,[mask].concat(args));c.restore();
};
var maps={
 tavern:[[.18,.39,'window'],[.40,.48,'window'],[.69,.56,'window'],[.79,.65,'window'],[.28,.61,'lamp'],[.32,.75,'lamp'],[.70,.75,'window']],
 smith:[[.51,.61,'forge'],[.23,.66,'window'],[.79,.57,'lamp']],
 alchemist:[[.37,.37,'blue'],[.45,.42,'blue'],[.34,.64,'blue'],[.62,.70,'window'],[.54,.75,'lamp']],
 stable:[[.15,.56,'lamp'],[.56,.68,'lamp']],
 cottage:[[.41,.35,'window'],[.30,.64,'window'],[.64,.60,'window'],[.56,.79,'lamp']],
 tower:[[.40,.45,'blue']],well:[[.77,.45,'lamp']],board:[[.08,.33,'lamp']]
};
function center(poly){return {x:poly.reduce(function(s,p){return s+p.x;},0)/poly.length,y:poly.reduce(function(s,p){return s+p.y;},0)/poly.length};}
function ring(x,y,r){var out=[];for(var i=0;i<8;i++){var a=i*Math.PI/4;out.push({x:x+Math.cos(a)*r,y:y+Math.sin(a)*r});}return out;}
var blockers=W.objects.map(function(o){var z=W.heightAt?W.heightAt(o.x,o.y):0;
 var poly=o.footScreen?o.footScreen.map(function(p){return {x:p.x,y:(p.y-z)*2};}):ring(o.x,(o.y-z)*2,o.kind===6?9:o.kind===9?75:16);
 return {owner:o,poly:poly,height:o.footScreen?Math.max(90,(o.drawH||o.h)*.65):o.kind===6?160:o.kind===9?170:60,center:center(poly)};
});
var sources=[];
// The ground-plane emitter must sit just beyond its own solid facade.
// A few small cottage atlas anchors otherwise placed lights *inside* stone walls.
function outsideOwnFootprint(L){
 if(!L.owner||!L.owner.footScreen)return L;
 var o=L.owner,z=W.heightAt?W.heightAt(o.x,o.y):0;
 var poly=o.footScreen.map(function(p){return {x:p.x,y:(p.y-z)*2};});
 var tries=0;
 while(pointInPolygon(L.x,L.y,poly)&&tries++<9){
  L.x+=L.nx*6;L.y+=L.ny*6;
 }
 return L;
}
function facadeNormalAt(o,x,y){
 var edge=o.frontEdge;if(!edge)return null;
 var best=null,dist=Infinity;
 for(var i=0;i<2;i++){
  var a=edge[i],b=edge[i+1],vx=b.x-a.x,vy=(b.y-a.y)*2;
  var t=Math.max(0,Math.min(1,((x-a.x)*vx+(y-a.y*2)*vy)/(vx*vx+vy*vy||1)));
  var d=Math.hypot(x-a.x-vx*t,y-a.y*2-vy*t);
  if(d<dist){var len=Math.hypot(vx,vy)||1;best={nx:-vy/len,ny:vx/len};dist=d;}
 }
 return best;
}
W.objects.forEach(function(o){var conf=maps[o.id]||maps[o.kind===5?'cottage':o.kind===4?'tower':o.kind===7?'well':o.kind===8?'board':''];if(!conf)return;
 var width=o.drawW||o.w,height=o.drawH||o.h,left=o.x-width/2,top=o.drawTop===undefined?o.y-height:o.drawTop,z=W.heightAt?W.heightAt(o.x,o.y):0;
 conf.forEach(function(q){var sx=left+q[0]*width,sy=top+q[1]*height-z,baseY=o.y-z,nx=0,ny=1;
  if(o.frontEdge){var edge=q[0]<.5?o.frontEdge.slice(0,2):o.frontEdge.slice(1,3),a=edge[0],b=edge[1];
   var t=Math.max(0,Math.min(1,(sx-a.x)/(b.x-a.x)));baseY=a.y+(b.y-a.y)*t-z;
   nx=-(b.y-a.y)*2;ny=b.x-a.x;var len=Math.hypot(nx,ny);nx/=len;ny/=len;
  }
  var type=q[2],radius=type==='forge'?165:type==='lamp'?120:type==='blue'?96:104;
  var sourceHeight=Math.max(24,baseY-sy);
  var upperFloorFalloff=(type==='window'||type==='blue')?Math.max(.34,Math.min(1,58/sourceHeight)):1;
  sources.push(outsideOwnFootprint({owner:o,x:sx+nx*5,y:baseY*2+ny*5,emitX:sx,emitY:sy,height:sourceHeight,nx:nx,ny:ny,wall:!!o.frontEdge,type:type,radius:radius,color:type==='blue'?'82,170,159':type==='forge'?'255,142,65':'255,194,116',power:(type==='forge'?.38:type==='lamp'?.26:type==='blue'?.18:.13)*upperFloorFalloff}));
 });
});
// Doorway and forge spill is registered on reachable exterior pavement.
// This lights the road rather than putting an artificial halo under a house.
var doorLights={
 tavern:{color:'255,181,101',power:.33,radius:160},
 smith:{color:'255,149,75',power:.40,radius:188},
 alchemist:{color:'90,167,157',power:.23,radius:130},
 stable:{color:'255,189,111',power:.25,radius:142}
};
Object.keys(doorLights).forEach(function(id){
 var poi=W.pois.find(function(p){return p.id===id;}),o=W.objects.find(function(o){return o.id===id;});
 if(!poi||!o)return;
 var q=doorLights[id],dx=poi.entryX-o.x,dy=(poi.entryY-o.y)*2;
 var d=Math.hypot(dx,dy)||1,nx=dx/d,ny=dy/d;
 var face=facadeNormalAt(o,poi.entryX,poi.entryY*2);
 if(face){nx=face.nx;ny=face.ny;}
 sources.push(outsideOwnFootprint({owner:o,x:poi.entryX,y:poi.entryY*2,emitX:poi.entryX,emitY:poi.entryY-15,height:28,
  nx:nx,ny:ny,wall:true,type:'door',radius:q.radius,color:q.color,power:q.power}));
});
// Bridge lamps use the same coordinate registration as the stone deck.
[[13.3,22.4],[14.7,19.6]].forEach(function(q){var p=W.project(q[0],q[1]);sources.push({x:p.x,y:p.y*2,emitX:p.x,emitY:p.y-18,height:28,nx:0,ny:1,wall:false,radius:110,color:'255,190,102',power:.4});});
// Village street posts are independent alpha-clipped geometry. Their ground
// light is authored at the lantern's projected ground position, not as a
// painted halo surrounding the raster sprite. Existing buildings occlude it.
(W.streetLamps||[]).forEach(function(o){
 var z=W.heightAt?W.heightAt(o.x,o.y):0;
 sources.push({owner:o,x:o.x+o.w*.29,y:(o.y-z)*2,
  emitX:o.x+o.w*.29,emitY:o.y-z-o.h*.57,height:o.h*.57,
  nx:0,ny:1,wall:false,type:'street',radius:104,
  color:'255,182,102',power:.34});
});
function path(c,poly){c.beginPath();poly.forEach(function(p,i){if(i)c.lineTo(p.x,p.y);else c.moveTo(p.x,p.y);});c.closePath();}
function pointInPolygon(x,y,poly){
 var inside=false;
 for(var i=0,j=poly.length-1;i<poly.length;j=i++){
  var a=poly[i],b=poly[j];
  if((a.y>y)!==(b.y>y)){
   var at=(b.x-a.x)*(y-a.y)/(b.y-a.y)+a.x;
   if(x<at)inside=!inside;
  }
 }
 return inside;
}
function shadow(c,L,poly,height){
 // Build 22: project from the *far* edges, never the light-facing wall.
 // Extruding the near edge stopped the shadow inside the building footprint
 // (or projected an artificial dark wedge toward the lamp). Select edges
 // whose outward normal points away from the emitter, independent of winding.
 if(pointInPolygon(L.x,L.y,poly))return;
 var mid=center(poly),dist=Math.hypot(mid.x-L.x,mid.y-L.y);
 if(dist<1||dist>=L.radius*.94)return;
 var extent=Math.min(3.0,1+height/Math.max(80,L.height),
   (L.radius+9)/Math.max(12,dist));
 if(extent<=1.015)return;
 var signed=0;
 for(var k=0;k<poly.length;k++){
  var a=poly[k],b=poly[(k+1)%poly.length];signed+=a.x*b.y-b.x*a.y;
 }
 var insideSign=signed>=0?1:-1;
 var far=poly.map(function(p){return {x:L.x+(p.x-L.x)*extent,y:L.y+(p.y-L.y)*extent};});
 // The footprint itself is occluded, but the building artwork covers it.
 c.fillStyle='rgba(0,0,0,.48)';path(c,poly);c.fill();
 for(var i=0;i<poly.length;i++){
  var j=(i+1)%poly.length,a=poly[i],b=poly[j];
  var mx=(a.x+b.x)/2,my=(a.y+b.y)/2;
  var facing=(b.x-a.x)*(L.y-my)-(b.y-a.y)*(L.x-mx);
  // The light is on the polygon-interior side of a far edge.
  // For a positive signed-area polygon this means facing > 0; for a
  // negative signed-area polygon facing < 0. The old sign was reversed.
  if(facing*insideSign<=1e-4)continue;
  var fm={x:(far[i].x+far[j].x)/2,y:(far[i].y+far[j].y)/2};
  var grad=c.createLinearGradient(mx,my,fm.x,fm.y);
  var shade=Math.max(.12,Math.min(.64,.64*(1-dist/L.radius)));
  grad.addColorStop(0,'rgba(0,0,0,'+shade.toFixed(3)+')');
  grad.addColorStop(.23,'rgba(0,0,0,'+(shade*.72).toFixed(3)+')');
  grad.addColorStop(.65,'rgba(0,0,0,'+(shade*.25).toFixed(3)+')');
  grad.addColorStop(1,'rgba(0,0,0,0)');
  c.fillStyle=grad;path(c,[a,b,far[j],far[i]]);c.fill();
 }
}
// Build 23: a broad, irregularly attenuated light field replaces the concentric
// circular bands. The terrain's existing texture remains visible through the
// light, and the last third fades continuously to zero without a visible rim.
// World-plane coordinates have a 2:1 ellipse in screen space.
function groundLightAttenuation(L,dx,dy){
 var d=Math.hypot(dx,dy)/L.radius;
 if(d>=1)return 0;
 var angle=Math.atan2(dy,dx),phase=L.x*.013+L.y*.019;
 // Low-frequency variation describes irregular ground materials and partial
 // occlusion, not a painted circle or a moving decorative effect.
 var width=1+.075*Math.sin(angle*3+phase)+.035*Math.sin(angle*7-phase*.65);
 var core=Math.exp(-3.2*Math.pow(d/width,2));
 var taper=Math.min(1,(1-d)/.37);
 taper=taper*taper*(3-2*taper);
 return core*taper;
}
// Bake once per static source. A geometry-derived shadow mask is subtracted
// after the diffuse field, so opaque walls still block illumination.
function bake(L){
 var r=L.radius,cv=document.createElement('canvas');cv.width=r*2;cv.height=r;
 var c=cv.getContext('2d');
 function groundTransform(g){g.translate(r,r/2);g.scale(1,.5);g.translate(-L.x,-L.y);}
 var rgba=L.color.split(',').map(Number),pixels=c.createImageData(r*2,r),data=pixels.data;
 var phase=L.x*.019-L.y*.011;
 for(var yy=0;yy<r;yy++){
  var dy=(yy-r*.5+.5)*2;
  for(var xx=0;xx<r*2;xx++){
   var dx=xx-r+.5,a=groundLightAttenuation(L,dx,dy);
   if(a<=0)continue;
   // Very gentle mottling stops smooth artificial light bands being pasted
   // over cobblestone; all light is static and tied to actual emitters.
   var texture=.96+.025*Math.sin(dx*.13+phase)*Math.cos(dy*.10-phase)+.015*Math.cos((dx+dy)*.065+phase);
   var idx=(yy*r*2+xx)*4;
   data[idx]=rgba[0];data[idx+1]=rgba[1];data[idx+2]=rgba[2];
   data[idx+3]=Math.round(255*Math.min(1,L.power*a*texture));
  }
 }
 c.putImageData(pixels,0,0);
 c.save();groundTransform(c);
 if(L.wall){
  // Fade smoothly from the interior side of the wall toward the exterior.
  // Unlike clipping a polygon, this creates no hard diagonal line on the road.
  var a=L.x-L.nx*34,b=L.y-L.ny*34;
  var m=c.createLinearGradient(a,b,L.x+L.nx*62,L.y+L.ny*62);
  m.addColorStop(0,'rgba(0,0,0,0)');
  m.addColorStop(.28,'rgba(0,0,0,.07)');
  m.addColorStop(.52,'rgba(0,0,0,.82)');
  m.addColorStop(1,'rgba(0,0,0,1)');
  c.globalCompositeOperation='destination-in';c.fillStyle=m;
  c.fillRect(L.x-r,L.y-r,r*2,r*2);c.globalCompositeOperation='source-over';
 }
 c.restore();
 // Blockers are painted into a separate mask and blurred *before* subtracting
 // from the light. This creates soft penumbrae without per-frame ray casting.
 var shadowMask=document.createElement('canvas');shadowMask.width=r*2;shadowMask.height=r;
 var sc=shadowMask.getContext('2d');sc.save();groundTransform(sc);
 sc.fillStyle='#000';
 blockers.forEach(function(b){
  if(Math.hypot(b.center.x-L.x,b.center.y-L.y)>r+145)return;
  // A window also casts darkness behind its *own* building. Its emitter
  // has already been moved to the exterior side of the physical footprint.
  shadow(sc,L,b.poly,b.height);
 });
 sc.restore();
 c.save();c.globalCompositeOperation='destination-out';
 c.filter='blur(13px)';c.drawImage(shadowMask,0,0);c.restore();
 L.canvas=cv;return cv;
}
var moving=document.createElement('canvas');moving.width=400;moving.height=200;var mc=moving.getContext('2d');
// Light-aware actor shadows are drawn onto the ground *before* opaque
// architecture, so a shadow never appears painted on a roof or wall.
// Only nearby visible emitters participate. This avoids generic black
// ellipses under every character and keeps the per-frame cost bounded.
function segmentCross(a,b,c,d){
 var rx=b.x-a.x,ry=b.y-a.y,sx=d.x-c.x,sy=d.y-c.y;
 var den=rx*sy-ry*sx;if(Math.abs(den)<1e-7)return false;
 var qx=c.x-a.x,qy=c.y-a.y,t=(qx*sy-qy*sx)/den,u=(qx*ry-qy*rx)/den;
 return t>.035&&t<.975&&u>=0&&u<=1;
}
function blockedLight(L,x,y){
 var a={x:L.x,y:L.y},b={x:x,y:y},minX=Math.min(a.x,b.x),maxX=Math.max(a.x,b.x),minY=Math.min(a.y,b.y),maxY=Math.max(a.y,b.y);
 for(var k=0;k<blockers.length;k++){
  var block=blockers[k],p=block.poly;
  if(block.center.x<minX-100||block.center.x>maxX+100||block.center.y<minY-100||block.center.y>maxY+100)continue;
  for(var j=0;j<p.length;j++)if(segmentCross(a,b,p[j],p[(j+1)%p.length]))return true;
 }
 return false;
}
W.drawActorCastShadow=function(c,x,y,groundY){
 if(W.isSwimmableWater&&W.isSwimmableWater(x,groundY===undefined?y:groundY))return;
 // Fine ambient contact shadow keeps boots grounded even between lanterns.
 // Only a few pixels tall; it does not pretend to be a cast shadow.
 c.save();c.translate(x,y);c.scale(1,.27);
 var contact=c.createRadialGradient(0,0,0,0,0,12);
 contact.addColorStop(0,'rgba(3,9,14,.16)');
 contact.addColorStop(.52,'rgba(3,9,14,.07)');
 contact.addColorStop(1,'rgba(3,9,14,0)');
 c.fillStyle=contact;c.fillRect(-12,-12,24,24);
 c.restore();
 var lights=[],gy=(groundY===undefined?y:groundY)*2;
 for(var i=0;i<sources.length;i++){
  var L=sources[i],dx=x-L.x,dy=gy-L.y,d=Math.hypot(dx,dy);
  if(d<13||d>L.radius*.72)continue;
  if(L.wall&&(dx*L.nx+dy*L.ny)<-8)continue;
  if(blockedLight(L,x,gy))continue;
  var power=L.power*(1-d/L.radius);
  if(power>.045)lights.push({L:L,dx:dx,dy:dy,d:d,power:power});
 }
 lights.sort(function(a,b){return b.power-a.power;});
 c.save();
 for(var j=0;j<Math.min(2,lights.length);j++){
  var q=lights[j],ux=q.dx/q.d,uy=q.dy/q.d;
  var len=Math.min(35,10+q.L.height*.28+q.d*.09),angle=Math.atan2(uy*.5,ux);
  c.save();c.translate(x+ux*len*.47,y+uy*len*.235+1);
  c.rotate(angle);c.scale(len*.62+7,3.6+j*.4);
  var g=c.createRadialGradient(0,0,0,0,0,1);
  var alpha=Math.min(.26,q.power*.47);
  g.addColorStop(0,'rgba(3,8,13,'+alpha+')');
  g.addColorStop(.65,'rgba(3,8,13,'+(alpha*.38)+')');
  g.addColorStop(1,'rgba(3,8,13,0)');
  c.fillStyle=g;c.beginPath();c.arc(0,0,1,0,Math.PI*2);c.fill();c.restore();
 }
 c.restore();
};
// Build 19: actors share the world lighting instead of remaining at the same
// flat nighttime brightness while walking from a dark road into a lantern pool.
// The same solid-footprint ray test used by cast shadows prevents illumination
// passing through a different house, tree trunk, or wall.
W.actorLightAt=function(x,y){
 var gy=y*2,total=0;
 for(var i=0;i<sources.length;i++){
  var L=sources[i],dx=x-L.x,dy=gy-L.y,d=Math.hypot(dx,dy);
  if(d>L.radius*.88)continue;
  if(L.wall&&dx*L.nx+dy*L.ny < -7)continue;
  if(blockedLight(L,x,gy))continue;
  var falloff=groundLightAttenuation(L,dx,dy);
  total+=L.power*falloff;
 }
 // Neutral sprites no longer contain exterior radiance. Keep a restrained
 // agreement between the actor and ground rather than brightening the hero
 // as though standing inside the old artificial light pool.
 return Math.min(.12,total*.24)*Math.max(0,W.environment.windowGlow);
};
W.lightSources=sources;W.lightBlockers=blockers;
W.shadowProjection=function(light,point,height){var f=height>=light.height?8:Math.min(8,light.height/Math.max(1,light.height-height));return {x:light.x+(point.x-light.x)*f,y:light.y+(point.y-light.y)*f};};
W.drawLocalLighting=function(c,cx,cy,px,py,t,layerStrength,viewW,viewH){
 var strength=W.environment.windowGlow*(layerStrength===undefined?1:layerStrength);if(strength<=0)return;
 viewW=viewW||M.explore.pixelW;viewH=viewH||M.explore.pixelH;
 c.save();c.globalCompositeOperation='screen';
 sources.forEach(function(L,i){var r=L.radius,x=L.x-r,y=(L.y-r)/2;if(x>cx+viewW||x+r*2<cx||y>cy+viewH||y+r<cy)return;
  var base=L.canvas||bake(L),near=Math.hypot(px-L.x,py*2-L.y)<r&&!W.isSwimmableWater(px,py);
  // Street posts can read slightly brighter than distant upstairs windows,
  // without reviving the huge overlapping circles removed in Build 24.
  c.globalAlpha=Math.min(1,strength*(L.type==='street'?2.25:1))*(.97+.03*Math.sin(t/610+i*2.3));
  if(near){mc.clearRect(0,0,400,200);mc.globalCompositeOperation='source-over';mc.drawImage(base,0,0);mc.save();mc.translate(r,r/2);mc.scale(1,.5);mc.translate(-L.x,-L.y);mc.globalCompositeOperation='destination-out';mc.fillStyle='rgba(0,0,0,.45)';shadow(mc,L,ring(px,py*2,5),65);mc.restore();c.drawImage(moving,0,0,r*2,r,x,y,r*2,r);}
  else c.drawImage(base,x,y);
 });c.restore();
};
var litGroundCache=null;
W.getLitGround=function(world){
 var weather=W.weatherName||'Night',rev=W.groundRevision||0;
 if(litGroundCache&&litGroundCache.weather===weather&&litGroundCache.rev===rev&&litGroundCache.source===world)return litGroundCache.canvas;
 var cv=document.createElement('canvas');cv.width=W.width;cv.height=W.height;
 var cc=cv.getContext('2d');cc.save();cc.filter=W.materialFilter();cc.drawImage(world,0,0);cc.restore();
 W.drawAmbientMaterial(cc,W.width,W.height,false);
 // The painted atlas used to include light-pool decals, now removed. Runtime
 // emitters should lightly reveal nearby cobble texture, not relight a broad
 // circular zone from every upstairs window and lantern at once.
 W.drawLocalLighting(cc,0,0,-1e6,-1e6,0,.22,W.width,W.height);
 litGroundCache={weather:weather,rev:rev,source:world,canvas:cv};return cv;
};
// Build 19: visible emissive bloom is part of the architecture material, not
// a translucent disc painted *on top* of characters, roofs, and foreground
// trees. The existing alpha of the building cache clips the bloom precisely.
// Ground illumination remains in the separately shadowed source light map.

// Only the masonry/timber immediately surrounding a real emitter receives
// architectural bounce. Ground-plane lamp discs are never copied onto roofs.
W.drawFacadeBounce=function(c){
 var strength=W.environment.windowGlow;if(!strength)return;
 c.save();c.globalCompositeOperation='source-atop';
 sources.forEach(function(L){
  if(L.type==='door'&&!L.owner)return;
  var radius=L.type==='forge'?62:L.type==='door'?50:L.type==='street'?29:L.type==='lamp'?43:L.type==='blue'?38:35;
  var power=L.type==='forge'?.28:L.type==='door'?.20:L.type==='street'?.12:L.type==='lamp'?.19:L.type==='blue'?.18:.14;
  var x=L.emitX,y=L.emitY;
  var grad=c.createRadialGradient(x,y,2,x,y,radius);
  grad.addColorStop(0,'rgba('+L.color+','+(power*strength)+')');
  grad.addColorStop(.34,'rgba('+L.color+','+(power*strength*.55)+')');
  grad.addColorStop(.7,'rgba('+L.color+','+(power*strength*.15)+')');
  grad.addColorStop(1,'rgba('+L.color+',0)');
  c.fillStyle=grad;c.fillRect(x-radius,y-radius,radius*2,radius*2);
 });c.restore();
};
W.drawEmitterHalos=function(c,cx,cy,t,architectureOnly){
 var strength=W.environment.windowGlow;if(!strength)return;
 c.save();c.globalCompositeOperation=architectureOnly?'source-atop':'screen';
 var vw=architectureOnly?W.width:M.explore.pixelW,vh=architectureOnly?W.height:M.explore.pixelH;
 sources.forEach(function(L,i){
  var r=L.type==='forge'?18:L.type==='blue'?13:L.type==='street'?10:L.type==='lamp'?12:9;
  if(L.emitX<cx-r||L.emitX>cx+vw+r||L.emitY<cy-r||L.emitY>cy+vh+r)return;
  var g=c.createRadialGradient(L.emitX,L.emitY,0,L.emitX,L.emitY,r);
  var power=L.type==='forge'?.17:L.type==='blue'?.12:.10;
  g.addColorStop(0,'rgba('+L.color+','+power+')');
  g.addColorStop(.45,'rgba('+L.color+','+(power*.34)+')');
  g.addColorStop(1,'rgba('+L.color+',0)');
  c.globalAlpha=strength;c.fillStyle=g;c.fillRect(L.emitX-r,L.emitY-r,r*2,r*2);
 });c.restore();
};
W.drawDebugEmitters=function(c){if(!W.debugLightSources)return;
 c.save();c.globalCompositeOperation='source-over';
 sources.forEach(function(L){c.fillStyle='#fff6c1';c.strokeStyle='#193b35';c.lineWidth=2;
  c.beginPath();c.arc(L.emitX,L.emitY,4,0,Math.PI*2);c.fill();c.stroke();});c.restore();
};
})(window.MQ);

