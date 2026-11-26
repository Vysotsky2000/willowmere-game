/* A tiny living flame inside each existing painted Willowmere lantern.
 * Intentionally does NOT darken, mask, or replace any original map pixels,
 * and does NOT draw new pools of light over the painted streets or foliage. */
(function(root){'use strict';
  const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
  // Measured hot glass centres. The iron feet still determine depth.
  const paneCentres=new Map([['895,277',[892,250]],['968,280',[965,250]],['1346,642',[1344,634]]]);
  function create(posts,glassY){
    const lamps=posts.map(([x,y],i)=>{
      const key=`${x},${y}`;
      const [glassX,paneY]=paneCentres.get(key)||[x,glassY.get(key)];
      return {x,y,glassX,glassY:paneY,phase:i*2.379};
    }).filter(p=>Number.isFinite(p.glassY));
    function brightness(lamp,now){
      const t=now*.001;
      return clamp(.72+.18*Math.sin(t*3.3+lamp.phase)+
        .08*Math.sin(t*7.7+lamp.phase*.41),.45,.98);
    }
    function glimmer(g,now,actor,phase,view){
      for(const lamp of lamps){
        const x=lamp.glassX,y=lamp.glassY;
        if(view&&(x<view.left-8||x>view.right+8||
          y<view.top-8||y>view.bottom+8))continue;
        // The existing iron lamp occlusion follows the hero's feet. Keep
        // this tiny accent on the same side of the actor as the painted glass.
        const front=actor.y<lamp.y-3;
        if((phase==='front')!==front)continue;
        const p=brightness(lamp,now),r=5.5;
        const wobble=Math.sin(now*.006+lamp.phase)*.35;
        g.save();
        // A small warm shimmer *within* the glass; not a halo, rectangle,
        // replacement bulb, or additive wash across the environment.
        const light=g.createRadialGradient(x+wobble,y-.5,.3,x,y,r);
        light.addColorStop(0,`rgba(255,216,129,${.14+.14*p})`);
        light.addColorStop(.45,`rgba(255,193,84,${.045+.075*p})`);
        light.addColorStop(1,'rgba(255,177,65,0)');
        g.fillStyle=light;g.fillRect(x-r,y-r,r*2,r*2);
        g.restore();
      }
    }
    return {lamps,brightness,glimmer};
  }
  const api={create};root.WillowmereLampLighting=api;
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
