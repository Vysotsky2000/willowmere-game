// The river is painted once by CSS. Draw only moving tackle and broken surface light here.
(function(root){
  'use strict';
  const tau=Math.PI*2,clamp=v=>Math.max(0,Math.min(1,v));
  function surface(canvas){
    const ctx=canvas.getContext('2d');
    const pulses=[];
    let width=1,height=1;
    function resize(){
      width=canvas.clientWidth;height=canvas.clientHeight;
      const scale=Math.min(window.devicePixelRatio||1,2);
      canvas.width=Math.round(width*scale);canvas.height=Math.round(height*scale);
      ctx.setTransform(scale,0,0,scale,0,0);
    }
    const observer=new ResizeObserver(resize);
    observer.observe(canvas);resize();
    function stroke(color,thickness,draw){
      ctx.strokeStyle=color;ctx.lineWidth=thickness;ctx.beginPath();draw();ctx.stroke();
    }
    function ellipse(x,y,rx,ry,from,to,color,thick=1){
      stroke(color,thick,()=>ctx.ellipse(x,y,rx,ry,0,from,to));
    }
    function splash(x,y,good,scale=1){
      pulses.push({x,y,good,scale,age:0});
    }
    function spray(dt,reduced){
      for(let i=pulses.length-1;i>=0;i--){
        const p=pulses[i];p.age+=dt;
        const t=p.age/.72;
        if(t>=1){pulses.splice(i,1);continue;}
        const x=p.x*width,y=p.y*height,r=(9+25*t)*p.scale;
        ctx.globalAlpha=(1-t)*(p.good?.85:.58);
        ellipse(x,y,r,r*.30,-.55,2.55,'#d9d6b9',1.4);
        ellipse(x,y,r,r*.30,3.25,5.35,'#a4b9b6',1);
        if(!reduced){
          for(let j=0;j<(p.good?9:4);j++){
            const a=j*2.4+p.x*9,spread=(12+3*(j%4))*p.scale*t;
            const px=x+Math.cos(a)*spread,py=y+Math.sin(a)*spread*.35-(13+j%3*5)*4*t*(1-t)*p.scale;
            ellipse(px,py,1.15,1.9,0,tau,'#dfdfc9',1);
          }
        }
        ctx.globalAlpha=1;
      }
    }
    function wake(x,y,depth,time,strength){
      ctx.save();ctx.translate(x,y);
      const size=(.6+depth)*Math.min(width/320,1.35);
      ctx.scale(size,size);
      for(let i=0;i<4;i++){
        const t=(time*.43+i/4)%1,r=9+t*(19+6*strength);
        ctx.globalAlpha=(1-t)*(.65+strength*.15);
        ellipse(0,-4*t,r,r*.24,.20,2.75,'#c2c8b2',1.5);
        ellipse(0,-4*t,r*1.06,r*.27,3.32,5.93,'#b9cdd0',.9);
      }
      // A pair of torn, converging crests follows the float toward shore.
      for(let side of [-1,1]){
        stroke('#bed0c455',1.2,()=>{ctx.moveTo(side*3,1);ctx.quadraticCurveTo(side*10,-2,side*(17+strength*6),-11);});
      }
      ctx.restore();
    }
    function rodAndLine(x,y,depth,impulse,clock,active){
      const w=width,h=height;
      const tx=w*(.40+.09*depth-.034*impulse),ty=h*(.355+.10*depth-.059*impulse)+Math.sin(clock*1.7)*1.3;
      const bx=w*1.035,by=h*.99;
      const cx=w*.65,cy=h*(.345+.08*depth-.085*impulse);
      function point(t){
        const u=1-t;
        return [u*u*bx+2*u*t*cx+t*t*tx,u*u*by+2*u*t*cy+t*t*ty];
      }
      if(active){
        stroke('rgba(239,225,189,.74)',.9,()=>{ctx.moveTo(tx,ty);ctx.quadraticCurveTo((tx+x)/2+6,(ty+y)/2+6-5*impulse,x,y);});
      }
      ctx.lineCap='round';
      const sections=24;
      for(let i=0;i<sections;i++){
        const t=i/sections,[a,b]=point(t),[c,d]=point((i+1)/sections);
        const radius=(1-t)**1.45*(w*.022)+.65;
        stroke('#382c22',radius+1.2,()=>{ctx.moveTo(a,b);ctx.lineTo(c,d);});
        stroke(i%5===0?'#9c7f53':'#927650',radius*.73+.15,()=>{ctx.moveTo(a-1,b);ctx.lineTo(c-.55,d);});
        stroke('#d5b88a99',Math.max(.45,radius*.15),()=>{ctx.moveTo(a-radius*.22,b);ctx.lineTo(c-radius*.2,d);});
      }
      for(const t of [.10,.13,.16,.19,.22,.25,.46,.68,.87]){
        const [a,b]=point(t),r=(1-t)*w*.011+.7;
        stroke('#3e342b',t<.3?2.6:1.7,()=>{ctx.moveTo(a-r,b+r*.43);ctx.lineTo(a+r,b-r*.43);});
      }
      ctx.lineCap='butt';
    }
    function float(x,y,depth,tilt){
      ctx.save();ctx.translate(x,y);ctx.rotate(tilt);
      const s=.7+.42*depth;
      ctx.scale(s,s);
      ctx.fillStyle='#ddd2a8';ctx.fillRect(-.85,-16,1.6,6);
      const cork=ctx.createLinearGradient(-4,0,4,0);
      cork.addColorStop(0,'#572e26');cork.addColorStop(.35,'#bd7249');cork.addColorStop(.65,'#d79b68');cork.addColorStop(1,'#724a36');
      ctx.fillStyle=cork;ctx.beginPath();ctx.ellipse(0,-5,4.3,8,0,0,tau);ctx.fill();
      ctx.fillStyle='#ddcfac';ctx.fillRect(-3.75,-3.5,7.5,2.2);
      ctx.restore();
    }
    function draw({progress,time,dt,tug,landing,banked,escaped,reduced,load,landingFrom}){
      ctx.clearRect(0,0,width,height);
      const depth=clamp(progress),clock=reduced?0:time;
      // The line stays at the cork until the hoop reaches it, then follows the pocket.
      const hook=load||(landing>0?landingFrom:null);
      const x=hook?hook.x:.56+.12*(.45-depth)+.009*Math.sin(clock*.86);
      const y=hook?hook.y:.39+depth*.42+.0025*Math.cos(clock*2);
      const wet=!escaped&&!banked&&landing<.37;
      // The load is still indistinct below the surface and inside the wet mesh.
      if(!escaped){
        const shadowX=load?load.x*width:x*width,shadowY=load?load.y*height:y*height+4;
        ctx.save();ctx.translate(shadowX,shadowY);ctx.rotate(-.17);ctx.scale(1,.38);
        const size=(load?24:10+depth*14)*Math.min(width/330,1.3);
        const shade=ctx.createRadialGradient(0,0,1,0,0,size);
        shade.addColorStop(0,load?'#1d231cf0':'#101c21b8');
        shade.addColorStop(.6,load?'#34332adc':'#13252aa1');shade.addColorStop(1,'#15232700');
        ctx.fillStyle=shade;ctx.fillRect(-size,-size,size*2,size*2);
        ctx.restore();
      }
      if(wet)wake(x*width,y*height,depth,clock,Math.max(0,tug));
      rodAndLine(x*width,y*height,depth,tug,clock,!escaped&&!banked);
      if(wet)float(x*width,y*height,depth,.16*Math.sin(clock*2.2)-.48*tug);
      spray(dt,reduced);
      return {x,y};
    }
    return {draw,splash,clear:()=>{pulses.length=0;},destroy:()=>observer.disconnect()};
  }
  root.WillowmereFishingWater={surface};
})(window);
