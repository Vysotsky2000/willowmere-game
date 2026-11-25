/* A single optional sighting, with no dialogue, interaction or save fields. */
(function(root){
  'use strict';
  const route=[[324,317],[317,345],[286,358],[248,365],[212,366]].map(([x,y])=>({x,y}));
  const width=40,height=56,speed=24;
  function clearOfView(point,inside){
    // Conservative full sprite bounds, including the walk oscillation.
    return [-width/2,width/2].every(dx=>[-height-2,1].every(dy=>inside({x:point.x+dx,y:point.y+dy})));
  }
  function create({lineFree,inside,sprite,random=Math.random}){
    const valid=route.slice(1).every((p,i)=>lineFree(route[i],p))&&clearOfView(route.at(-1),inside);
    let age=0,leg=0,travel=0,walked=0,current=null,shown=false,paused=false;
    function tick(dt,{hero,nearView=false,enabled=false,blocked=false,moved=0}={}){
      paused=blocked||!enabled||!nearView;
      if(paused||!valid)return;
      if(!current){
        age+=dt;
        if(shown||age<35||!hero||Math.hypot(hero.x-300,hero.y-351)>145||moved<=.01||
          !sprite.complete||!sprite.naturalWidth||random()>=dt*.12)return;
        current={...route[0],height,phase:0,opacity:0};shown=true;
      }
      travel+=speed*dt;
      while(leg<route.length-1){
        const a=route[leg],b=route[leg+1],length=Math.hypot(b.x-a.x,b.y-a.y);
        if(travel>=length){travel-=length;walked+=length;leg++;continue;}
        const t=travel/length,d=walked+travel;
        current={x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,height,phase:d*.35,opacity:Math.min(1,d/13)};
        return;
      }
      // Only ever reached if the whole sprite is already behind the roof.
      current=null;
    }
    function actor(){return paused?null:current;}
    function draw(g){
      const a=actor();if(!a)return;
      g.save();g.globalAlpha*=a.opacity;g.translate(a.x,a.y);
      g.rotate(Math.sin(a.phase)*.018);
      g.drawImage(sprite,-width/2,-height-Math.abs(Math.sin(a.phase))*1.15,width,height);
      g.restore();
    }
    return{tick,actor,draw};
  }
  const api={route,width,height,clearOfView,create};
  root.WillowmereLaneWoman=api;
  if(typeof module==='object'&&module.exports)module.exports=api;
})(typeof window==='undefined'?globalThis:window);
