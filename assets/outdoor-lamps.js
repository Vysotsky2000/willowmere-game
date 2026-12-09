/* The original Blackwater lighting proof separates the lamp from the house
   receipt, counts a visible reaching Shade, and lets the torch catch the wick.
   Both street painters use the same progression here. Coordinates in the
   manifest are pixels of the original painting. */
(function(root){
  'use strict';
  const duration=1.8,contact=.53,cell=128;
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const key=(i,j)=>i+j*64;
  function create({bank,rows,unit=1,node,read,write,depth,shadeImage,shadeReady}){
    const saved=()=>read()||{};
    let states=saved(),pass=null,walk=0,previous=null,cue=null,ramp=null,cooldown=0,decoded=false,prepared=false,hasReceivers=false,interactive=false;
    const fixtures=new Map(),grid=new Map(),surface=document.createElement('canvas');
    surface.width=1536;surface.height=1024;
    const ground=surface.getContext('2d'),east=bank==='east';
    const receiver=new Image(),shade=shadeImage||new Image(),sprite=document.createElement('canvas');
    const g=sprite.getContext('2d',{willReadFrequently:true});
    function rebuild(){
      if(!prepared)return;
      hasReceivers=false;ground.clearRect(0,0,surface.width,surface.height);
      for(const l of fixtures.values()){
        if(l===ramp?.l||east===(states[l.id]==='out'))continue;
        hasReceivers=true;ground.drawImage(receiver,l.u,l.v,l.w,l.h,l.left,l.top,l.w,l.h);
      }
    }
    for(const [name,x,y,foot,left,top,w,h,u,v,direction=1] of rows){
      const id=bank+'-'+name,l={id,x:x*unit,y:y*unit,foot:foot*unit,left,top,w,h,u,v,direction};
      fixtures.set(id,l);
      const k=key(Math.floor(x/cell),Math.floor(foot/cell));
      if(!grid.has(k))grid.set(k,[]);
      grid.get(k).push(l);
    }
    function reload(){states=saved();ramp=null;pass=null;previous=null;walk=0;cue=null;delete node.dataset.lampShade;rebuild();}
    receiver.onload=()=>{prepared=true;rebuild();};
    receiver.src='./lamp-receivers.svg';
    if(!shadeImage){shade.decoding='async';shade.src='/east-village/art/canal-shade.svg';}
    (shadeReady||shade.decode()).then(()=>{decoded=shade.naturalWidth>0;},()=>{});
    function nearby(hero,filter,range){
      const i=Math.floor(hero.x/(cell*unit)),j=Math.floor(hero.y/(cell*unit));
      let closest=null,best=range*unit;
      for(let b=j-1;b<=j+1;b++)for(let a=i-1;a<=i+1;a++){
        const list=grid.get(key(a,b));if(!list)continue;
        for(const l of list){
          if(!filter(l))continue;
          const d=Math.hypot(l.x-hero.x,l.foot-hero.y);
          if(d<best){best=d;closest=l;}
        }
      }
      return closest;
    }
    function change(l,state){
      if(!write(l.id,state))return false;
      states={...saved(),[l.id]:state};ramp={l,at:performance.now(),to:(east?state!=='out':state==='out')?1:0};rebuild();
      node.dataset.lampEvent=l.id+' '+state;
      return true;
    }
    function relight(hero,point){
      if(!interactive)return false;
      const l=point?nearby(hero,p=>states[p.id]==='out'&&distance(p,point)<22*unit,83):cue;
      if(!l||states[l.id]!=='out'||Math.hypot(hero.x-l.x,hero.y-l.foot)>83*unit)return false;
      if(change(l,'relit')){cue=null;delete node.dataset.lampCue;}
      return true;
    }
    function cancel(){pass=null;walk=0;previous=null;delete node.dataset.lampShade;}
    function groundPass(ctx,view){
      if(!prepared||(!hasReceivers&&!ramp))return;
      const t=ramp?Math.min(1,(performance.now()-ramp.at)/340):1;
      if(ramp&&t>=1){ramp=null;rebuild();}
      const x=Math.max(0,Math.floor(view.left/unit)),y=Math.max(0,Math.floor(view.top/unit));
      const w=Math.min(surface.width,Math.ceil(view.right/unit))-x,h=Math.min(surface.height,Math.ceil(view.bottom/unit))-y;
      if(w<=0||h<=0)return;
      ctx.save();ctx.globalCompositeOperation=east?'screen':'multiply';
      ctx.drawImage(surface,x,y,w,h,x*unit,y*unit,w*unit,h*unit);
      if(ramp){
        const l=ramp.l;ctx.globalAlpha=ramp.to?t:1-t;
        ctx.drawImage(receiver,l.u,l.v,l.w,l.h,l.left*unit,l.top*unit,l.w*unit,l.h*unit);
      }
      ctx.restore();
    }
    function tick(hero,moved,dt,view,enabled,allowShade=enabled){
      interactive=enabled;
      cooldown=Math.max(0,cooldown-dt);
      cue=enabled?nearby(hero,l=>states[l.id]==='out',83):null;
      if(cue&&node.dataset.lampCue!==cue.id)node.dataset.lampCue=cue.id;
      if(!cue&&node.dataset.lampCue)delete node.dataset.lampCue;
      if(!enabled||!allowShade||!decoded||!prepared){cancel();return null;}
      const visible=(x,y)=>x>=view.left+5*unit&&x<=view.right-5*unit&&y>=view.top+5*unit&&y<=view.bottom-5*unit;
      if(!pass){
        if(cooldown>0)return null;
        const l=nearby(hero,item=>!states[item.id]&&visible(item.x,item.y),96);
        if(l!==previous){walk=0;previous=l;}
        if(!l)return null;
        walk+=moved/unit;
        if(walk<15)return null;
        pass={l,time:0,snuffed:false,firstVisible:null,nextSample:.20};
      }
      const {l,time}=pass,t=Math.min(1,time/duration);
      // The hand in the original 325x170 Shade is at (14,73).
      // It crosses the measured glass at the middle of its sweep.
      const h=Math.min(88*unit,Math.max(48*unit,(l.foot-l.y)/(1-73/170)));
      const w=h*325/170,mirror=l.direction<0;
      const left=l.x+(contact-t)*64*unit*l.direction-(mirror?311:14)*w/325;
      const top=l.y-73*h/170;
      if(!visible(l.x,l.y)||!visible(left+w*(mirror?.64:.36),top+h*.47)){cancel();return null;}
      return {l,left,top,w,h,mirror,x:left+w*(mirror?.72:.28),y:Math.max(l.foot+unit,top+h),t,dt,alpha:.80*Math.min(1,.20+t*7,.25+(1-t)*7)};
    }
    function drawShade(ctx,p){
      if(!p||pass?.l!==p.l)return;
      const sw=Math.ceil(p.w/unit),sh=Math.ceil(p.h/unit);
      if(sprite.width!==sw||sprite.height!==sh){sprite.width=sw;sprite.height=sh;}
      g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,sw,sh);
      if(p.mirror)g.setTransform(-1,0,0,1,sw,0);
      g.drawImage(shade,0,0,sw,sh);
      g.setTransform(1/unit,0,0,1/unit,-p.left/unit,-p.top/unit);
      depth.erase(g,depth.overlap(p,p.y-p.top,p.w));
      ctx.save();ctx.globalAlpha=p.alpha;ctx.drawImage(sprite,p.left,p.top,p.w,p.h);ctx.restore();
      if(!pass.snuffed&&p.t>=pass.nextSample){
        // Sample the clipped sprite a few times per pass. Require a visible
        // approach before the frame in which its hand reaches the glass.
        const pixels=g.getImageData(0,0,sw,sh).data;
        let seen=0;for(let i=3;i<pixels.length;i+=4)if(pixels[i]>80)seen++;
        if(p.t<contact){
          if(seen>=100)pass.firstVisible??=pass.time;
          pass.nextSample=Math.min(contact,p.t+.15);
        }else{
          if(seen<100||pass.firstVisible===null||pass.time-pass.firstVisible<.18||!change(p.l,'out')){
            cooldown=4;cancel();return;
          }
          pass.snuffed=true;
        }
      }
      if(node.dataset.lampShade!==p.l.id)node.dataset.lampShade=p.l.id;
      pass.time+=Math.min(.08,p.dt);
      if(pass.time>=duration){cooldown=6;cancel();}
    }
    function drawCue(ctx){
      if(!cue)return;
      const x=cue.x,y=cue.y-13*unit;
      ctx.save();ctx.translate(x,y);ctx.scale(unit,unit);ctx.font='bold 11px system-ui';ctx.textAlign='center';
      ctx.lineWidth=3;ctx.strokeStyle='#192024';ctx.strokeText('Relight',0,0);
      ctx.fillStyle='#ffe3a6';ctx.fillText('Relight',0,0);ctx.restore();
    }
    return {tick,groundPass,drawShade,drawCue,relight,reload,cancel,rest(){cooldown=6;cancel();},get cue(){return cue;},get passing(){return !!pass;},isOut:id=>states[id]==='out'};
  }
  root.WillowmereOutdoorLamps={create};
})(window);
