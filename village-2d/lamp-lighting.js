/* Tiny flames shimmer inside the original painted lanterns. At Garrick’s
 * gate the mill controls one pane of glass. Neither effect changes terrain. */
(function(root){'use strict';
  const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
  // Measured hot glass centres. The iron feet still determine depth.
  const paneCentres=new Map([['895,277',[892,250]],['968,280',[965,250]],['1346,642',[1344,634]]]);
  function create(posts,glassY,canGlow=()=>true){
    const lamps=posts.map(([x,y],i)=>{
      const key=`${x},${y}`;
      const [glassX,paneY]=paneCentres.get(key)||[x,glassY.get(key)];
      return {x,y,index:i,glassX,glassY:paneY,phase:i*2.379};
    }).filter(p=>Number.isFinite(p.glassY));
    function brightness(lamp,now){
      const t=now*.001;
      return clamp(.72+.18*Math.sin(t*3.3+lamp.phase)+
        .08*Math.sin(t*7.7+lamp.phase*.41),.45,.98);
    }
    function glimmer(g,now,actor,phase,view){
      for(const lamp of lamps){
        if(!canGlow(lamp.index))continue;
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
  // Only the right-hand gate lantern at Garrick's cottage changes with the mill.
  // Its painted amber glass is already in the map. Lift the night shade off
  // those pixels on a win; before that, leave the same glass cold and dark.
  function garrickGate(paint,night,restored){
    const x=980,y=666,r=6;
    const g=restored?night:paint;
    g.save();
    g.globalCompositeOperation=restored?'destination-out':'source-over';
    const glass=g.createRadialGradient(x,y,1.8,x,y,r);
    glass.addColorStop(0,restored?'black':'#14191c');
    glass.addColorStop(.55,restored?'rgba(0,0,0,.91)':'rgba(21,27,30,.88)');
    glass.addColorStop(1,'transparent');
    g.fillStyle=glass;g.fillRect(x-r,y-r,2*r,2*r);
    g.restore();
  }
  const api={create,garrickGate};root.WillowmereLampLighting=api;
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
