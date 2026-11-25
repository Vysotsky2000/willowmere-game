/* Paint the original skill-check relic on an actual rotating icosahedron.
   Directional lighting on the reused painted triangles avoids a flat
   turntable and an abrupt flip to a different sprite. */
(function(root){
  'use strict';
  const art=new Image();
  art.src='/assets/carved-d20-still.webp';
  const phi=(1+Math.sqrt(5))/2;
  const points=[[-1,phi,0],[1,phi,0],[-1,-phi,0],[1,-phi,0],[0,-1,phi],[0,1,phi],[0,-1,-phi],[0,1,-phi],[phi,0,-1],[phi,0,1],[-phi,0,-1],[-phi,0,1]];
  const mesh=[[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],[3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]];
  const samples=[[[91,94],[230,96],[160,212]],[[227,99],[254,208],[163,213]],[[91,99],[160,212],[64,208]],[[159,48],[226,92],[94,91]],[[163,221],[248,212],[161,270]]];
  const silhouette=[[155,40],[169,39],[255,97],[264,110],[264,208],[255,219],[168,280],[157,282],[66,219],[60,207],[60,109],[67,99]];
  const clamp=(x,min,max)=>Math.min(max,Math.max(min,x));
  function rotate([x,y,z],a,b,c){
    let s=Math.sin(a),m=Math.cos(a);[y,z]=[y*m-z*s,y*s+z*m];
    s=Math.sin(b);m=Math.cos(b);[x,z]=[x*m+z*s,z*m-x*s];
    s=Math.sin(c);m=Math.cos(c);return [x*m-y*s,x*s+y*m,z];
  }
  function poly(ctx,pts){
    ctx.beginPath();ctx.moveTo(...pts[0].slice(0,2));
    for(const [x,y] of pts.slice(1))ctx.lineTo(x,y);
    ctx.closePath();
  }
  function texture(ctx,src,dst){
    const [[x0,y0],[x1,y1],[x2,y2]]=src;
    const [[u0,v0],[u1,v1],[u2,v2]]=dst;
    const det=(x1-x0)*(y2-y0)-(x2-x0)*(y1-y0);
    const a=((u1-u0)*(y2-y0)-(u2-u0)*(y1-y0))/det;
    const b=((v1-v0)*(y2-y0)-(v2-v0)*(y1-y0))/det;
    const c=((x1-x0)*(u2-u0)-(x2-x0)*(u1-u0))/det;
    const d=((x1-x0)*(v2-v0)-(x2-x0)*(v1-v0))/det;
    ctx.save();ctx.transform(a,b,c,d,u0-a*x0-c*y0,v0-b*x0-d*y0);ctx.drawImage(art,0,0,320,320);ctx.restore();
  }
  function frame(ctx,t){
    ctx.clearRect(0,0,320,320);
    const glide=1-Math.pow(1-t,3), churn=(1-Math.pow(1-t,2.25));
    const bounce=(1-t)*42*Math.abs(Math.sin(3.6*Math.PI*t));
    const cx=77+83*glide,cy=160-bounce;
    const actual=art.complete&&art.naturalWidth>0;
    const dissolve=actual?clamp((t-.88)/.12,0,1):0;
    const shadow=ctx.createRadialGradient(cx,262,7,cx,262,89);
    shadow.addColorStop(0,'#02050a89');shadow.addColorStop(1,'#02050a00');
    ctx.save();ctx.translate(cx,262);ctx.scale(1,.24);ctx.translate(-cx,-262);ctx.fillStyle=shadow;
    ctx.fillRect(cx-91,172,182,180);ctx.restore();
    if(dissolve<1){
      ctx.save();ctx.globalAlpha=1-dissolve;
      const a=.38+churn*Math.PI*4.5,b=.24+churn*Math.PI*5.4,c=-.45+churn*Math.PI*2.9;
      const p=points.map(v=>rotate(v,a,b,c));
      const xy=p.map(([x,y,z])=>[cx+x*60/(1-z*.04),cy+y*60/(1-z*.04)]);
      const visible=mesh.map((f,id)=>{
        const [a,b,c]=f.map(i=>p[i]);
        const [ux,uy,uz]=b.map((v,i)=>v-a[i]),[vx,vy,vz]=c.map((v,i)=>v-a[i]);
        const n=[uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx];
        return {f,id,n,z:(a[2]+b[2]+c[2])/3};
      }).filter(x=>x.n[2]>.0001).sort((a,b)=>a.z-b.z);
      for(const {f,id,n} of visible){
        const dest=f.map(i=>xy[i]);
        ctx.save();poly(ctx,dest);ctx.fillStyle='#5b4233';ctx.fill();ctx.clip();
        if(actual)texture(ctx,samples[id%samples.length],dest);
        const light=clamp(.80+(-.32*n[0]-.57*n[1]+.26*n[2])/4,.48,1);
        ctx.fillStyle='rgba(6,9,20,'+(1-light)+')';ctx.fillRect(0,0,320,320);ctx.restore();
        poly(ctx,dest);ctx.strokeStyle='rgba(154,120,85,'+(.18+light*.42)+')';ctx.lineWidth=1.35;ctx.stroke();
      }
      ctx.restore();
    }
    if(dissolve){
      ctx.save();ctx.globalAlpha=dissolve;poly(ctx,silhouette);ctx.clip();ctx.drawImage(art,0,0,320,320);ctx.restore();
    }
  }
  function play(canvas,active,done,reduced=false){
    const ctx=canvas?.getContext?.('2d');
    if(!ctx)return false;
    const ms=reduced?0:1450;
    let start;
    function render(now){
      if(!active())return;
      if(start===undefined)start=now;
      const t=ms?Math.min(1,(now-start)/ms):1;
      frame(ctx,t);
      if(t<1)requestAnimationFrame(render);else done();
    }
    requestAnimationFrame(render);return true;
  }
  root.WillowmereRiverDie=Object.freeze({play,frame});
})(window);
