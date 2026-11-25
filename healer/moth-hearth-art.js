/* A single camera for the rug, Moth, the ribbon and the three tappable hiding places. */
(() => {
  'use strict';
  const cells = {sit:0, chin:1, sleep:2, stretch:3, track:4, coil:5, leap:6, land:7, bat:8};
  const widths = [.64,.64,.61,.74,.70,.64,.82,.62,.65];
  const rest = {x:.46, y:.865, scale:1, face:1};
  const places = [.164,.482,.824];
  const load = name => {const im = new Image(); im.src = './moth-'+name+'.svg'; return im;};
  let sprites, gifts, backdrop;
  function preload(){
    sprites ||= load('poses'); gifts ||= load('gifts'); backdrop ||= load('hearth');
  }

  function mount(stage, canvas, targets, reduced) {
    preload();
    const ctx = canvas.getContext('2d');
    let pose='sit', motion='', start=performance.now(), target=.5, raf=0, last=-100;
    let gift=null, ribbon=false, ear=0, clock=0, previous=performance.now();
    let body={...rest}, origin, lastPose=null, width=0, height=0, top=0;

    function resize() {
      const box=stage.getBoundingClientRect();
      width=box.width; height=box.height;
      const dpr=Math.min(devicePixelRatio||1,2);
      canvas.width=Math.round(width*dpr); canvas.height=Math.round(height*dpr);
      ctx.setTransform(dpr,0,0,dpr,0,0);
      // Keep every hiding place on screen, cropping sky on short displays.
      top=(height-width*1.5)*.78;
      stage.style.setProperty('--set-top',top+'px');
      targets.style.top=(top+1.5*width*.445)+'px';
    }
    const y=v=>top+1.5*width*v;
    const ease=t=>t*t*(3-2*t);
    const blend=(a,b,t)=>a+(b-a)*t;
    const clamp=t=>Math.min(1,Math.max(0,t));
    function catFrame(index,b,alpha) {
      if(!sprites.naturalWidth||alpha<=0)return;
      const w=width*widths[index]*b.scale, size=330, sx=index%3*size, sy=Math.floor(index/3)*size;
      // Columns stay joined at device-pixel boundaries. Feet anchor breathing
      // while the tail tip and the sleeping ear can move independently.
      const physical=canvas.width/width, strips=reduced?1:46, wave=Math.sin(clock*1.75);
      ctx.save();ctx.translate(b.x*width,y(b.y));ctx.scale(b.face,1);ctx.globalAlpha=alpha;
      for(let i=0;i<strips;i++){
        const t=(i+.5)/strips;
        const left=Math.round((i/strips-.5)*w*physical)/physical;
        const right=Math.round(((i+1)/strips-.5)*w*physical)/physical;
        const tail=Math.exp(-((t-.15)**2)/.014)*Math.sin(clock*2.2+t*4);
        const flick=index===2?ear*Math.exp(-((t-.79)**2)/.003):0;
        const sway=reduced?0:w*(.014*tail+.004*wave+.074*flick);
        ctx.drawImage(sprites,sx+size*i/strips,sy,size/strips,size,left,-w*.977-sway,right-left,w+sway);
      }
      ctx.restore();
    }
    function drawRibbon(b,elapsed){
      const moving=motion==='hunt'||motion==='pounce', exitX=moving?target:.76;
      const v=motion==='hunt'?clamp(elapsed/850):motion==='pounce'?1:0;
      const headX=blend(b.x+.12*b.face,exitX,v),headY=blend(b.y-.038,.549,v);
      // The free end vanishes into the gap while the visible tail trails on the rug.
      const flutter=reduced?0:Math.sin(clock*6)*.018;
      const end=motion==='hunt'?1-clamp((elapsed-660)/380):motion==='pounce'?.25:.85;
      const x=headX*width,h=y(headY),len=width*(.17*end+.012);
      ctx.save();ctx.lineCap='round';ctx.beginPath();ctx.moveTo(x-len,h+len*.24);
      ctx.bezierCurveTo(x-len*.65,h-len*.29+flutter*width,x-len*.25,h+len*.40,x,h);
      ctx.strokeStyle='#243e4a';ctx.lineWidth=width*.013;ctx.stroke();
      ctx.strokeStyle='#96b4b8';ctx.lineWidth=width*.005;ctx.stroke();ctx.restore();
    }
    function frame(now) {
      raf=requestAnimationFrame(frame);
      if(document.hidden){previous=now;return;}
      if(now-last<33)return;
      last=now;clock+=Math.min((now-previous)/1000,.1);previous=now;
      const ms=now-start; ctx.clearRect(0,0,width,height);
      let show=pose,lift=0;
      if(motion==='pounce'){
        const end={x:target+(target>.5?-.065:.075),y:.655,scale:.76,face:target>=origin.x?1:-1};
        const p=clamp((ms-230)/425), travel=ease(p);
        lift=reduced?0:.145*Math.sin(Math.PI*p);
        body={x:blend(origin.x,end.x,travel),y:blend(origin.y,end.y,travel)-lift,
          scale:blend(origin.scale,end.scale,travel),face:end.face};
        show=ms<130?'track':ms<230?'coil':p<.92?'leap':ms<810?'land':'bat';
        if(reduced){body=end;show='bat';}
      }else if(motion==='dig'){
        const approach=ease(clamp(ms/510)),back=ease(clamp((ms-1340)/630));
        body={x:blend(blend(origin.x,.23,approach),rest.x,back),
          y:blend(blend(origin.y,.617,approach),rest.y,back),scale:blend(blend(origin.scale,.74,approach),1,back),face:ms<1340?-1:1};
        show=ms<510?'track':ms<730?'land':ms<910?'bat':ms<1110?'land':ms<1340?'bat':ms<1970?'track':'sleep';
        if(ms>=820&&ms<1970&&gifts.naturalWidth){
          const w=width*.14,drag=clamp((ms-820)/360),x=(ms<1340?.168+.03*drag:body.x+.075)*width;
          ctx.drawImage(gifts,256,0,128,128,x-w/2,y(body.y+.013)-w/2,w,w);
        }
      }else if(motion==='hunt'){
        show=ms<410?'bat':'track';
      }else if(motion==='settle'){
        const t=ease(clamp(ms/430));
        body={x:blend(origin.x,rest.x,t),y:blend(origin.y,rest.y,t),scale:blend(origin.scale,1,t),face:1};
        show=t===1?pose:'track';
      }
      ear=motion==='ear'&&ms<730?Math.sin(Math.PI*clamp(ms/730))**2:0;
      const px=body.x*width,py=y(body.y+lift),shadow=ctx.createRadialGradient(0,0,1,0,0,width*.24*body.scale);
      shadow.addColorStop(0,'rgba(22,11,5,.56)');shadow.addColorStop(1,'rgba(22,11,5,0)');
      ctx.save();ctx.globalAlpha=1-3*lift;ctx.translate(px,py);ctx.scale(1,.16);ctx.fillStyle=shadow;ctx.fillRect(-width*.34,-width*.34,width*.68,width*.68);ctx.restore();
      if(ribbon)drawRibbon(body,ms);
      const fade=lastPose&&motion!=='pounce'&&!reduced?clamp(ms/90):1;
      if(fade<1)catFrame(cells[lastPose],body,1-fade);
      catFrame(cells[show],body,fade);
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
      act(next,action='',place=.5){
        lastPose=pose;pose=next;motion=action;target=place;origin={...body};
        start=performance.now();gift=null;ribbon=['hunt','pounce','thread','look'].includes(action);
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
          }else samples[i]=env*Math.exp(-t*(kind==='paw'?25:10))*(kind==='paw'?soft*.4:(noise-soft)*.029);
        }
        sounds.set(kind,buffer);
      }
      const src=audio.createBufferSource();src.buffer=buffer;src.connect(bus);src.onended=()=>src.disconnect();src.start();
    });
  }
  window.WillowmereHearthArt={preload,mount,sound,places};
})();
