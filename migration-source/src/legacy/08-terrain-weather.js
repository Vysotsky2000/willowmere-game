

/* Terrain height, material effects and weather. Simulation coordinates stay on the ground plane. */
(function(M){
'use strict';
var W=M.WorldArt;
function hill(u,v,cu,cv,ru,rv,h){var d=Math.pow((u-cu)/ru,2)+Math.pow((v-cv)/rv,2);return d<1?h*Math.pow(1-d,2):0;}
W.heightAt=function(x,y){var p=W.unproject(x,y);return hill(p.u,p.v,7,9.5,4,2.4,36)+hill(p.u,p.v,23,7,4,4,23);};
W.pickGround=function(x,y){var gy=y;for(var i=0;i<12;i++)gy=y+W.heightAt(x,gy);return {x:x,y:gy};};
W.paintElevatedGround=function(c,im){
 // A small raster mesh supplies real continuous slopes without a second coordinate system.
 var n=60,src=im.width/n;
 // Continue the original painted ground beyond the rectangular simulation
 // domain. Previously its sharp diamond boundary exposed a black triangle
 // beside the upper village on portrait phones. This is scenery only:
 // collision and gameplay remain strictly inside the original 30x30 map.
 // Two-cell atlas patches keep this extension cheap on Android.
 for(var ov=-12;ov<n+12;ov+=2)for(var ou=-12;ou<n+12;ou+=2){
  if(ou>=0&&ou<n&&ov>=0&&ov<n)continue;
  var su=Math.max(0,Math.min(n-2,ou)),sv=Math.max(0,Math.min(n-2,ov));
  var over=Math.max(-ou,ou-(n-2),-ov,ov-(n-2),0);
  var fade=Math.max(.07,Math.min(1,(13-over)/11));
  var aa=W.project(ou/2,ov/2),bb=W.project((ou+2)/2,ov/2),dd=W.project(ou/2,(ov+2)/2);
  c.save();c.globalAlpha=fade;
  c.transform((bb.x-aa.x)/(src*2),(bb.y-aa.y)/(src*2),
              (dd.x-aa.x)/(src*2),(dd.y-aa.y)/(src*2),aa.x,aa.y);
  c.drawImage(im,su*src,sv*src,src*2,src*2,0,0,src*2+.6,src*2+.6);
  c.restore();
 }
 for(var v=0;v<n;v++)for(var u=0;u<n;u++){
  var a=W.project(u/2,v/2),b=W.project((u+1)/2,v/2),d=W.project(u/2,(v+1)/2);
  a.y-=W.heightAt(a.x,a.y);b.y-=W.heightAt(b.x,b.y);d.y-=W.heightAt(d.x,d.y);
  c.save();c.transform((b.x-a.x)/src,(b.y-a.y)/src,(d.x-a.x)/src,(d.y-a.y)/src,a.x,a.y);
  c.drawImage(im,u*src,v*src,Math.min(src+.6,im.width-u*src),Math.min(src+.6,im.height-v*src),0,0,src+.6,src+.6);c.restore();
 }
};
var presets={
 Night:{ambient:'#142438',ambientStrength:.13,windowGlow:.92,wetness:.16,fog:.02,snow:0,rain:0},
 Dusk:{ambient:'#1b293c',ambientStrength:.10,windowGlow:.82,wetness:.16,fog:.025,snow:0,rain:0},
 Rain:{ambient:'#162536',ambientStrength:.17,windowGlow:.95,wetness:.9,fog:.1,snow:0,rain:.7},
 Fog:{ambient:'#334450',ambientStrength:.14,windowGlow:.7,wetness:.35,fog:.28,snow:0,rain:0},
 Snow:{ambient:'#637687',ambientStrength:.18,windowGlow:1,wetness:0,fog:.07,snow:.75,rain:0},
 Clear:{ambient:'#c6ad7f',ambientStrength:.06,windowGlow:.15,wetness:0,fog:0,snow:0,rain:0}
};
W.environment.rain=0;
W.setWeather=function(name){if(!presets[name])return false;W.setEnvironment(presets[name]);W.weatherName=name;return true;};
W.setWeather('Night');
var patches=[];var seed=411;
function rnd(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
for(var i=0;i<440;i++){var p=W.project(2+rnd()*26,2+rnd()*26);if(W.canWalk(p.x,p.y)&&W.surfaceAt(p.x,p.y)!=='stone-bridge')patches.push({x:p.x,y:p.y,h:W.heightAt(p.x,p.y),r:5+rnd()*16,seed:rnd()*6.28});}
W.drawWeatherGround=function(c,cx,cy,t){var e=W.environment;if(!e.wetness&&!e.snow)return;
 c.save();
 patches.forEach(function(p,i){if(p.x<cx-30||p.x>cx+M.explore.pixelW+30||p.y<cy-30||p.y>cy+M.explore.pixelH+30)return;
  var y=p.y-p.h;
  if(e.wetness>.25&&i%3===0){
   c.globalAlpha=e.wetness*.30;c.fillStyle='#7a9ca9';c.beginPath();
   for(var j=0;j<13;j++){var a=j*Math.PI/6,r=p.r*(.8+.18*Math.sin(j*2.7+p.seed));var x=p.x+Math.cos(a)*r,py=y+Math.sin(a)*r*.35;if(j===0)c.moveTo(x,py);else c.lineTo(x,py);}c.closePath();c.fill();
   if(e.rain){var age=((t/1100+p.seed)%1);c.globalAlpha=(1-age)*e.rain*.24;c.strokeStyle='#d0e0e5';c.lineWidth=.6;c.beginPath();c.ellipse(p.x,y,age*p.r*.7,age*p.r*.25,0,0,Math.PI*2);c.stroke();}
  }
  if(e.snow){c.globalAlpha=e.snow*.55;c.fillStyle='#c7d4d6';for(var k=0;k<12;k++){var a=k*2.4+p.seed,rad=Math.sqrt(k/12)*p.r;c.fillRect(p.x+Math.cos(a)*rad,y+Math.sin(a)*rad*.4,2+k%3,1.1);}}
 });c.restore();
};
W.drawSpring=function(c,t){var o=W.objects.find(function(o){return o.kind===9;});if(!o)return;var x=o.x-o.w/2,y=o.y-o.h;
 c.save();c.strokeStyle='#d8e9e5';c.lineWidth=.7;
 for(var i=0;i<18;i++){var f=(t/1400+i*.061)%1;c.globalAlpha=.12+.18*Math.sin(f*Math.PI);var sx=x+o.w*(.60+.025*f)+Math.sin(i*7)*1.3,sy=y+o.h*(.43+.27*f);c.beginPath();c.moveTo(sx,sy);c.lineTo(sx+.5,sy+2.5);c.stroke();}
 for(var j=0;j<3;j++){var f=(t/1900+j/3)%1;c.globalAlpha=(1-f)*.24;c.beginPath();c.ellipse(x+o.w*.635,y+o.h*.72,2+f*15,1+f*4,0,0,Math.PI*2);c.stroke();}c.restore();
};
W.drawWeatherAir=function(c,cx,cy,t){var e=W.environment,w=M.explore.pixelW,h=M.explore.pixelH;c.save();
 if(e.fog){for(var j=0;j<4;j++){var x=cx+((t*.006+j*w*.29)%(w+300))-150,y=cy+h*(.25+j*.19);var g=c.createRadialGradient(x,y,5,x,y,230);g.addColorStop(0,'#b8c9d3');g.addColorStop(1,'#b8c9d300');c.globalAlpha=e.fog*.24;c.fillStyle=g;c.fillRect(x-230,y-230,460,460);}}
 if(e.rain){c.strokeStyle='#b2c6d4';c.lineWidth=.7;c.globalAlpha=e.rain*.33;c.beginPath();for(var i=0;i<90;i++){var x=cx+((i*163.7-t*.11)%(w+80)+(w+80))%(w+80)-40,y=cy+(i*83.1+t*.57)%(h+50)-25;c.moveTo(x,y);c.lineTo(x-4,y+13);}c.stroke();}
 if(e.snow){c.fillStyle='#dde6e5';for(var k=0;k<65;k++){var x=cx+((k*137.3+t*.014+Math.sin(t/1600+k)*12)%w),y=cy+(k*91+t*(.016+k%3*.006))%h;c.globalAlpha=e.snow*(.3+(k%4)*.13);c.beginPath();c.ellipse(x,y,1+k%3*.35,1+k%3*.35,0,0,Math.PI*2);c.fill();}}
 c.restore();
};
})(window.MQ);


