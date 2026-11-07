/* Willowmere lanterns: separate the painted fixture from its illumination.
 * The master map is never changed on disk. Only the existing bright glass and
 * nearby baked corona are neutralised in the runtime base; the visible light
 * is then drawn afresh, independently for each surveyed lamp. */
(function(root){'use strict';
  const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
  const smooth=t=>{t=clamp(t);return t*t*(3-2*t);};
  function create(posts,glassY){
    const lamps=posts.map(([x,y],i)=>({
      x,y,glassY:glassY.get(`${x},${y}`),phase:i*2.379,
      radius:i>=11&&i<=14?79:105
    })).filter(p=>Number.isFinite(p.glassY));
    function neutralise(g){
      // Read back only 17 small rectangles, not the 1536×1024 world.
      // Dull the incandescent painted glass and feather away its warm halo.
      // Preserve all geometry and pixels outside these measured envelopes.
      for(const lamp of lamps){
        const extent=40,left=Math.max(0,Math.floor(lamp.x-extent));
        const top=Math.max(0,Math.floor(lamp.glassY-extent));
        const width=Math.min(g.canvas.width-left,extent*2+1);
        const height=Math.min(g.canvas.height-top,extent*2+1);
        const data=g.getImageData(left,top,width,height),raw=data.data;
        for(let yy=0;yy<height;yy++)for(let xx=0;xx<width;xx++){
          const dx=left+xx-lamp.x,dy=top+yy-lamp.glassY;
          const distance=Math.hypot(dx,dy);
          if(distance>=extent)continue;
          const i=(yy*width+xx)*4,r=raw[i],green=raw[i+1],b=raw[i+2];
          // The neutral glass remains visible under the new emissive flame.
          const glass=smooth((15-distance)/10);
          const warmth=clamp((r-b+10)/110);
          const halo=(1-smooth((distance-11)/29))*warmth;
          raw[i]=Math.round(r*(1-.70*glass-.29*halo)+12*glass);
          raw[i+1]=Math.round(green*(1-.65*glass-.22*halo)+12*glass);
          raw[i+2]=Math.round(b*(1-.50*glass-.07*halo)+17*glass);
        }
        g.putImageData(data,left,top);
      }
    }
    function brightness(lamp,now){
      const t=now*.001;
      return clamp(.92+.085*Math.sin(t*3.4+lamp.phase)+
        .045*Math.sin(t*7.8+lamp.phase*.47),.74,1.08);
    }
    function inView(lamp,view,extra){
      return !view||(lamp.x>=view.left-extra&&lamp.x<=view.right+extra&&
        lamp.glassY>=view.top-extra&&lamp.glassY<=view.bottom+extra);
    }
    // Cast illumination on the *painted ground* before actors/foreground.
    function spill(g,now,view){
      g.save();g.globalCompositeOperation='screen';
      for(const lamp of lamps){
        if(!inView(lamp,view,lamp.radius))continue;
        const pulse=brightness(lamp,now),r=lamp.radius;
        const gradient=g.createRadialGradient(lamp.x,lamp.glassY+12,2,
          lamp.x,lamp.glassY+12,r);
        gradient.addColorStop(0,`rgba(255,192,98,${.48*pulse})`);
        gradient.addColorStop(.22,`rgba(250,153,65,${.30*pulse})`);
        gradient.addColorStop(.6,`rgba(199,108,44,${.12*pulse})`);
        gradient.addColorStop(1,'rgba(161,76,34,0)');
        g.fillStyle=gradient;g.fillRect(lamp.x-r,lamp.glassY+12-r,r*2,r*2);
      }
      g.restore();
    }
    // Illuminate only the glass panes, not a circular disc outside the lamp.
    // The iron cap, frame and shaft remain the original painted pixels. A
    // separate spill() paints the surrounding world without making a sun orb.
    function glass(g,now,actor,phase,view){
      for(const lamp of lamps){
        if(!inView(lamp,view,23))continue;
        const ahead=actor.y<lamp.y-3;
        if((phase==='front')!==ahead)continue;
        const p=brightness(lamp,now),x=lamp.x,y=lamp.glassY;
        g.save();g.globalCompositeOperation='screen';
        // Small trapezoid sits inside the visible lantern panes, deliberately
        // leaving the darker hand-painted cap and frame unobscured.
        g.beginPath();g.moveTo(x-5.5,y-7);g.lineTo(x+5.5,y-7);
        g.lineTo(x+6,y+4);g.lineTo(x+3.5,y+9);
        g.lineTo(x-3.5,y+9);g.lineTo(x-6,y+4);g.closePath();g.clip();
        const shimmer=Math.sin(now*.006+lamp.phase)*.7;
        const glow=g.createRadialGradient(x+shimmer,y-1,0,x,y,13);
        glow.addColorStop(0,`rgba(255,219,139,${.70*p})`);
        glow.addColorStop(.32,`rgba(255,177,70,${.53*p})`);
        glow.addColorStop(.76,`rgba(250,141,53,${.22*p})`);
        glow.addColorStop(1,'rgba(225,104,30,.035)');
        g.fillStyle=glow;g.fillRect(x-9,y-11,18,23);
        g.restore();
      }
    }
    // Preserve house/window pools; lamp illumination now comes from spill().
    function isLampPool(source){
      return lamps.some(l=>Math.hypot(source.x-l.x,source.y-l.y)<53);
    }
    return {lamps,neutralise,spill,glass,isLampPool,brightness};
  }
  const api={create};root.WillowmereLampLighting=api;
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
