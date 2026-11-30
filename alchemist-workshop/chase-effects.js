/* Painted missiles and defenses share the walking room's world coordinates.
 * The encounter owns input and time. Only a successful dodge moves the hero. */
(function(root){
  'use strict';
  const unit=n=>Math.max(0,Math.min(1,n));
  const ease=n=>{const t=unit(n);return t*t*(3-2*t);};
  const mix=(a,b,t)=>a+(b-a)*t;
  function stamp(image,g,index,x,y,w,h,angle=0,alpha=1){
    if (!image.complete || !image.naturalWidth || alpha<=0) return;
    g.save();g.globalAlpha*=Math.min(1,alpha);g.translate(x,y);g.rotate(angle);
    g.drawImage(image,(index%2)*256,Math.floor(index/2)*256,256,256,-w/2,-h/2,w,h);g.restore();
  }
  // The travelling painting includes a long tail. At rest the incandescent
  // crust is the focal point, with the loose end fading into clear alpha.
  function bankedCoal(sheet){
    const c=document.createElement('canvas');c.width=c.height=72;
    const g=c.getContext('2d');
    g.filter='brightness(1.55) saturate(1.22)';
    g.drawImage(sheet,82,9,155,165,1,0,70,72);g.filter='none';
    g.globalCompositeOperation='source-atop';
    const heat=g.createRadialGradient(39,37,1,39,37,26);
    heat.addColorStop(0,'rgba(255,230,141,.67)');heat.addColorStop(.38,'rgba(255,149,43,.35)');heat.addColorStop(1,'rgba(255,109,22,0)');
    g.fillStyle=heat;g.fillRect(0,0,72,72);
    g.globalCompositeOperation='destination-in';
    const edge=g.createRadialGradient(36,33,23,36,33,41);
    edge.addColorStop(0,'#fff');edge.addColorStop(1,'rgba(255,255,255,0)');
    g.fillStyle=edge;g.fillRect(0,0,72,72);
    return c;
  }
  function contactLight(){
    const c=document.createElement('canvas');c.width=c.height=64;
    const g=c.getContext('2d'),glow=g.createRadialGradient(32,32,1,32,32,31);
    glow.addColorStop(0,'rgba(255,167,60,.85)');glow.addColorStop(.34,'rgba(244,111,30,.56)');
    glow.addColorStop(.68,'rgba(232,77,24,.24)');glow.addColorStop(1,'rgba(225,66,21,0)');
    g.fillStyle=glow;g.fillRect(0,0,64,64);return c;
  }
  function picture(url){const img=new Image();img.decoding='async';img.src=url;return img;}
  function follow(path,t){
    const lens=path.slice(1).map((p,i)=>Math.hypot(p.x-path[i].x,p.y-path[i].y));
    let distance=lens.reduce((a,b)=>a+b,0)*unit(t);
    for(let i=0;i<lens.length;i++){
      if(distance<=lens[i]&&lens[i]>0){
        const f=distance/lens[i];return {x:mix(path[i].x,path[i+1].x,f),y:mix(path[i].y,path[i+1].y,f)};
      }
      distance-=lens[i];
    }
    return path[path.length-1];
  }
  // Choose three neighbouring positions on the painted aisle. The cellar
  // narrows beyond its valves and the refuge bends around a wall. Even the
  // far escape lane must have a continuous walkable path from the hero.
  function floorLanes(nav,start,npc,zoom){
    const idealX=mix(start.x,npc.x,.52), idealY=Math.max(start.y,npc.y)+76;
    let found=null;
    for(const spread of [85,74,63]){
      for(const dy of [0,20,-20,42,-42,66,92,118,144]){
        for(const dx of [0,20,-20,40,-40,64,-64,90,-90]){
          const middle=idealX+dx,pts=[-1,0,1].map(n=>({x:middle+n*spread,y:idealY+dy+(n===0?8:0)}));
          if(!pts.every(p=>nav.walkable(p.x,p.y))) continue;
          const paths=pts.map(p=>nav.segmentOpen(start.x,start.y,p.x,p.y)?[start,p]:[start,...(nav.findPath(start,p)||[])]);
          if(paths.every(r=>r.length>=2)){found={points:pts,paths};break;}
        }
        if(found)break;
      }
      if(found)break;
    }
    if(found)return found;
    // Very old free-walk saves can approach from an unusual corner.
    const spacing=Math.max(68,52/zoom);
    const paths=[-1,0,1].map(n=>[start,...(nav.findPath(start,{x:start.x+n*spacing,y:idealY+48},true)||[])]);
    return {points:paths.map(p=>p[p.length-1]),paths};
  }
  function create(nav){
    let paint,vial,shieldArt,shieldUrl,coal,firelight;
    let f=null,v=null,actor=null,home=null,salvo=null,lanes=null,identity='',lastPhase='',carried=false,stance=null,lead=1;
    let previousDefense=null,emberClock=0;
    function tick(combat,actors,view){
      f=combat;v=view;actor=actors;
      stance={x:v.hero.x,y:v.hero.y,face:v.face,row:v.row,scaleY:1,lean:0};
      if(!f || !actors.position){
        if(previousDefense){Object.assign(v.hero,previousDefense);Object.assign(stance,previousDefense);previousDefense=null;}
        identity='';lastPhase='';f=null;return stance;
      }
      if(!paint){paint=picture('./chase-spell-sprites.svg');vial=picture('./chase-flask.svg');}
      const id=f.beat+':'+f.step;
      if(id!==identity || (lastPhase!=='incoming' && f.phase==='incoming')){
        if(previousDefense){Object.assign(v.hero,previousDefense);Object.assign(stance,previousDefense);previousDefense=null;}
        identity=id;home={x:v.hero.x,y:v.hero.y};
        lanes=f.input==='target'?floorLanes(nav,home,actors.position,v.zoom):null;
        salvo=null;emberClock=0;
      }
      lastPhase=f.phase;
      lead=actors.position.x>=home.x?1:-1;
      const inventory=root.WillowmereInventory, worn=inventory?.wornId(v.save,'shield');
      carried=!!f.shield && !!worn;
      if(carried){
        const url=inventory.itemById(worn)?.picture;
        if(url && url!==shieldUrl){shieldUrl=url;shieldArt=picture(url);}
      }
      const main=actors.releaseHand||actors.hand;
      if(!salvo && main && (f.elapsed>=460 || f.phase!=='incoming')){
        salvo=[{x:main.x,y:main.y},{...(actors.offHand||main)}];
      }
      stance.face=lead===1?'right':'left';stance.row=1;
      if(f.phase==='hit'){
        const kick=Math.sin(Math.PI*unit((f.elapsed-90)/465));
        stance.lean=lead*kick*.22;stance.scaleY=1-kick*.08;
        const x=home.x-lead*23*kick;
        if(nav.segmentOpen(home.x,home.y,x,home.y))stance.x=x;
      }else if(f.phase==='blocked' && lanes && Number.isInteger(f.lane)){
        const path=lanes.paths[f.lane],t=ease((f.elapsed-25)/575);
        const point=follow(path,t);Object.assign(stance,point);
        stance.lean=-Math.sin(Math.PI*t)*.16*Math.sign(point.x-home.x);
        stance.scaleY=1-Math.sin(Math.PI*t)*.13;
        // Settle at the actual gap when the controller advances. Never move a
        // saved hero off the nav mesh, including when leaving early.
        if(t===1)previousDefense={x:point.x,y:point.y};
      }else if(f.phase==='blocked'){
        const brace=Math.sin(Math.PI*unit(f.elapsed/580));
        stance.lean=lead*brace*(carried?.085:.13);stance.scaleY=1-brace*.055;
      }
      if(lanes)root.WillowmereChasePuzzles.positionTargets(lanes.points.map(p=>({
        x:(p.x-v.camera.x)*v.zoom+v.w/2,y:(p.y-v.camera.y)*v.zoom+v.h/2+27
      })));
      return stance;
    }
    function fraction(){
      if(f.phase==='incoming')return unit((f.elapsed-460)/460);
      return 1;
    }
    function behind(g){
      if(!f||f.pattern!=='frost'||!lanes)return;
      const growth=ease(fraction());
      if(growth<=0)return;
      for(let lane=0;lane<3;lane++){
        const end=lanes.points[lane],start=actor.position;
        const cleared=f.phase==='blocked'&&f.lane===lane?ease(f.elapsed/370):0;
        const bad=f.phase==='hit'&&f.lane===lane?1:0;
        const total=8;
        for(let i=0;i<total;i++){
          const t=i/(total-1),on=unit(growth*total-i);
          if(!on)continue;
          const p={x:mix(start.x,end.x,t),y:mix(start.y+8,end.y,t)};
          if(!nav.walkable(p.x,p.y))continue;
          const angle=Math.atan2(end.x-start.x,end.y-start.y)*-.62+Math.sin(i*12+lane)*.29+Math.PI;
          const size=(48+t*36)*(1+bad*.16);
          stamp(paint,g,1,p.x,p.y,size*on,size*.62*on,angle,(.56+t*.35)*(1-cleared*.92));
        }
      }
    }
    function guard(g){
      if(!f||!carried||!shieldArt?.complete||!shieldArt.naturalWidth)return;
      const raising=f.phase==='blocked'&&!lanes;
      const lift=raising?ease(f.elapsed/140)*(1-ease((f.elapsed-505)/285)):0;
      const h=v.height,sw=h*(.28+lift*.07),sh=h*(.32+lift*.09);
      g.save();g.translate(stance.x+lead*h*(.078+lift*.07),stance.y-h*(.38+lift*.18));
      g.rotate(lead*(.21-lift*.27));g.drawImage(shieldArt,-sw/2,-sh/2,sw,sh);g.restore();
    }
    function target(){
      const brace=f.phase==='blocked' && carried && !lanes;
      return {x:home.x+lead*v.height*(brace?.15:.04),y:home.y-v.height*.55};
    }
    function flaskPoint(origin,to,t,side){
      const curve=Math.sin(Math.PI*t);
      const arc=side?88:52;
      return {x:mix(origin.x,to.x,t)+(side?side*curve*126:0),
        y:mix(origin.y,to.y,t)-curve*(side===1?arc*.53:arc)};
    }
    function rune(g,label,p){
      g.save();const size=Math.round(15/v.zoom);g.font='bold '+size+'px Georgia,serif';g.textAlign='center';g.textBaseline='middle';
      g.lineWidth=4/v.zoom;g.strokeStyle='#211c28';g.strokeText(label,p.x,p.y);g.fillStyle='#ffedcd';g.fillText(label,p.x,p.y);g.restore();
    }
    function missiles(g){
      if(!salvo)return;
      const twin=f.pattern==='twins',volley=f.pattern==='embers',end=target();
      const count=twin?2:volley?5:1;
      for(let i=0;i<count;i++){
        const side=twin?(i===0?-1:1):0,delay=i*(volley?42:110);
        const elapsed=f.elapsed-delay;
        let t;
        if(f.phase==='incoming'){
          if(elapsed<460)return;
          t=unit((elapsed-460)/460)*.68;
        }else t=.68+.32*ease((f.elapsed-delay*.62)/190);
        if(t>=1)continue;
        const p=flaskPoint(salvo[twin?i:0],end,t,side);
        if(volley){
          const spread=Math.sin(Math.PI*t);
          p.x+=(i-2)*18*spread;p.y-=(i%3)*17*spread;
        }
        // A suspended threat still drifts in the current while the child thinks.
        if(f.phase==='incoming' && t>=.68){
          p.y+=Math.sin((elapsed-920)*.004+i)*3.2;
        }
        if(f.pattern==='frost'){
          stamp(paint,g,1,p.x,p.y,51,58,t*1.6,.95);continue;
        }
        if(f.pattern==='embers'){
          stamp(paint,g,0,p.x,p.y,39,48,t*.8+i*.18);continue;
        }
        if(vial.complete&&vial.naturalWidth){
          g.save();g.translate(p.x,p.y);g.rotate(t*6.8*(side||1));g.drawImage(vial,-12,-20,24,40);g.restore();
        }
        if(twin && f.phase==='incoming' && t>.28 && f.sourceLabels?.[i])rune(g,f.sourceLabels[i],{x:p.x,y:p.y-32});
        if(f.pattern==='venom' && f.phase==='incoming' && t>.15){
          rune(g,f.sourceLabels[0],{x:p.x,y:p.y-34});
          // Liquid leaks out below the airborne bottle while it loses strength.
          for(let n=0;n<6;n++){
            const fall=((Math.max(0,elapsed-460)/680+n/6)%1);
            const drop=flaskPoint(salvo[0],end,Math.max(0,t-fall*.24),0);
            stamp(paint,g,2,drop.x-5*fall,drop.y+13+fall*50,9-fall*3,11-fall*3,fall*.5,.92-fall*.43);
          }
          rune(g,f.sourceLabels[1],{x:p.x-lead*23,y:p.y+53});
        }
      }
    }
    function embers(g){
      if(!lanes||f.pattern!=='embers')return;
      if(!salvo||!paint.complete||!paint.naturalWidth)return;
      if(!coal){coal=bankedCoal(paint);firelight=contactLight();}
      const total=7, spacing=310, travel=460;
      // Seven distinct releases, each a countable double rank of four coals.
      // Earlier waves cool on their own lanes while the next group is in flight.
      if(f.phase==='incoming')emberClock=Math.max(0,f.elapsed-460);
      const clock=f.phase==='incoming'?emberClock:emberClock+f.elapsed*(f.phase==='blocked'?2.8:1);
      const launched=Math.min(total,Math.floor(clock/spacing)+1);
      const lastOnLane=[-1,-1,-1],src=salvo[0];
      for(let wave=0;wave<launched;wave++){
        if(clock-wave*spacing>=travel)lastOnLane[wave%3]=wave;
      }
      for(let wave=0;wave<launched;wave++){
        const lane=wave%3,age=clock-wave*spacing,to=lanes.points[lane];
        if(age>=travel && lastOnLane[lane]!==wave)continue;
        const t=unit(age/travel),rest=Math.max(0,age-travel);
        const clear=f.phase==='blocked'&&f.lane===lane?ease(f.elapsed/250):0;
        const opacity=(1-clear)*(1-Math.min(.07,rest/8500));
        if(opacity<=0)continue;
        const drift=Math.min(1,rest/380);
        for(let n=0;n<8;n++){
          const column=n%4, back=Math.floor(n/4);
          const sx=(column-1.5)*18*(.28+.72*t),sy=(back-.5)*25;
          const x=mix(src.x,to.x,t)+sx + Math.sin(rest*.005+wave+n)*2*drift;
          const y=mix(src.y,to.y-8,t)+sy*t-Math.sin(t*Math.PI)*(64+wave%3*13+n*2);
          const angle=.29+Math.sin(age*.005+n+wave)*.19;
          const size=n%3===0?33:30, land=ease((t-.72)/.28);
          if(land>0){
            g.save();g.globalCompositeOperation='screen';
            g.globalAlpha*=opacity*land*(.86+.12*Math.sin(age*.009+n));
            g.drawImage(firelight,x-17,y+2,34,13);g.restore();
          }
          if(land<1)stamp(paint,g,0,x,y,size,size*1.16,angle,opacity*(1-land));
          if(land>0){
            g.save();g.globalAlpha*=opacity*land;g.translate(x,y);g.rotate(angle);
            g.drawImage(coal,-size*.5,-size*.53,size,size*1.06);g.restore();
          }
        }
      }
      if(f.phase==='incoming'){
        rune(g,'Burst '+launched+' / '+total,{x:actor.position.x,y:actor.position.y+21});
      }
    }

    function impact(g){
      if(f.phase==='incoming')return;
      const bad=f.phase==='hit';
      const t=unit((f.elapsed-115)/(bad?440:530));
      if(t<=0||t>=1)return;
      const p=target(),s=Math.sin(Math.PI*t),size=(bad?96:138)*(0.55+.6*t);
      if(f.pattern==='frost'){
        const at=bad?stance:lanes?.points?.[f.lane]||stance;
        for(let i=0;i<3;i++) stamp(paint,g,1,at.x+(i-1)*25*t,at.y-15-t*22,60+18*t,68+t*15,(i-1)*.84,s);
      }else{
        const sprite=f.pattern==='embers'?0:2;
        for(const side of (f.pattern==='twins'?[-1,1]:[lead])){
          stamp(paint,g,sprite,p.x+side*(12+t*35),p.y-t*15,size,size,side*.6,s*.96);
        }
      }
      if(!bad&&!lanes&&!carried){
        // A shieldless hero resists with a flicker of torch magic. These
        // broken luminous filaments never take the silhouette of a shield.
        for(let i=0;i<3;i++)stamp(paint,g,3,p.x+lead*(8+t*22),p.y+(i-1)*19,size*.94,size*.77,lead*(i*.95-.6),s);
      }
    }
    function front(g){
      if(!f)return;
      if(f.pattern==='embers'&&lanes)embers(g);else missiles(g);
      impact(g);
    }
    return {tick,behind,guard,front};
  }
  const api={create,floorLanes};root.WillowmereChaseEffects=api;
  if(typeof module==='object'&&module.exports)module.exports=api;
})(typeof window==='undefined'?globalThis:window);
