/* Warm flickering candle pools, dark ambient light, and slow painterly mist. */
(()=>{'use strict';
function create({width,height,darkness=.54,lights=[],fog=[]}){
 const scale=.42,layer=document.createElement('canvas');layer.width=Math.ceil(width*scale);layer.height=Math.ceil(height*scale);
 const shade=layer.getContext('2d'),maxInterval=85;let previous=-Infinity;
 function update(now){if(now-previous<maxInterval)return;previous=now;
  shade.setTransform(scale,0,0,scale,0,0);shade.clearRect(0,0,width,height);
  shade.fillStyle='rgba(2,7,17,'+darkness+')';shade.fillRect(0,0,width,height);
  shade.globalCompositeOperation='destination-out';
  for(let i=0;i<lights.length;i++){
   const l=lights[i],wave=Math.sin(now*(.0034+i*.00027)+i*2.1)*.058+Math.sin(now*(.0102+i*.00023)+i)*.028;
   const radius=l.r*(1+wave*.32),strength=Math.max(.18,Math.min(.98,(l.strength||.75)+wave));
   const glow=shade.createRadialGradient(l.x,l.y,5,l.x,l.y,radius);
   glow.addColorStop(0,'rgba(0,0,0,'+strength+')');glow.addColorStop(.26,'rgba(0,0,0,'+(strength*.82)+')');glow.addColorStop(.66,'rgba(0,0,0,'+(strength*.35)+')');glow.addColorStop(1,'rgba(0,0,0,0)');
   shade.fillStyle=glow;shade.fillRect(l.x-radius,l.y-radius,radius*2,radius*2);
  }
  shade.globalCompositeOperation='source-over';
 }
 return function draw(g,now){update(now);g.drawImage(layer,0,0,width,height);
  // Fog is translucent over the finished darkness, so it moves through the
  // room without whitening every surface or obscuring the player's route.
  g.save();g.globalCompositeOperation='screen';
  for(let i=0;i<fog.length;i++){
   const f=fog[i],x=f.x+Math.sin(now*(f.speed||.00012)+i*1.8)*(f.drift||68),y=f.y+Math.cos(now*(f.speed||.00012)*.7+i*2.3)*28;
   const opacity=(f.alpha||.07)*(.85+.15*Math.sin(now*.00043+i*1.7));
   g.save();g.translate(x,y);g.scale(f.rx||230,f.ry||92);
   const mist=g.createRadialGradient(0,0,.02,0,0,1);
   mist.addColorStop(0,'rgba(83,115,139,'+opacity+')');mist.addColorStop(.48,'rgba(92,119,143,'+(opacity*.55)+')');mist.addColorStop(1,'rgba(83,115,139,0)');
   g.fillStyle=mist;g.beginPath();g.arc(0,0,1,0,Math.PI*2);g.fill();g.restore();
  }
  g.restore();
 };
}
window.WillowmereIndoorAtmosphere={create};
})();
