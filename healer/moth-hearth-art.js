/* Paint each pose as one unbroken silhouette on the hearth rug. */
(() => {
  'use strict';
  const cells = {sit:0, chin:1, sleep:2, stretch:3, track:4, coil:5, leap:6, land:7, bat:8};
  const widths = [.64,.64,.61,.74,.70,.64,.82,.62,.65];
  const rest = {x:.46, y:.865, scale:1, face:1};
  const load = name => {const im = new Image(); im.src = './moth-'+name+'.svg'; return im;};
  let sprites, gifts, backdrop, wool;
  function preload(){
    sprites ||= load('poses'); gifts ||= load('gifts'); backdrop ||= load('hearth'); wool ||= load('wool');
  }

  function mount(stage, canvas, reduced) {
    preload();
    const ctx = canvas.getContext('2d');
    let pose='sit', motion='', start=performance.now(), raf=0, last=-100;
    let gift=null, hunt=null, ear=0, clock=0, previous=performance.now();
    let body={...rest}, origin, width=0, height=0, top=0;

    function resize() {
      const box=stage.getBoundingClientRect();
      width=box.width; height=box.height;
      const dpr=Math.min(devicePixelRatio||1,2);
      canvas.width=Math.round(width*dpr); canvas.height=Math.round(height*dpr);
      ctx.setTransform(dpr,0,0,dpr,0,0);
      // The visit camera crops the upper wall on shorter screens.
      top=(height-width*1.5)*.78;
      stage.style.setProperty('--set-top',top+'px');
    }
    const y=v=>top+1.5*width*v;
    const ease=t=>t*t*(3-2*t);
    const blend=(a,b,t)=>a+(b-a)*t;
    const clamp=t=>Math.min(1,Math.max(0,t));
    function catFrame(index,x,feet,scale,face,breathing=true) {
      if(!sprites.naturalWidth)return;
      const w=width*widths[index]*scale, size=330;
      const breath=reduced||!breathing?0:Math.sin(clock*1.75)*.005;
      ctx.save();
      ctx.translate(x,feet);
      ctx.scale(face*(1-breath*.25),1+breath);
      if(index===cells.sleep&&!reduced)ctx.rotate(-ear*.023);
      // One atlas blit preserves the fur between columns at fractional DPRs.
      ctx.drawImage(sprites,index%3*size,Math.floor(index/3)*size,size,size,-w/2,-w*.977,w,w);
      ctx.restore();
    }
    function shadowAt(x,feet,scale,opacity=1){
      const radius=width*.24*scale;
      if(!radius)return;
      const shade=ctx.createRadialGradient(0,0,1,0,0,radius);
      shade.addColorStop(0,'rgba(22,11,5,.56)');shade.addColorStop(1,'rgba(22,11,5,0)');
      ctx.save();ctx.translate(x,feet);ctx.scale(1,.16);ctx.globalAlpha=opacity;
      ctx.fillStyle=shade;ctx.fillRect(-radius,-radius,radius*2,radius*2);ctx.restore();
    }
    function frame(now) {
      raf=requestAnimationFrame(frame);
      if(document.hidden){previous=now;return;}
      if(now-last<33)return;
      last=now;clock+=Math.min((now-previous)/1000,.1);previous=now;
      const ms=now-start; ctx.clearRect(0,0,width,height);
      if(hunt){
        const f=hunt.frame(ctx,width,height,now);
        shadowAt(f.x,f.feet+f.lift,f.scale,1-f.lift/width);
        catFrame(cells[f.pose],f.x,f.feet,f.scale,f.face,!f.lift);
        hunt?.overPaw(ctx,f);
        return;
      }
      let show=pose;
      if(motion==='dig'){
        const approach=ease(clamp(ms/510)),back=ease(clamp((ms-1340)/630));
        body={x:blend(blend(origin.x,.23,approach),rest.x,back),
          y:blend(blend(origin.y,.617,approach),rest.y,back),scale:blend(blend(origin.scale,.74,approach),1,back),face:ms<1340?-1:1};
        show=ms<510?'track':ms<730?'land':ms<910?'bat':ms<1110?'land':ms<1340?'bat':ms<1970?'track':'sleep';
        if(ms>=820&&ms<1970&&gifts.naturalWidth){
          const w=width*.14,drag=clamp((ms-820)/360),x=(ms<1340?.168+.03*drag:body.x+.075)*width;
          ctx.drawImage(gifts,256,0,128,128,x-w/2,y(body.y+.013)-w/2,w,w);
        }
      }else if(motion==='settle'){
        const t=ease(clamp(ms/430));
        body={x:blend(origin.x,rest.x,t),y:blend(origin.y,rest.y,t),scale:blend(origin.scale,1,t),face:1};
        show=t===1?pose:'track';
      }
      ear=motion==='ear'&&ms<730?Math.sin(Math.PI*clamp(ms/730))**2:0;
      const nudge=motion==='rub'&&!reduced?Math.sin(Math.PI*clamp(ms/320)):0;
      const flinch=motion==='wince'&&!reduced?Math.sin(Math.PI*clamp(ms/230)):0;
      const scratchX=(body.x+.014*nudge-.034*flinch)*width,feet=y(body.y);
      shadowAt(scratchX,feet,body.scale);
      catFrame(cells[show],scratchX,feet,body.scale*(1+.018*nudge-.055*flinch),body.face);
      if(gift&&gifts.naturalWidth){
        const t=ease(clamp((now-gift.at)/580)),w=width*(gift.index===2?.16:.088);
        const x=width*(gift.x+.105*gift.face+.063*gift.face*t),gy=y(gift.y+.008+.018*t);
        ctx.save();ctx.translate(x,gy);ctx.rotate((1-t)*gift.face*.38);
        ctx.globalAlpha=reduced?1:clamp(t*4);
        ctx.drawImage(gifts,gift.index*128,0,128,128,-w/2,-w/2,w,w);ctx.restore();
      }
    }
    const observer=new ResizeObserver(resize);observer.observe(stage);resize();raf=requestAnimationFrame(frame);
    return {
      setHunt(controller){hunt=controller;},
      act(next,action=''){
        pose=next;motion=action;origin={...body};
        start=performance.now();gift=null;
        canvas.dataset.pose=next;canvas.dataset.motion=action;
      },
      gift(index){gift={index,at:performance.now(),...body};},
      close(){cancelAnimationFrame(raf);observer.disconnect();}
    };
  }

  // A soft, pulsed exhale for the purr; short cloth and paw transients use
  // filtered noise. All sources feed the room's existing mute-controlled bus.
  const sounds=new Map();
  function sound(kind) {
    window.WillowmereBattleMusic?.effect((audio,bus)=>{
      let buffer=sounds.get(kind);
      if(!buffer){
        const duration=kind==='purr'?1.4:kind==='paw'?.15:.29;
        buffer=audio.createBuffer(1,Math.round(audio.sampleRate*duration),audio.sampleRate);
        const samples=buffer.getChannelData(0);let soft=0;
        for(let i=0;i<samples.length;i++){
          const t=i/audio.sampleRate,noise=Math.random()*2-1;
          soft+=.075*(noise-soft);
          const env=Math.min(1,t/.027)*Math.min(1,(duration-t)/.08);
          if(kind==='purr'){
            const pulse=(.5+.5*Math.sin(2*Math.PI*(24*t+.06*Math.sin(t*5))))**3;
            samples[i]=env*(.55+.35*Math.sin(t*4))*(.23*soft+.07*Math.sin(t*2*Math.PI*74))*pulse;
          }else if(kind==='paw'){
            const thud=Math.sin(2*Math.PI*(104*t-130*t*t));
            samples[i]=env*Math.exp(-t*29)*(.58*thud+.68*soft);
          }else{
            const fibers=.45+.55*Math.sin(t*36)**2;
            samples[i]=env*Math.exp(-t*6)*fibers*(.54*soft+.064*noise);
          }
        }
        sounds.set(kind,buffer);
      }
      const src=audio.createBufferSource();src.buffer=buffer;src.connect(bus);src.onended=()=>src.disconnect();src.start();
    });
  }
  window.WillowmereHearthArt={preload,mount,sound};
})();
