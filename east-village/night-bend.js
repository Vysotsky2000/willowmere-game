/* The lower lane uses the two registered paintings and rail from the
 * Blackwater lighting study, on the same joystick/pathfinder as the street.
 * Coordinates here include the 680px ferry extension west of the culvert. */
(function(root){
  'use strict';
  const {rooms,names,exits}=root.WillowmereEastLayout;
  const trail=root.WillowmerePipNight;
  const pc=(x,y)=>[100*x/1440,100*y/760];
  const pin=(x,y,u,v)=>[...pc(x,y),...pc(u,v)];
  const edges=[
    [85,394,485],[130,378,474],[153,357,467],[168,331,462],[182,310,457],[206,289,450],
    [296,288,422],[326,292,413],[340,311,409],[359,330,402],[383,349,395],[403,349,390],
    [429,308,380],[475,288,363],[525,265,349],[593,236,326],[680,205,302],[697,208,296],
    [763,188,272],[815,155,251],[878,127,231],[933,114,208],[978,122,193],[1032,127,171],
    [1084,124,151],[1150,120,133]
  ];
  const floor=edges.map(([x,y])=>pc(x,y)).concat(edges.slice().reverse().map(([x,,y])=>pc(x,y)));
  rooms.lampBend={
    title:'Culvert bend',art:'bend/base',worldWidth:1440,worldHeight:760,streetSteering:true,
    spawn:pc(1004,157),size:124,floor,
    places:{exit:pin(1004,157,1090,94),oil:pin(858,199,924,84),
      boards:pin(600,278,522,248),toad:pin(535,310,439,265),lampDoor:pin(253,309,245,195)}
  };
  rooms.lampHouse={
    title:'Lamplighter’s house',art:'lamplighter',worldWidth:506,spawn:[49,83],size:127,
    floor:[[7,60],[19,52],[29,45.5],[68,45.5],[75,49],[90,53],[96,63],[96,94],[5,94]],
    places:{exit:[49,91,49,96],tools:[23,54,14,29],drawer:[79,54,87,35],
      ledger:[51,49,51,32],shuttersLight:[50,49,51,17]}
  };
  const street=(x,y,u,v)=>[x/8,y/5.33,u/8,v/5.33];
  rooms.street.places.welcome=street(298,314,280,372);
  rooms.street.places.river=street(692,265,672,353);
  rooms.orenHome.places.thread=[47,49,47,21];
  Object.assign(names,{welcome:'Oren & Pip',river:'Culvert steps',thread:'Silver thread',oil:'Oil post',boards:'Flooded walk',
    toad:'Briar Toad',lampDoor:'Lamplighter',tools:'Lamp tools',ledger:'Ledger',drawer:'Open drawer',shuttersLight:'Shutters'});
  Object.assign(exits,{lampBend:'Upper lane',lampHouse:'Ferry steps'});

  // Only the newly opened path changes collision. The street, towpath,
  // original grate and well doors keep their original thresholds.
  function blocked(story,x){
    const stage=trail.stage({story});
    return stage==='oil'||stage==='boards'?x<570:stage==='toad'?x<510:false;
  }
  const registration={
    ferrySteps:[0,0],ferryRail:[34,89],ferryFlame:[341,138],ferrySpill:[122,94],ferryWater:[325,603],
    lampPost:[896,28],lampSpill:[712,30],lampFlame:[899,74],lampWater:[743,528],
    leftPanes:[941,398],leftSpill:[837,370],leftWater:[870,549],
    rightPanes:[1119,390],rightSpill:[1061,353],rightWater:[1092,533],torchSpill:[761,164]
  };
  // Five small trail lanterns supplement the large iron post and door lamp.
  const railLights=[[818,244,576],[701,298,591],[620,324,635],[551,346,661],[459,371,694]];
  const clamp=t=>Math.max(0,Math.min(1,t));
  let cache;
  function raster(w,h){
    const el=document.createElement('canvas');el.width=w;el.height=h;return el;
  }
  async function load(image,retry){
    if(cache&&!retry)return cache;
    const layers={};
    const sources=Object.fromEntries(['base',...Object.keys(registration)].map(n=>[n,image('bend/'+n,retry)]));
    for(const [name,url] of Object.entries({planks:'/assets/boarded-door-planks-v1.svg',
      small:'/garden-roots/art/hand-lantern.svg',toad:'/combat/briar-toad-v1.svg'})){
      const img=new Image();img.src=url;sources[name]=img;
    }
    await Promise.all(Object.entries(sources).map(async([n,img])=>{
      await img.decode();
      const layer=raster(img.naturalWidth,img.naturalHeight);
      layer.getContext('2d').drawImage(img,0,0);
      layers[n]=layer;
    }));
    const ground=raster(1440,760),g=ground.getContext('2d');
    g.drawImage(layers.base,680,0);g.drawImage(layers.ferrySteps,0,0);
    // Cache only the intersection of each light with the original alpha of
    // its fixture. No water, paving or opaque scenery in the depth pass.
    for(const [prop,light] of [['lampPost','lampSpill'],['ferryRail','lampSpill'],['ferryRail','ferrySpill']]){
      const [x,y]=registration[prop],[a,b]=registration[light],mask=layers[prop];
      const layer=raster(mask.width,mask.height),c=layer.getContext('2d');
      c.drawImage(layers[light],a-x,b-y);c.globalCompositeOperation='destination-in';c.drawImage(mask,0,0);
      layers[prop+light]=layer;
    }
    cache={ground,layers};
    return cache;
  }
  function create({ground,layers}){
    let litAt=null,lastStage=null,heat=0;
    const water=new Path2D('M360 353 L416 335 L456 299 L536 263 L572 250 L573 329 L492 360 L422 387 L358 397 Z');
    function plate(c,n,p=1,at=n){
      if(p<=0)return;
      c.save();c.globalAlpha=clamp(p);c.drawImage(layers[n],...registration[at]);c.restore();
    }
    function flood(c,t,hasBoards){
      c.save();c.clip(water);
      const blue=c.createLinearGradient(452,272,490,386);
      blue.addColorStop(0,'#0d283993');blue.addColorStop(.5,'#1e4052e6');blue.addColorStop(1,'#0c2330ba');
      c.fillStyle=blue;c.fillRect(349,235,255,185);
      for(let i=0;i<100;i++){
        const x=344+i*71%241,y=243+(i*89+t*25)%160;
        c.fillStyle='rgba(157,211,223,'+(.19+.15*Math.sin(i+t*2))+')';
        c.fillRect(x+3*Math.sin(t+i),y,4+i*7%21,1.2);
      }
      c.restore();
      if(!hasBoards)return;
      c.save();c.translate(347,350);c.transform(1,-.37,.21,1,0,0);
      for(let i=0;i<3;i++){
        c.fillStyle='#120f0b9c';c.fillRect(2,3+i*19,232,19);
        c.drawImage(layers.planks,8,186+i*5,380,38,0,i*19,231,18);
      }
      c.restore();
    }
    function draw(c,story,hero,now,quiet,glow){
      const save={story},stage=trail.stage(save),lit=trail.reached(save,'boards');
      if(stage==='boards'&&lastStage==='oil')litAt=now;
      lastStage=stage;
      const t=quiet?0:now/1000;
      const age=litAt===null||quiet?5:(now-litAt)/1000;
      heat=lit?clamp(age*3):0;
      const far=lit?clamp((age-.94)*3):0;
      const windows=trail.reached(save,'search')?1:lit?.42:0;
      const shimmer=quiet?1:.96+.04*Math.sin(t*1.9);
      c.drawImage(ground,0,0);
      for(const [prefix,level] of [['lamp',heat],['ferry',far],['left',windows],['right',windows]]){
        plate(c,prefix+'Spill',level*level);plate(c,prefix+'Water',shimmer*level*level);
        plate(c,prefix+(['lamp','ferry'].includes(prefix)?'Flame':'Panes'),level);
      }
      flood(c,t,trail.reached(save,'toad'));
      if(stage==='toad')c.drawImage(layers.toad,389,287,100,67);
      railLights.forEach(([x,y,ref],i)=>{
        const p=lit?clamp((age-.17*(i+1))*3):0;
        if(!p)return;
        glow(x-10,y-26,66,'248,153,56',p*.36);
        c.save();c.globalAlpha=p*shimmer;c.drawImage(layers.lampWater,x-22,ref,43,59);c.restore();
      });
      c.save();c.globalCompositeOperation='screen';c.globalAlpha=.66;
      c.drawImage(layers.torchSpill,hero.x-55,hero.y-35,104,52);c.restore();
      if(!lit||age<1.6){
        const retreat=lit?clamp(age/1.6):0;
        root.WillowmereMemoryThiefArt.draw(c,{x:1315+retreat*19,y:298-14*retreat,
          height:123-retreat*37,time:now,quiet,alpha:.91*(1-retreat)});
        glow(1316,246,70,'131,193,216',.18*(1-retreat));
      }
      for(let i=0;i<4;i++){
        c.save();c.translate(1170+60*i+23*Math.sin(t*.28+i),305+22*i);c.scale(1,.14);
        glow(0,0,152,'171,210,219',.10);c.restore();
      }
    }
    function front(c,hero){
      if(hero.y<217){
        plate(c,'lampPost');plate(c,'lampPostlampSpill',heat,'lampPost');plate(c,'lampFlame',heat);
      }
      plate(c,'ferryRail');
      for(const n of ['lampSpill','ferrySpill'])plate(c,'ferryRail'+n,heat,'ferryRail');
      for(const [x,y] of railLights){
        c.save();if(!heat)c.filter='saturate(.2) brightness(.32)';
        c.drawImage(layers.small,x-12,y-48,24,42);c.restore();
      }
    }
    return {draw,front};
  }
  function trace(c,room,story,now,quiet,glow,width,height){
    const save={story},step=trail.stage(save);
    const t=quiet?0:now/1000;
    if(room==='street'&&step==='bakery')glow(width*.365,height*.586,69,'255,166,65',.38);
    const cottage=room==='orenHome'&&['inspect','thread'].includes(step);
    if(!cottage&&!(room==='street'&&step==='oil'))return;
    const path=cottage?[[.44,.26],[.475,.209],[.51,.18],[.517,.137]]:
      [[.72,.49],[.754,.51],[.799,.503],[.829,.479],[.869,.504],[.866,.576]];
    c.save();c.globalCompositeOperation='screen';
    for(let i=0;i<35;i++){
      const p=((i/35+t*.105)%1)*(path.length-1),j=Math.floor(p),v=p-j;
      const x=width*(path[j][0]*(1-v)+path[j+1][0]*v);
      const y=height*(path[j][1]*(1-v)+path[j+1][1]*v)+3*Math.sin(p*6+t);
      glow(x,y,6,'148,215,249',.27);
      c.fillStyle=i%3?'#9ddff493':'#e6faff';c.fillRect(x,y,1.2+i%3,1);
    }
    c.restore();
  }
  root.WillowmereNightBend={load,create,trace,blocked};
})(window);
