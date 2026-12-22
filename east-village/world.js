(() => {
  'use strict';
  const profiles=window.WillowmereProfiles;
  const night=window.WillowmerePipNight, bend=window.WillowmereNightBend;
  let lower=null;
  const resumeThief=window.WillowmereMemoryTrail.resumeRoad(profiles.readSlot(profiles.activeSlot()));
  if(resumeThief&&profiles.selectedExplicitly()){location.replace(resumeThief);return;}
  const byId = id => document.getElementById(id);
  const scene = byId('east-scene'), ctx = scene.getContext('2d',{alpha:false});
  const shade = document.createElement('canvas'), shadeCtx = shade.getContext('2d');
  const view = byId('east-view'), places = byId('east-places'), interact = byId('east-interact');
  const speech = byId('east-speech'), line = byId('east-line'), memory = byId('east-memory');
  const {rooms,names,exits} = window.WillowmereEastLayout;
  const errandBar=byId('east-errands'),track=byId('east-track'),switchQuest=byId('east-switch');
  const fixtures=new Set(['orenBed','supper','wellRoom','dogBed','woodShelf','woodBench','scratches','wetRope','ovenMouth','breadOrder','deliveryCrate','pipTracks','pipWheel','pipPlank','drain','shutters']);
  const inside = window.WillowmereIndoorGeometry.inside;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (n,low,high) => Math.min(high,Math.max(low,n));
  const dist = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
  const hero = {x:0,y:0,face:'up'}, camera = {left:0,top:0,scale:1};
  const images = new Map(), held = new Set(), buttons = new Map();
  const fallback = new Image(); fallback.src='/assets/hero-walk-painterly-v1.webp';
  const keys = {ArrowUp:[0,-1],w:[0,-1],ArrowDown:[0,1],s:[0,1],ArrowLeft:[-1,0],a:[-1,0],ArrowRight:[1,0],d:[1,0]};
  let chapter,room,layout,background,floor,targets=[],width=1000,height=667,route=[],destination=null;
  let story={},focus=null,sideFocus=null,near=null,actor=null,speaker=null,last=0,dirty=false;
  let joystick,ready=false,paused=false,roomVersion=0,entryClock=0,previousDialog=false;
  let errands=[],errandIndex=0,lastSearch,paintedProps=[],figures=[],dog=null, furnitureFlash=null;
  let streetLamps=null,streetStride=0,pipInspection=null;
  let laneFloor=[],streetBounds=null,buildingPieces=[],districtDepth=null;
  let orenDoor=null,orenReveal=false,orenDoorAt=-Infinity;
  let bakeryReveal=false,bakeryLightsAt=-Infinity,bakeryDoor=null,canalForeground=[];
  // A harmless street moment, distinct from the Night Witness and fights.
  // Leave the selected hero's inventory, story, and saved route untouched.
  const culvert={state:'lit',since:-Infinity,walk:0,shown:0,walking:false,shade:null,artStatus:'idle'};
  let resumePath=null,bucketClock=-Infinity,grateClock=-Infinity,sluiceClock=-Infinity;
  const point = (x,y) => ({x:width*x/100,y:height*y/100});
  function image(name,retry=false) {
    if(!images.has(name)||retry) {
      const img = new Image();
      img.decoding='async';
      const version=name==='district'?'?v=oren-cottage-exterior1':'';
      img.src='./art/'+name+'.svg'+(retry?'?retry='+Date.now():version);
      images.set(name,img);
    }
    return images.get(name);
  }
  function stop(){
    route=[];destination=null;held.clear();joystick?.reset();
  }
  function persist(){
    if(ready&&dirty&&chapter.active()){chapter.remember(room,hero.x,hero.y,layout?.checkpointVersion);dirty=false;}
  }
  const choiceList=byId('east-choices'), controls=byId('east-story-controls');
  const trailDots=byId('east-thought-tail'), voice=byId('east-voice').firstElementChild;
  // Pixel coordinates on the original standing portraits, just outside the lips.
  const lips={brina:[140,51],nera:[83,47]};
  const closeup=byId('east-closeup'), closeupPanel=byId('east-closeup-panel'), closeupFace=byId('east-closeup-face');
  function closeOrenCloseup(){
    if(closeup.open){
      closeup.close();
      view.insertBefore(speech,trailDots);
    }
  }
  // A label peeking out of a speech card looks like part of the text.
  // Leave the other, reachable destinations alone. Visibility keeps its
  // dimensions stable so the label cannot alternate between hidden and shown.
  function coverPins(card){
    for(const pin of buttons.values()){
      const box=card&&!pin.hidden&&pin.getBoundingClientRect();
      const covered=box&&box.right>card.left-3&&box.left<card.right+3&&
        box.bottom>card.top-3&&box.top<card.bottom+3;
      pin.toggleAttribute('data-covered',!!covered);
    }
  }
  function hush(){
    coverPins(null);
    pipInspection=null;
    closeOrenCloseup();
    speech.hidden=true;
    trailDots.hidden=true;
    voice.removeAttribute('d');
    speaker=null;
    controls.replaceChildren();
  }
  function speak(text,art,ask,evidenceName,options={}){
    if(!text)return;
    if(options.trackErrand){
      const selected=errands.findIndex(errand=>errand.quest===options.trackErrand);
      if(selected>=0&&selected!==errandIndex){
        errandIndex=selected;
        showErrand();
        updateTargets();
      }
    }
    const choices=typeof ask==='function'?[['Ask about the girl',ask]]:ask||[];
    line.textContent=text;
    memory.hidden=!art;
    choiceList.replaceChildren(...choices.map(([label,action,search],i)=>{
      const button=document.createElement('button');
      button.type='button';
      if(i<2)button.id=i===0?'east-ask':'east-ask-other';
      button.textContent=label;
      if(search){button.dataset.searchIcon=search;button.setAttribute('aria-label',label);}
      button.onclick=action;
      return button;
    }));
    controls.replaceChildren(...(options.controls?[options.controls]:[]));
    const title=byId('east-evidence-name');
    title.hidden=!evidenceName;title.textContent=evidenceName||'';
    speech.toggleAttribute('data-evidence',!!evidenceName);
    speech.toggleAttribute('data-illustrated',!!art);
    speech.toggleAttribute('data-square',!!art?.includes('/art/homes/'));
    speech.toggleAttribute('data-controls',!!options.controls);
    speech.toggleAttribute('data-recollection',!!options.recollection);
    speech.toggleAttribute('data-discovery',!!options.discovery);
    const portrait=art?.includes('/nera-portrait.svg');
    memory.toggleAttribute('data-nera',!!portrait);
    if(art){
      memory.src=options.recollection?art+'?v=pip-memories1':art;
      memory.alt=options.alt||evidenceName||(portrait?'Nera, with long pitch-black hair':'Painted story illustration');
    }
    else memory.removeAttribute('src');
    // Explicit null is a narrator's note, not another line by the last actor.
    const origin=options.speaker===undefined?lastPlace:options.speaker;
    const atActor=actor&&origin===layout.npc.id;
    voice.removeAttribute('d');
    speech.toggleAttribute('data-voice',!!(atActor&&lips[layout.npc.id]));
    if(!speech.hasAttribute('data-voice'))coverPins(null);
    speech.style.removeProperty('max-height');
    speaker=atActor?actor:targets.find(t=>t.id===origin)?.anchor||null;
    if(atActor&&options.reaction==='recoil')actor.startledAt=performance.now();
    speech.hidden=false;
    if(room==='orenHome'&&atActor){
      trailDots.hidden=true;
      if(!closeup.open){
        stop();persist();
        if(!closeupFace.hasAttribute('src'))closeupFace.src='./art/oren-closeup.svg';
        closeupPanel.append(speech);
        closeup.showModal();
        byId('east-hush').focus({preventScroll:true});
      }
      closeup.scrollTop=0;
    }else{
      closeOrenCloseup();
      positionSpeech();
    }
    speech.scrollTop=0;
  }
  let lastPlace=null;
  function refresh(){
    if(!chapter)return;
    const latest=chapter.sceneStory();
    if(ready&&room==='bakery'&&latest.eastBakeryLit&&!story.eastBakeryLit)bakeryReveal=true;
    if(ready&&room==='well'&&latest.eastGrateRaised&&!story.eastGrateRaised)grateClock=performance.now();
    if(ready&&room==='depth'&&latest.eastWaterRestored&&!story.eastWaterRestored)sluiceClock=performance.now();
    story={...latest};
    const clue=chapter.guidance(room);
    focus=clue.target;
    const journal=byId('night-journal'),objective=byId('east-objective');
    journal.hidden=!night.stage(chapter.read());
    objective.toggleAttribute('data-walk',!!clue.night);
    if(clue.night){
      objective.tabIndex=0;objective.setAttribute('role','button');
      objective.setAttribute('aria-label',clue.objective+' Walk to this place.');
    }else{
      objective.removeAttribute('tabindex');objective.setAttribute('role','status');
      objective.setAttribute('aria-label','Current objective');
    }
    const lead=chapter.side(room);
    sideFocus=lead?.target||null;
    const side=byId('east-side');side.hidden=!lead;
    if(lead&&side.textContent!==lead.text)side.textContent=lead.text;
    const selected=chapter.selectedSearch();
    const preferred=(lastSearch!==selected?selected:errands[errandIndex]?.quest)||selected;
    lastSearch=selected;
    errands=chapter.houseSides(room);
    const match=errands.findIndex(e=>e.quest===preferred);
    errandIndex=match<0?0:match;
    showErrand();
    if(ready){
      syncActor();
      prepareProps();
      // Warm just the next illustration during the walk to its interaction.
      // No extra story art is fetched by visitors who have yet to rescue Pip.
      const next={welcome:'pip-homecoming',thread:'culvert-glimpse',shuttersLight:'pip-homecoming',
        oren:night.stage({story})==='return'?'pip-remembered':'pip-forgotten'};
      if(clue.night&&next[focus])image(next[focus]);
      if(focus==='welcome'){
        for(const asset of ['fight-lane','oren-standing','house-pip'])image(asset);
      }
    }
    for(const [id,value] of [['east-purpose',clue.goal],['east-objective',clue.objective]]){
      const el=byId(id);if(el.textContent!==value)el.textContent=value;
    }
    if(ready) updateTargets();
  }
  function showErrand(){
    const clue=errands[errandIndex];
    errandBar.hidden=!clue;
    if(!clue)return;
    track.textContent=clue.text;
    if(clue.quest==='dog'||clue.quest==='compass')track.dataset.searchIcon=clue.quest;
    else delete track.dataset.searchIcon;
    track.disabled=!clue.target;
    track.setAttribute('aria-label',clue.text+(clue.target?' Walk toward this place.':''));
    switchQuest.hidden=errands.length<2;
    switchQuest.textContent=(errandIndex+1)+'/'+errands.length+' ›';
  }
  function prepareProps(){
    const house=story.eastHouses||{};
    const visible={away:house.dog!=='home',home:house.dog==='home',trail:['trail','sluice','cast','lost','crossing'].includes(house.dog),
      waiting:house.bread!=='fed',fed:house.bread==='fed',shelf:house.woodwork?.shelf,bench:house.woodwork?.bench};
    paintedProps=(layout.props||[]).filter(p=>!p.when||visible[p.when]).map(p=>({
      ...point(p.x,p.y),width:width*p.w/100,solid:p.solid,art:image(p.art),when:p.when,
      platform:p.art.startsWith('house-bed')&&house.woodwork?.platform?image('oren-platform'):null
    }));
    const stay=night.reached({story},'supper')&&!night.reached({story},'sella');
    const byOren=room==='orenHome'&&night.reached({story},'supper');
    if(byOren){
      const restored=night.reached({story},'sella');
      // Replace the sleeping-in-bed painting while the real dog is beside Oren.
      const bed=paintedProps.find(p=>p.when==='home');
      if(bed)bed.art=image('house-bed');
      if(!dog?.home||dog.restored!==restored){
        dog={...point(30,65),home:true,restored,room,facing:1,art:image('house-pip'),pace:0,walked:-Infinity};
      }
    }else if(house.dog==='home'&&layout.pipGrate&&!stay){
      if(!dog?.watch){
        const paws=point(...layout.pipGrate.paws);
        dog={x:paws.x+(reduced.matches?0:6),y:paws.y,paws,room,watch:true,facing:-1,
          art:image('house-pip'),iron:image('well-grate'),pace:0,walked:-Infinity,
          growledAt:-Infinity,nearby:false};
      }
    }else if(house.dog!=='return'&&!(house.dog==='crossing'&&room==='street'))dog=null;
    else if(!dog||dog.watch||dog.room!==room){
      const gap=room==='street'?24:41;
      const start=[[gap*.8,gap*.3],[-gap*.8,gap*.3],[0,-gap*.6]].map(([dx,dy])=>({x:hero.x+dx,y:hero.y+dy}))
        .find(p=>clear(hero,p))||{x:hero.x,y:hero.y};
      dog={...start,room,gap,art:image('house-pip'),path:[start,{x:hero.x,y:hero.y}],facing:start.x>hero.x?-1:1,pace:0,walked:0};
    }
    figures=[...paintedProps.filter(p=>p.solid),actor,dog,hero].filter(Boolean);
  }
  // Follow the player's recent footsteps around the same corners and furniture.
  function followDog(){
    if(!dog||dog.home)return;
    if(dog.watch){
      const distance=dist(dog,hero);
      if(distance<59&&!dog.nearby){
        attendGrate();
      }else if(distance>89)dog.nearby=false;
      return;
    }
    const steps=dog.path;
    if(dist(steps[steps.length-1],hero)<2)return;
    steps.push({x:hero.x,y:hero.y});
    let remaining=dog.gap;
    for(let i=steps.length-1;i>0;i--){
      const from=steps[i],to=steps[i-1],length=dist(from,to);
      if(length<remaining){remaining-=length;continue;}
      const t=remaining/length;
      const x=from.x+(to.x-from.x)*t,y=from.y+(to.y-from.y)*t;
      if(Math.abs(x-dog.x)>.15)dog.facing=x>dog.x?1:-1;
      dog.pace+=Math.hypot(x-dog.x,y-dog.y);dog.walked=performance.now();
      dog.x=x;dog.y=y;
      steps.splice(0,i-1);return;
    }
  }
  function attendGrate(){
    dog.nearby=true;
    if(dog.x>dog.paws.x&&!reduced.matches)dog.stepAt=performance.now();
    else plantPaws();
  }
  function plantPaws(){
    dog.x=dog.paws.x;dog.walked=-Infinity;dog.stepAt=null;
    dog.growledAt=performance.now();
    window.WillowmerePipGrate.growl();
  }
  function suspend(value){
    paused=Boolean(value);
    if(paused){stop();persist();hush();return;}
    if(resumePath?.room===room&&ready){
      const target=targets.find(t=>t.id===resumePath.id);
      if(target&&label(target.id))go(target,target.id);
      else if(resumePath.point)go(resumePath.point);
    }
    resumePath=null;
  }
  function syncActor(){
    const npc=layout?.npc;
    if(!npc||(npc.id==='nera'&&!chapter.label('nera'))){actor=null;return;}
    if(!actor)actor={...point(npc.x,npc.y),goal:point(npc.x,npc.y),distance:0,art:image(npc.id+'-standing')};
  }
  function moveToRoom(id,entry,revealFurniture){
    if(!rooms[id])return;
    if(!chapter.active()){location.replace('/village-2d/');return;}
    persist();
    const returningStreet=id==='street'&&rooms[id].checkpointVersion&&entry?.room==='street'&&
      (Number.isFinite(entry.x)||Number.isFinite(entry.y)||entry.streetVersion);
    if(!returningStreet&&!chapter.setRoom(id))return;
    stop();hush();ready=false;bakeryLightsAt=-Infinity;
    delete scene.dataset.bakeryDoor;delete scene.dataset.orenDoor;
    orenDoorAt=-Infinity;
    const generation=++roomVersion;
    if(culvert.state==='passing'){culvert.state='lit';culvert.shown=0;culvert.walk=0;}
    streetLamps?.cancel();
    room=id;layout=rooms[id];actor=null;
    if(id==='street'){
      const value=chapter.lampStates()?.['east-culvert'];
      culvert.state=value==='out'?'snuffed':value==='relit'?'relit':'lit';
      culvert.shown=0;culvert.walk=0;streetLamps?.reload();
    }
    if(id==='street'&&layout.receiverLights?.lamp)preloadCulvert(layout.receiverLights.lamp);
    if(id==='well'){image('dry-bucket');image('well-grate');}
    byId('east-name').textContent=layout.title;
    byId('east-leave').textContent=id==='street'?'Return to the bridge':id==='depth'?'Climb to the well workroom':
      id==='lampBend'?'Back to the upper lane':id==='lampHouse'?'Back to the ferry steps':'Step outside';
    byId('east-retry').hidden=true;interact.hidden=true;places.replaceChildren();buttons.clear();
    scene.dataset.room=id;delete scene.dataset.hero;delete scene.dataset.arrivalAnchor;delete scene.dataset.bakeryLights;delete scene.dataset.culvertLamp;delete scene.dataset.culvertShade;delete scene.dataset.culvertArt;delete scene.dataset.foreground;delete scene.dataset.foregroundReady;
    refresh();
    function load(retry) {
      const img=image(layout.art,retry);
      function start(){
        if(generation!==roomVersion)return;
        background=img;width=layout.worldWidth||1000;height=layout.worldHeight||width*img.naturalHeight/img.naturalWidth;
        canalForeground=(layout.canalForeground||[]).map(([id,left,top,w,h,foot])=>({
          id,art:image(id),left:left/img.naturalWidth*width,top:top/img.naturalHeight*height,
          w:w/img.naturalWidth*width,h:h/img.naturalHeight*height,y:foot/img.naturalHeight*height,
          plate:document.createElement('canvas')
        }));
        const unit=width/img.naturalWidth;
        if(id==='street'&&!districtDepth)districtDepth=window.WillowmereOutdoorDepth.create(window.WillowmereBankAtlas,window.WillowmereBankPieces,unit);
        if(id==='street'&&!streetLamps){
          streetLamps=window.WillowmereOutdoorLamps.create({bank:'east',unit,rows:window.WillowmereOutdoorLampRows,
            node:scene,read:chapter.lampStates,write:chapter.saveLamp,depth:districtDepth,shadeImage:culvert.shade,shadeReady:culvert.decoded});
        }
        buildingPieces=(layout.buildingPieces||[]).map(([id,x,y,w,h,contact,transition=0])=>({
          id,art:image(id),transition:transition*unit,x:x*unit,y:y*unit,w:w*unit,h:h*unit,
          contact:contact.map(([cx,cy])=>[cx*unit,cy*unit])
        }));
        const scalePolygon=poly=>poly.map(([x,y])=>[width*x/100,height*y/100]);
        laneFloor=(layout.laneFloor||[]).map(scalePolygon);
        floor=scalePolygon(layout.floor);
        streetBounds=id==='street'&&layout.laneFloor
          ? [floor,...laneFloor,...(layout.obstacles||[]).map(scalePolygon)]
            .map(points=>({points,...window.WillowmereIndoorGeometry.bounds(points)}))
          : null;
        targets=Object.entries(layout.places).map(([id,[x,y,tx,ty]])=>({id,...point(x,y),anchor:point(tx,ty)}));
        const version=id==='street'&&layout.checkpointVersion;
        const restored=entry?.room==='street';
        // An old save can predate Nera taking her place beside the culvert.
        if(streetBounds&&restored)syncActor();
        const approach=name=>targets.find(t=>t.id===name&&walkable(t.x,t.y));
        const legacy=version&&restored&&entry.streetVersion!==version;
        let spot=typeof entry==='string'?approach(entry):legacy?null:entry;
        // Existing saves round feet to whole world units. At a sloping sill
        // the rounded coordinate can land just inside the foundation.
        if(version&&restored&&!legacy&&spot&&Number.isFinite(spot.x)&&Number.isFinite(spot.y)&&!walkable(spot.x,spot.y)){
          const nearby=[[0,1],[0,-1],[1,0],[-1,0],[1,1],[-1,1],[1,-1],[-1,-1]];
          spot=nearby.map(([dx,dy])=>({x:entry.x+dx,y:entry.y+dy})).find(p=>walkable(p.x,p.y));
          // Old previews allowed a few steps into the west corner post.
          // Resume those feet on the adjacent open lane at the saved height.
          if(!spot && layout.bendPost && inside(layout.bendPost,entry.x*100/width,entry.y*100/height)){
            const laneX=Math.max(...layout.bendPost.map(([x])=>x))*width/100+1;
            if(walkable(laneX,entry.y))spot={x:laneX,y:entry.y};
          }
        }
        if(!spot&&restored&&!legacy&&(onActorFeet(entry.x,entry.y)||
           layout.streetBases?.some(poly=>inside(poly,entry.x*100/width,entry.y*100/height)))){
          // Recover a checkpoint on a new obstacle to the nearest open ground.
          for(let r=1;r<=20&&!spot;r++){
            for(let i=0;i<16;i++){
              const angle=i*Math.PI/8,x=entry.x+r*Math.cos(angle),y=entry.y+r*Math.sin(angle);
              if(walkable(x,y)){spot={x,y};break;}
            }
          }
        }
        if(!spot||!Number.isFinite(spot.x)||!Number.isFinite(spot.y)||!walkable(spot.x,spot.y)){
          spot=version&&restored
            ? approach(legacy&&Number.isFinite(entry.x)&&Number.isFinite(entry.y)?chapter.guidance(id).target:null)||approach('exit')
            : null;
        }
        const spawn=spot&&walkable(spot.x,spot.y)?spot:point(...layout.spawn);
        if(version&&spawn.id)scene.dataset.arrivalAnchor=spawn.id==='exit'?'west-bridge':spawn.id;
        Object.assign(hero,{x:spawn.x,y:spawn.y,face:'up'});
        syncActor();
        // Loading a versioned street must not commit an automatic migration.
        // Walking sets dirty; real transitions may still save their door return.
        ready=true;dirty=!(version&&restored);entryClock=performance.now();lastPlace=null;
        if(id==='street'&&orenReveal){orenDoorAt=entryClock;orenReveal=false;}
        if(id==='street'&&layout.receiverLights&&bakeryReveal) {
          bakeryLightsAt=entryClock;
          bakeryReveal=false;
        }
        setupPlaces();resize();followCamera();persist();refresh();
        if(revealFurniture)showFurniture(revealFurniture);
      }
      if(id==='lampBend'){
        bend.load(image,retry).then(plates=>{
          if(generation!==roomVersion)return;
          lower=bend.create(plates);start();
        }).catch(()=>{if(generation===roomVersion)byId('east-retry').hidden=false;});
      }else if(img.complete&&img.naturalWidth) start();
      else {
        const failed=()=>{if(generation===roomVersion)byId('east-retry').hidden=false;};
        img.onload=start;img.onerror=failed;
        if(img.complete&&!img.naturalWidth)failed();
      }
    }
    byId('east-retry').onclick=()=>{byId('east-retry').hidden=true;load(true);};
    load(false);
  }
  function onActorFeet(x,y){return actor&&((x-actor.x)/12)**2+((y-actor.y)/6)**2<=1;}
  function walkable(x,y){
    if(room==='lampBend'&&bend.blocked(story,x))return false;
    return Number.isFinite(x)&&Number.isFinite(y)&&(inside(floor,x,y)||laneFloor.some(poly=>inside(poly,x,y)))&&
      !onActorFeet(x,y)&&
      !(layout.obstacles||[]).some(poly=>inside(poly,x*100/width,y*100/height))&&
      !Object.entries(layout.woodObstacles||{}).some(([id,poly])=>
        story.eastHouses?.woodwork?.[id]&&inside(poly,x*100/width,y*100/height));
  }
  // The road and yard polygons overlap. Crossing a seam between them is legal,
  // but a short diagonal may also graze a post between two sampled positions.
  function streetCrossings(a,b){
    const hits=[],dx=b.x-a.x,dy=b.y-a.y;
    const left=Math.min(a.x,b.x),right=Math.max(a.x,b.x),top=Math.min(a.y,b.y),bottom=Math.max(a.y,b.y);
    for(const box of streetBounds){
      if(box.right<left||box.left>right||box.bottom<top||box.top>bottom)continue;
      const p=box.points;
      for(let i=0,j=p.length-1;i<p.length;j=i++){
        const x=p[j][0],y=p[j][1],ex=p[i][0]-x,ey=p[i][1]-y;
        const det=dx*ey-dy*ex;
        if(!det)continue;
        const t=((x-a.x)*ey-(y-a.y)*ex)/det,u=((x-a.x)*dy-(y-a.y)*dx)/det;
        if(t>=0&&t<=1&&u>=0&&u<=1)hits.push({t,ex,ey});
      }
    }
    return hits.sort((a,b)=>a.t-b.t);
  }
  function streetClear(a,b){
    if(!walkable(b.x,b.y))return false;
    const dx=b.x-a.x,dy=b.y-a.y;
    // Test the closest point on the segment in the actor’s 12 by 6 ellipse.
    if(actor&&(dx||dy)){
      const t=((actor.x-a.x)*dx+4*(actor.y-a.y)*dy)/(dx*dx+4*dy*dy);
      if(t>0&&t<1&&onActorFeet(a.x+dx*t,a.y+dy*t))return false;
    }
    const hits=streetCrossings(a,b);
    if(!hits.length)return true;
    // Membership is constant between adjacent edge crossings.
    let last=0;
    hits.push({t:1});
    for(const {t} of hits){
      const mid=(last+t)/2;
      if(t>last&&!walkable(a.x+dx*mid,a.y+dy*mid))return false;
      last=t;
    }
    return true;
  }
  function clear(a,b){
    if(streetBounds)return streetClear(a,b);
    // The painted well steps have a pointed notch. A long shortcut here
    // can cut across both sides of it between two otherwise valid samples.
    // Reject true floor-edge crossings, leaving edge touches and the normal
    // planner's route around the corner alone.
    if(room==='depth'){
      const dx=b.x-a.x,dy=b.y-a.y;
      for(let i=0,j=floor.length-1;i<floor.length;j=i++){
        const [x,y]=floor[j],[u,v]=floor[i];
        const from=dx*(y-a.y)-dy*(x-a.x),to=dx*(v-a.y)-dy*(u-a.x);
        if(from*to>=0)continue;
        const before=(u-x)*(a.y-y)-(v-y)*(a.x-x),after=(u-x)*(b.y-y)-(v-y)*(b.x-x);
        if(before*after<0)return false;
      }
    }
    const spacing=layout.streetSteering?2:5;
    const steps=Math.max(1,Math.ceil(dist(a,b)/spacing));
    for(let i=1;i<=steps;i++)if(!walkable(a.x+(b.x-a.x)*i/steps,a.y+(b.y-a.y)*i/steps))return false;
    return true;
  }
  // Direct sight handles most hand-picked destinations. At a corner, use
  // validated grid links and then remove redundant turns along visible floor.
  function pathTo(target){
    if(!walkable(target.x,target.y))return [];
    if(clear(hero,target))return [target];
    // The old grid misses turns on the narrow bank and the watch steps.
    const step=streetBounds?8:16,cols=Math.ceil(width/step),rows=Math.ceil(height/step),count=cols*rows;
    const at=i=>({x:(i%cols+.5)*step,y:(Math.floor(i/cols)+.5)*step});
    function nearest(p){
      let best=-1,length=Infinity;
      const col=Math.floor(p.x/step),row=Math.floor(p.y/step);
      for(let y=Math.max(0,row-2);y<=Math.min(rows-1,row+2);y++)
        for(let x=Math.max(0,col-2);x<=Math.min(cols-1,col+2);x++){
          const n=y*cols+x,node=at(n),d=dist(node,p);
          if(d<length && clear(p,node)){best=n;length=d;}
        }
      return best;
    }
    const start=nearest(hero),goal=nearest(target);
    if(start<0||goal<0)return [];
    const queue=[start],prev=new Int32Array(count);prev.fill(-2);prev[start]=-1;
    for(let i=0;i<queue.length&&prev[goal]===-2;i++){
      const n=queue[i],from=at(n);
      for(const next of [n-1,n+1,n-cols,n+cols]){
        if(next<0||next>=count||prev[next]!==-2||Math.abs(n%cols-next%cols)>1||!clear(from,at(next)))continue;
        prev[next]=n;queue.push(next);
      }
    }
    if(prev[goal]===-2)return [];
    const vertices=[target];for(let n=goal;n!==-1;n=prev[n])vertices.push(at(n));
    vertices.reverse();
    const result=[];let from=hero;
    for(let i=0;i<vertices.length;){
      let j=vertices.length-1;while(j>i&&!clear(from,vertices[j]))j--;
      result.push(vertices[j]);from=vertices[j];i=j+1;
    }
    return result;
  }
  function label(id){
    if(id==='culvertLamp')return layout.receiverLights?.lamp&&culvert.state==='snuffed'?'Relight the street lamp':null;
    if(id==='towpath')return 'Go to East Woods';
    if(id==='exit')return exits[room];
    if(id==='wellRoom'&&room==='orenHome')return 'Step outside to the well';
    if(room==='street'&&['bakery','well','publicWell'].includes(id))return names[id];
    return chapter.label(id);
  }
  function setupPlaces(){
    for(const t of targets){
      const b=document.createElement('button'),text=document.createElement('span');
      b.type='button';b.dataset.place=t.id;b.append(text);places.append(b);buttons.set(t.id,b);
      b.addEventListener('click',()=>{
        if(!free()||!label(t.id))return;
        if(t.id==='drain'&&dog?.watch){
          if(dist(hero,t)<=62)use(t.id);
        }else go(t,t.id);
      });
    }
  }
  function updateTargets(){
    for(const t of targets) {
      t.label=label(t.id);
      const b=buttons.get(t.id);
      if(!b)continue;
      let caption=names[t.id];
      if(t.id==='exit')caption=exits[room];
      if(t.id==='bucket'&&!story.eastBellHeard)caption='Well bucket';
      if(t.id==='sunrise'&&story.eastSunriseFreed)caption='Sounding plate';
      if(t.id==='villagers'&&story.eastSunriseFreed)caption='Neighbors · Water is back';
      if(t.id==='down'&&t.id===focus&&t.label==='Take the cure down the well steps')caption='Marked well steps';
      if(t.id==='nera'&&story.eastNera?.met)caption='Nera';
      if(t.id==='gate'&&layout.edraWatch)caption='Watch shelter';
      if(t.id==='culvertLamp')caption='Relight lamp';
      if(t.id==='towpath')caption='East Woods';
      if(t.id==='drain'&&dog?.watch)caption=t.label;
      b.firstChild.textContent=caption;
      b.toggleAttribute('data-current',t.id===focus);
      b.toggleAttribute('data-side',t.id===sideFocus||t.id===errands[errandIndex]?.target);
      if(t.id==='wetRope'&&night.forgotten({story}))b.firstChild.textContent='Pip’s lead';
      if(t.id==='shutters'&&story.eastHouses?.bread==='fed')b.firstChild.textContent='Open shutters';
      if(t.id==='dogBed'&&story.eastHouses?.dog==='home')b.firstChild.textContent='Dog bed · Pip';
      if(t.id==='dogBed'&&story.eastHouses?.woodwork?.platform)b.firstChild.textContent='Raised bed'+(story.eastHouses.dog==='home'?' · Pip':'');
      b.setAttribute('aria-label',t.label||names[t.id]||exits[room]);
    }
  }
  // A thumb landing just off the cobbles should still take the player
  // to the lane. Do not reinterpret a tap on a house, rail, or actor.
  function streetTap(at){
    if(walkable(at.x,at.y))return at;
    const solid=(layout.obstacles||[]).map(poly=>poly.map(([x,y])=>[x*width/100,y*height/100]));
    if(onActorFeet(at.x,at.y)||solid.some(poly=>inside(poly,at.x,at.y)))return at;
    const candidates=[];
    const limit=Math.min(16,12/camera.scale);
    // Use the nearest points on the painted floor edges, just inside them.
    for(const poly of [floor,...laneFloor])for(let i=0,j=poly.length-1;i<poly.length;j=i++){
      const [x,y]=poly[j],[u,v]=poly[i],dx=u-x,dy=v-y,len=Math.hypot(dx,dy);
      if(!len)continue;
      const t=clamp(((at.x-x)*dx+(at.y-y)*dy)/(len*len),0,1);
      const px=x+t*dx,py=y+t*dy;
      for(const side of [-1,1]){
        const to={x:px-side*dy/len*2,y:py+side*dx/len*2};
        const d=dist(at,to);
        if(d>limit||!walkable(to.x,to.y))continue;
        // Never snap across a thin prop or the near side of a building.
        const blocked=streetCrossings(at,to).some(({t})=>{
          const x=at.x+(to.x-at.x)*t,y=at.y+(to.y-at.y)*t;
          const dt=.005;
          return [-dt,dt].some(n=>solid.some(poly=>inside(poly,x+(to.x-at.x)*n,y+(to.y-at.y)*n)));
        });
        if(!blocked)candidates.push({to,d});
      }
    }
    candidates.sort((a,b)=>a.d-b.d);
    return candidates.find(({to})=>pathTo(to).length)?.to||at;
  }
  function go(p,id){
    const path=pathTo(p);
    if(!path.length)return;
    stop();route=path;destination=id||null;hush();
  }
  function leave(){
    if(!chapter.active()){location.replace('/village-2d/');return;}
    if(room==='street'){persist();chapter.setRoom('street');location.assign('/village-2d/');}
    else if(room==='lampHouse')moveToRoom('lampBend','lampDoor');
    else if(room==='lampBend')moveToRoom('street','river');
    else if(room==='depth')moveToRoom('well','down');
    else if(room==='well')moveToRoom('street','publicWell');
    else moveToRoom('street',room==='orenHome'?'well':room);
  }
  function use(id){
    if(id==='outdoorLamp'&&room==='street'&&free()){streetLamps?.relight(hero);return;}
    if(!ready||!chapter.active()||!label(id))return;
    stop();persist();lastPlace=id;
    if(id==='culvertLamp'){if(!chapter.saveLamp('east-culvert','relit'))return;culvert.state='relit';culvert.since=performance.now();updateTargets();return;}
    if(id==='towpath'){
      if(!chapter.active()||!profiles.selectedExplicitly())return;
      persist();
      try{sessionStorage.setItem('willowmere-east-woods-road',JSON.stringify({save:profiles.saveKey(),at:Date.now()}));}
      catch{speak('The road could not open. Try again.');return;}
      location.assign('/village-2d/?followEastWoods=1');
      return;
    }
    if(id==='exit'){leave();return;}
    if(room==='street'&&(id==='bakery'||id==='well')){moveToRoom(id==='well'?'orenHome':id);return;}
    if(room==='street'&&id==='publicWell'){moveToRoom('well');return;}
    if(room==='orenHome'&&id==='wellRoom'){moveToRoom('street','publicWell');return;}
    if(id==='down'){moveToRoom('depth');return;}
    if(actor&&(id==='brina'||id==='oren'))actor.goal=point(layout.npc.toX,layout.npc.toY);
    if(id==='bucket')bucketClock=performance.now();
    chapter.action(id);refresh();
  }
  const screen=p=>({x:(p.x-camera.left)*camera.scale,y:(p.y-camera.top)*camera.scale});
  function positionVoice(){
    trailDots.hidden=true;
    const sw=view.clientWidth,sh=view.clientHeight;
    // The footer can wrap between drawing this frame and placing its UI.
    const x=actor.lip?.x*sw/scene.width,y=actor.lip?.y*sh/scene.height;
    const w=speech.offsetWidth,full=Math.max(speech.offsetHeight,speech.scrollHeight+2);
    // Keep the text steady during a stride. Leave the entire hairline clear
    // above, not just the chin. If neither side fits, scroll inside the card.
    const head=(screen(actor).y-layout.npc.height*camera.scale)*sh*dpr/scene.height;
    const high=Math.floor(head-8),low=Math.ceil(head+layout.npc.height*camera.scale*.14+17);
    const above=high>=full+6||(low+full>sh-6&&high>sh-low);
    const limit=Math.max(100,Math.min(sh-15,(above?high:sh-low)-6))+'px';
    if(speech.style.maxHeight!==limit)speech.style.maxHeight=limit;
    const h=speech.offsetHeight,left=Math.round((sw-w)/2);
    const top=clamp(above?high-h:low,6,sh-h-6);
    speech.style.left=left+'px';speech.style.top=top+'px';
    coverPins(speech.getBoundingClientRect());
    if(!actor.lip||x<1||x>=sw-1||y<1||y>=sh-1||(above?y<=top+h:y>=top)){
      voice.removeAttribute('d');return;
    }
    const base=clamp(x+20,left+18,left+w-18),edge=above?top+h-2:top+2;
    const path='M '+(base-7)+' '+edge+' L '+x+' '+y+' L '+(base+7)+' '+edge;
    if(voice.getAttribute('d')!==path)voice.setAttribute('d',path);
  }
  function positionSpeech(){
    if(speech.hidden||!ready||closeup.open)return;
    if(actor&&actor===speaker&&lips[layout.npc.id])return positionVoice();
    const pos=screen(speaker||hero);
    const head=speaker?0:heroHeight()*camera.scale;
    const w=speech.offsetWidth,h=speech.offsetHeight;
    const x=clamp(pos.x-w*.36,6,view.clientWidth-w-6);
    const mouth=pos.y-head*.85;
    const above=mouth-10-h>=6 || (view.clientHeight-pos.y<h+12 && mouth>view.clientHeight-pos.y);
    const y=clamp(above?mouth-12-h:mouth+16,6,view.clientHeight-h-6);
    speech.style.left=Math.round(x)+'px';speech.style.top=Math.round(y)+'px';
    const tailX=clamp(pos.x,x+12,x+w-15);
    trailDots.hidden=!speaker||pos.x<0||pos.x>view.clientWidth||pos.y<0||pos.y>view.clientHeight;
    trailDots.toggleAttribute('data-above',!above);
    trailDots.style.left=Math.round(tailX)+'px';
    trailDots.style.top=Math.round(above?y+h:y-11)+'px';
  }
  function resizing(){
    const dpr=Math.min(devicePixelRatio||1,1.65),w=view.clientWidth,h=view.clientHeight;
    const wPx=Math.round(w*dpr),hPx=Math.round(h*dpr);
    if(scene.width!==wPx||scene.height!==hPx){scene.width=wPx;scene.height=hPx;}
    if(shade.width!==wPx||shade.height!==hPx){shade.width=wPx;shade.height=hPx;}
    return dpr;
  }
  let dpr=1;
  function resize(){dpr=resizing();if(ready)followCamera();}
  function followCamera(){
    const sw=view.clientWidth,sh=view.clientHeight;
    // Fill the stage. A player can pan across the entire painting by walking.
    camera.scale=Math.max(sw/width,sh/height)*(layout.cameraZoom||1);
    const visibleW=sw/camera.scale,visibleH=sh/camera.scale;
    // At the landing, frame the arch to the right without changing zoom.
    const lead=room==='lampBend'?clamp((hero.x-725)/205,0,1)*visibleW*.235:0;
    camera.left=clamp(hero.x-visibleW*.49+lead,0,Math.max(0,width-visibleW));
    camera.top=clamp(hero.y-visibleH*.70,0,Math.max(0,height-visibleH));
    scene.dataset.camera=[camera.left.toFixed(1),camera.top.toFixed(1),camera.scale.toFixed(4)].join(',');
  }
  function controlsAvailable(){return !paused&&!document.querySelector('dialog[open]')&&!window.WillowmereInventoryUI?.isOpen()&&!document.hidden;}
  function free(){return ready&&controlsAvailable();}
  function heroHeight(){return layout.size*(layout.heroScale||1)*(room==='street'?.60+.68*hero.y/height:.74+.35*hero.y/height);}
  // The thumbstick should follow slanted lane edges instead of freezing
  // whenever neither axis alone fits. Only try forward headings on real floor.
  const streetTurns=[18,-18,32,-32,46,-46,58,-58].map(deg=>{
    const a=deg*Math.PI/180;
    return [.85*Math.cos(a),.85*Math.sin(a)];
  });
  function slideAlongStreet(old,next){
    const dx=next.x-old.x,dy=next.y-old.y;
    for(const [cos,sin] of streetTurns){
      const step={x:old.x+dx*cos-dy*sin,y:old.y+dx*sin+dy*cos};
      if(clear(old,step)){Object.assign(hero,step);return;}
    }
    // A shallow push into the wall can miss all of the trial headings.
    // Keep only the requested motion along its edge, at the stick's own pace.
    if(streetBounds)for(const {ex,ey} of streetCrossings(old,next)){
      const along=(dx*ex+dy*ey)/(ex*ex+ey*ey);
      const step={x:old.x+along*ex,y:old.y+along*ey};
      if(dist(old,step)>.01&&clear(old,step)){Object.assign(hero,step);return;}
    }
  }
  function step(dt){
    streetStride=0;culvert.walking=false;
    if(!free()){if(!previousDialog){stop();persist();}previousDialog=true;return;}
    previousDialog=false;
    let dx=joystick.x,dy=joystick.y;
    for(const key of held){dx+=keys[key][0];dy+=keys[key][1];}
    let length=Math.hypot(dx,dy),amount=0;
    const speed=(room==='street'?180:164)*dt;
    if(length){route=[];destination=null;amount=speed*Math.min(1,length);}
    else if(route.length){
      const to=route[0];dx=to.x-hero.x;dy=to.y-hero.y;length=Math.hypot(dx,dy);
      amount=Math.min(length,speed);
    }
    if(amount>.01){
      const old={x:hero.x,y:hero.y};
      const next={x:old.x+dx*amount/length,y:old.y+dy*amount/length};
      if(clear(hero,next))Object.assign(hero,next);
      else if(!route.length&&layout.streetSteering)slideAlongStreet(old,next);
      else if(clear(hero,{x:next.x,y:old.y}))hero.x=next.x;
      else if(clear(hero,{x:old.x,y:next.y}))hero.y=next.y;
      hero.face=Math.abs(dx)>Math.abs(dy)?(dx<0?'left':'right'):(dy<0?'up':'down');
      const moved=dist(hero,old);
      if(moved>0){
        streetStride=moved;dirty=true;followDog();
        const wick=layout.receiverLights?.lamp;
        if(wick&&culvert.state==='lit'){
          culvert.walking=dist(hero,point(...wick.at))<135;
          culvert.walk=culvert.walking?culvert.walk+moved:0;
        }
        const openStreet=room==='street'&&speech.hidden&&targets.every(t=>
          t.id==='drain'||t.id==='shutters'||t.id==='culvertLamp'||(t.id==='nera'&&!t.label)||dist(t,hero)>45);
        if(room==='street'&&chapter.streetWalk(dt,openStreet))return;
        if(openStreet){
          // A fight interrupts travel in the lane. Continue the walk to the
          // chosen door or tapped paving after either fighting or backing away.
          if(destination)resumePath={id:destination,room};
          else if(route.length)resumePath={point:{...route.at(-1)},room};
          if(chapter.step(moved,room))return;
          resumePath=null;
        }
      }
      else if(route.length){route=[];destination=null;}
    }
    if(route.length&&dist(hero,route[0])<.2)route.shift();
    if(!route.length&&destination){
      const reached=destination;destination=null;
      if(typeof reached==='function')reached();else use(reached);
      return;
    }
    if(dog?.watch&&dog.stepAt!=null){
      const t=Math.min(1,(performance.now()-dog.stepAt)/360);
      dog.x=dog.paws.x+6*(1-t);dog.pace=t*20;dog.walked=performance.now();
      if(t>=1)plantPaws();
    }
    if(!amount)persist();
    if(dog?.home&&actor){
      const target=dog.restored?{x:actor.x-40,y:actor.y+18}:point(31,63);
      const distance=dist(dog,target);
      if(distance>1){
        const f=reduced.matches?1:Math.min(1,dt*70/distance);
        dog.x+=(target.x-dog.x)*f;dog.y+=(target.y-dog.y)*f;
        dog.pace+=distance*f;dog.walked=performance.now();
      }
    }
    if(actor){
      const remaining=dist(actor,actor.goal),pace=Math.min(remaining,dt*42);
      if(remaining>1){
        actor.x+=(actor.goal.x-actor.x)*pace/remaining;actor.y+=(actor.goal.y-actor.y)*pace/remaining;
        actor.distance+=pace;
      }
    }
  }
  function updatePrompts(){
    const sw=view.clientWidth,sh=view.clientHeight,visible=free(),feet=screen(hero);
    const head=feet.y-heroHeight()*camera.scale;
    let closest=null,best=room==='street'?48:65;
    for(const t of targets){
      if(actor && t.id===layout.npc.id){
        // Keep both the conversation and the touch target with the speaker.
        t.anchor={x:actor.x,y:actor.y-(room==='street'?layout.npc.height:dog?.home?layout.npc.height+7:5)};
        if(room!=='street'){t.x=actor.x+(dog?.home?79:0);t.y=actor.y+29;}
      }
      const b=buttons.get(t.id),d=dist(t,hero),pin=layout.inspectionPins?.[t.id];
      const distant=pin&&d>126;
      const p=screen(distant?point(...pin):t.anchor);
      if(t.id==='culvertLamp'&&actor&&layout.npc.id==='nera')
        p.y=Math.min(p.y,screen(actor).y-layout.npc.height*camera.scale);
      if(t.label&&d<best){best=d;closest=t;}
      if(room==='lampHouse'&&t.id===focus&&t.label&&d<65){best=0;closest=t;}
      // Hidden places still remain discoverable by approaching their true door.
      const neraClose=t.id!=='nera'||(d<(layout.edraWatch?105:155)&&(speech.hidden||speaker!==actor));
      const inFrame=p.x>=17&&p.x<=sw-17&&p.y>24&&p.y<sh-4;
      const bakeryEdge=(t.id===focus&&!inFrame&&((room==='street'&&['bakery','publicWell'].includes(t.id))||(room==='bakery'&&t.id==='oven'&&story.eastBrinaHeard&&!story.eastBakeryLit)||(room==='depth'&&t.id==='exit'&&story.eastWaterRestored&&!story.eastWellThanksSeen)||(room==='well'&&((t.id==='villagers'&&story.eastWaterRestored&&!story.eastWellThanksSeen)||(t.id==='weights'&&story.eastBellHeard&&!story.eastGrateRaised)||(t.id==='down'&&story.eastGrateRaised)))))||(!inFrame&&(room==='street'&&t.id==='well'&&t.id===sideFocus&&story.eastNera?.asked&&!story.eastNera?.sent));
      const edge=bakeryEdge?(p.x<17?'left':p.x>sw-17?'right':p.y<=24?'up':'down'):'';
      if(edge){if(b.dataset.edge!==edge)b.dataset.edge=edge;}
      else if(b.hasAttribute('data-edge'))b.removeAttribute('data-edge');
      const speakingHere=!speech.hidden&&((actor&&speaker===actor&&t.id===layout.npc.id)||speaker===t.anchor);
      const grateClose=t.id!=='drain'||!dog?.watch||d<=62;
      const canShow=visible&&t.label&&!speakingHere&&neraClose&&grateClose&&(inFrame||bakeryEdge);
      b.hidden=!canShow;
      if(pin)b.toggleAttribute('data-distant',distant);
      if(canShow){
        const half=b.offsetWidth/2;
        const laneDoor=room==='street'&&['well','publicWell','towpath'].includes(t.id);
        const overFace=!bakeryEdge&&!laneDoor&&!fixtures.has(t.id)&&Math.abs(p.x-feet.x)<half+12 && p.y>head-3 && p.y-29<feet.y;
        const minCenter=half+(bakeryEdge?8:2);
        const center=Math.round(clamp(p.x,minCenter,sw-half-(bakeryEdge?8:2)));
        const left=center+'px',top=Math.round(bakeryEdge?clamp(p.y,52,sh-8):overFace?Math.max(28,head-5):p.y)+'px';
        if(b.style.left!==left)b.style.left=left;
        if(b.style.top!==top)b.style.top=top;
        if(laneDoor){
          const pin=Math.round(p.x-center)+'px';
          if(b.style.getPropertyValue('--pin-offset')!==pin)b.style.setProperty('--pin-offset',pin);
        }
      }
    }
    if(room==='street'){
      // At the rail, Nera stands one step from the wick. Give her and
      // the unlit lamp two separate taps, keeping her face in view.
      const woman=buttons.get('nera'),wick=buttons.get('culvertLamp');
      const pair=woman&&wick&&!woman.hidden&&!wick.hidden&&
        Math.abs(woman.offsetLeft-wick.offsetLeft)<(woman.offsetWidth+wick.offsetWidth)/2+6;
      const split=pair?clamp(Math.round((woman.offsetLeft+wick.offsetLeft)/2),
        woman.offsetWidth+5,sw-wick.offsetWidth-5):0;
      for(const pin of [woman,wick]){
        if(!pin||pin.hidden)continue;
        const center=split+(pin===woman?-1:1)*(pin.offsetWidth/2+3);
        const offset=(pair?pin.offsetLeft-center:0)+'px';
        if(pin.style.getPropertyValue('--pin-offset')!==offset)pin.style.setProperty('--pin-offset',offset);
      }
      // The well door and towpath are only a few paces apart. Give their
      // complete touch rectangles separate rows when the camera brings them together.
      const well=buttons.get('well'),path=buttons.get('towpath');
      const paired=Boolean(well&&path)&&!well.hidden&&!path.hidden&&Math.abs(well.offsetLeft-path.offsetLeft)<(well.offsetWidth+path.offsetWidth)/2+6;
      path?.toggleAttribute('data-paired',paired);
      if(paired){
        const lift=Math.max(0,path.offsetTop-well.offsetTop+well.offsetHeight+8)+'px';
        if(path.style.getPropertyValue('--pin-lift')!==lift)path.style.setProperty('--pin-lift',lift);
      }
      const publicWell=buttons.get('publicWell');
      const doors=Boolean(well&&publicWell)&&!well.hidden&&!publicWell.hidden&&Math.abs(well.offsetLeft-publicWell.offsetLeft)<(well.offsetWidth+publicWell.offsetWidth)/2+6;
      // Stack an offscreen direction too: moving Oren sideways instead
      // would hide Nera or the lamp at the narrow end of the lane.
      publicWell?.toggleAttribute('data-paired',doors);
      const wellLift=doors?Math.max(0,publicWell.offsetTop-well.offsetTop+well.offsetHeight+12):0;
      if(doors)publicWell.style.setProperty('--pin-lift',wellLift+'px');
      // Keep the bakery pin on its painted sign. If the touch areas meet,
      // lift only its caption above the well's actual row.
      const bakery=buttons.get('bakery');
      if(bakery){
        let lift=0;
        // Beyond the workroom its pin disappears, but Oren's remains.
        for(const pin of [well,publicWell]){
          if(bakery.hidden||!pin||pin.hidden||
             Math.abs(bakery.offsetLeft-pin.offsetLeft)>=(bakery.offsetWidth+pin.offsetWidth)/2+6)continue;
          const bottom=pin.offsetTop-(pin===publicWell?wellLift:0);
          const y=bakery.offsetTop-lift;
          if(y-bakery.offsetHeight<bottom+6&&y>bottom-pin.offsetHeight-6)
            lift=bakery.offsetTop-bottom+pin.offsetHeight+6;
        }
        bakery.toggleAttribute('data-paired',lift>0);
        if(lift&&bakery.style.getPropertyValue('--pin-lift')!==lift+'px')bakery.style.setProperty('--pin-lift',lift+'px');
      }
      // A low pawprint label shares the cottage doorstep. Keep both controls
      // reachable instead of moving the actual interaction or paving.
      for(const id of ['pipTracks','pipWheel']){
        const task=buttons.get(id);
        if(!task||task.hidden||!well)continue;
        const overlaps=!well.hidden&&Math.abs(well.offsetLeft-task.offsetLeft)<(well.offsetWidth+task.offsetWidth)/2+6&&
          task.offsetTop-task.offsetHeight<well.offsetTop+4&&task.offsetTop>well.offsetTop-well.offsetHeight-4;
        const drop=Math.max(0,well.offsetTop-task.offsetTop+task.offsetHeight+6);
        task.toggleAttribute('data-pip-lowered',overlaps);
        if(overlaps&&task.style.getPropertyValue('--pip-drop')!==drop+'px')task.style.setProperty('--pip-drop',drop+'px');
      }
      // The drain and the last plank share a row with the exit. A wick
      // may sit above them. Account for the whole tap area, not just text.
      const plank=buttons.get('pipPlank')?.hidden?buttons.get('drain'):buttons.get('pipPlank');
      if(plank&&!plank.hidden){
        const neighbors=[path,buttons.get('culvertLamp'),well,publicWell]
          .filter(b=>b&&!b.hidden&&Math.abs(b.offsetLeft-plank.offsetLeft)<(b.offsetWidth+plank.offsetWidth)/2+6);
        const ranges=neighbors.map(b=>{
          const lift=b.hasAttribute('data-paired')?parseFloat(b.style.getPropertyValue('--pin-lift'))||0:0;
          const bottom=b.offsetTop-lift;
          return {top:bottom-b.offsetHeight,bottom};
        });
        const h=plank.offsetHeight,normal=plank.offsetTop-h;
        const gap=6;
        const hits=(y,r)=>y<r.bottom+gap&&y+h>r.top-gap;
        let y=normal;
        if(ranges.some(r=>hits(y,r))){
          for(const r of [...ranges].sort((a,b)=>a.top-b.top))if(hits(y,r))y=r.bottom+gap;
          if(y+h>sh-8){
            y=normal;
            for(const r of [...ranges].sort((a,b)=>b.bottom-a.bottom))if(hits(y,r))y=r.top-gap-h;
          }
        }
        const move=Math.round(y-normal);
        plank.toggleAttribute('data-pip-lowered',move>0);
        plank.toggleAttribute('data-paired',move<0);
        if(move>0&&plank.style.getPropertyValue('--pip-drop')!==move+'px')plank.style.setProperty('--pip-drop',move+'px');
        if(move<0&&plank.style.getPropertyValue('--pin-lift')!==-move+'px')plank.style.setProperty('--pin-lift',-move+'px');
      }
    }
    near=closest;
    if(!near&&room==='street'&&streetLamps?.cue)near={id:'outdoorLamp',label:'Relight lamp'};
    interact.toggleAttribute('data-wick',near?.id==='outdoorLamp');
    const grateOnMap=dog?.watch&&near?.id==='drain'&&(!buttons.get('drain')?.hidden||pipInspection);
    interact.hidden=!visible||!near||grateOnMap||(['well','lampHouse','lampBend'].includes(room)&&near.id==='exit');
    if(near&&interact.textContent!==near.label)interact.textContent=near.label;
  }
  function glow(x,y,r,colour,power){
    if(power<=0)return;
    ctx.save();ctx.globalCompositeOperation='screen';
    const light=ctx.createRadialGradient(x,y,0,x,y,r);
    light.addColorStop(0,'rgba('+colour+','+power+')');
    light.addColorStop(.38,'rgba('+colour+','+power*.43+')');light.addColorStop(1,'rgba('+colour+',0)');
    ctx.fillStyle=light;ctx.fillRect(x-r,y-r,2*r,2*r);ctx.restore();
  }
  function pulse(phase){
    const path=layout.root.map(pair=>point(...pair)),travel=clamp(phase,0,1)*(path.length-1);
    const i=Math.min(path.length-2,Math.floor(travel)),t=travel-i,a=path[i],b=path[i+1];
    const x=a.x+(b.x-a.x)*t,y=a.y+(b.y-a.y)*t;
    glow(x,y,19,'247,155,47',.8);
    ctx.save();ctx.strokeStyle='#e6ac55';ctx.lineWidth=1.6;ctx.lineCap='round';ctx.beginPath();
    ctx.moveTo(x-(b.x-a.x)*.09,y-(b.y-a.y)*.09);ctx.lineTo(x,y);ctx.stroke();ctx.restore();
  }
  function wellRig(now){
    const bucket=image('dry-bucket'),grate=image('well-grate');
    const lift=story.eastGrateRaised?(reduced.matches?1:clamp((now-grateClock)/1100,0,1)):0;
    const raised=story.eastBellHeard?(reduced.matches?1:clamp((now-bucketClock)/1250,0,1)):0;
    const mouth=point(63.7,32.8),bucketAt=point(64,45-15.5*raised),winch=point(64,9.1);
    const bucketW=width*.051*raised+width*.005*(1-raised),bucketH=bucketW*1.05,top=bucketAt.y-bucketH*.5;
    const grateW=width*.262,grateH=height*.18,hingeY=mouth.y-grateH*.49;
    function drawGrate(){
      if(!grate.naturalWidth)return;
      ctx.save();ctx.translate(mouth.x,hingeY);
      // The bolted hinge remains fixed to the back lip while the front
      // edge swings up. All visible bars come from its transparent painting.
      ctx.scale(1,1-2.05*lift);ctx.drawImage(grate,-grateW/2,0,grateW,grateH);ctx.restore();
    }
    function drawBucket(){
      ctx.save();
      // The brick front rim hides a bucket below it. Only the moving prop is
      // clipped; the well painting itself never becomes a foreground layer.
      ctx.beginPath();ctx.rect(0,0,width,height*.409);ctx.clip();
      const junction={x:bucketAt.x,y:top-bucketH*.78};
      function cord(weight,color){
        ctx.strokeStyle=color;ctx.lineWidth=weight;ctx.beginPath();
        ctx.moveTo(winch.x,winch.y);ctx.lineTo(junction.x,junction.y);
        ctx.lineTo(bucketAt.x-bucketW*.36,top+bucketH*.08);
        ctx.moveTo(junction.x,junction.y);ctx.lineTo(bucketAt.x+bucketW*.36,top+bucketH*.08);ctx.stroke();
      }
      cord(2.9,'#3b3124');cord(1.2,'#947653');
      if(bucket.naturalWidth)ctx.drawImage(bucket,bucketAt.x-bucketW/2,top,bucketW,bucketH);
      ctx.restore();
    }
    if(raised>.56){drawGrate();drawBucket();}else{drawBucket();drawGrate();}
  }
  // A local watercourse, not a light source. Paint it before actors. The
  // separate gold pulse below still marks the deeper roots.
  function sluiceRun(now){
    const from=point(86,39),joined=story.eastSunriseFreed;
    const turn=joined?point(63,57):point(79,50);
    const end=joined?point(36,71):point(81,58);
    const fill=reduced.matches||!joined?1:clamp((now-sluiceClock)/950,0,1);
    const tail={x:from.x+(end.x-from.x)*fill,y:from.y+(end.y-from.y)*fill};
    const bend={x:from.x+(turn.x-from.x)*fill,y:from.y+(turn.y-from.y)*fill};
    const stream=()=>{
      ctx.beginPath();ctx.moveTo(from.x,from.y);ctx.quadraticCurveTo(bend.x,bend.y,tail.x,tail.y);
    };
    ctx.save();ctx.lineCap='round';
    stream();ctx.lineWidth=7;ctx.strokeStyle='rgba(16,25,30,.74)';ctx.stroke();
    stream();ctx.lineWidth=3.5;ctx.strokeStyle='rgba(86,150,159,.62)';ctx.stroke();
    stream();ctx.lineWidth=1.6;ctx.strokeStyle='rgba(187,218,206,.67)';
    if(!reduced.matches){ctx.setLineDash([5,12,2,8]);ctx.lineDashOffset=-now*.044;}
    ctx.stroke();ctx.restore();
  }
  // Mask only the painted world, never the controls or world labels. Draw at
  // viewport size, then recover the existing painted colors around real lights.
  function nightLight(now,h,side){
    const c=shadeCtx, s=camera.scale*dpr;
    c.setTransform(1,0,0,1,0,0);
    c.globalCompositeOperation='source-over';c.clearRect(0,0,shade.width,shade.height);
    c.setTransform(s,0,0,s,-camera.left*s,-camera.top*s);
    const depth=room==='depth', street=room==='street';
    const blackLane=street;
    const receiverStreet=street&&layout.receiverLights;
    const opacity=street?(receiverStreet?.54:.86):room==='bakery'&&story.eastBakeryLit?.54:depth?.68:.65;
    c.fillStyle=(blackLane?'rgba(6,11,21,':'rgba(8,15,25,')+opacity+')';c.fillRect(0,0,width,height);
    c.globalCompositeOperation='destination-out';
    // Keep a trace of reflected light on the walkable paving, not on the walls.
    if(blackLane){
      c.beginPath();floor.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();
      c.fillStyle='rgba(0,0,0,.115)';c.fill();
    }
    function clearLight(x,y,rx,ry,power){
      c.save();c.translate(x,y);c.scale(1,ry/rx);
      const pool=c.createRadialGradient(0,0,0,0,0,rx);
      pool.addColorStop(0,'rgba(0,0,0,'+power+')');
      pool.addColorStop(.33,'rgba(0,0,0,'+power*.82+')');
      pool.addColorStop(.68,'rgba(0,0,0,'+power*.29+')');
      pool.addColorStop(1,'rgba(0,0,0,0)');
      c.fillStyle=pool;c.fillRect(-rx,-rx,2*rx,2*rx);c.restore();
    }
    function anchored(pair,rx,ry,power){
      const p=point(...pair);clearLight(p.x,p.y,rx,ry,power);
    }
    const breathing=reduced.matches?1:1+Math.sin(now*.004)*.038+Math.sin(now*.009)*.021;
    const tx=hero.x+h*side,ty=hero.y-h*.78;
    const radius=(blackLane?158:street?176:depth?190:216)*breathing;
    clearLight(tx,ty,radius,radius*.81,blackLane?.96:.88);
    if(street&&!receiverStreet){
      anchored(layout.bakeryLantern,blackLane?92:108,blackLane?107:115,blackLane?.79:.58);
      anchored(layout.wellLight,blackLane?85:99,blackLane?101:110,blackLane?.72:.53);
      if(story.eastBakeryLit)anchored(layout.lamp,122,107,.75);
    }else if(room==='bakery'){
      const lit=story.eastBakeryLit;
      anchored(layout.lamp,lit?199:36,lit?163:43,lit?.91:.50);
    }else if(room==='well'&&story.eastGrateRaised){
      anchored(layout.lip,101,77,.61);
    }else if(depth){
      anchored(layout.lamp,126,105,.65);
    }
    ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.drawImage(shade,0,0);ctx.restore();
    glow(tx,ty,radius*.66,'232,151,73',street?.19:.14);
  }
  function paintReceiver(source,polygon,reach,power,heat,gain,feather=0){
    ctx.save();
    ctx.beginPath();
    polygon.forEach((v,i)=>{const a=point(...v);if(i)ctx.lineTo(a.x,a.y);else ctx.moveTo(a.x,a.y);});
    ctx.closePath();
    // Screen adds warmth but keeps the painted joints and grain visible.
    ctx.globalCompositeOperation='screen';
    const g=ctx.createRadialGradient(source.x,source.y,0,source.x,source.y,reach);
    g.addColorStop(0,'rgba('+heat+','+power*gain+')');
    g.addColorStop(.58,'rgba('+heat+','+power*gain*.62+')');
    g.addColorStop(1,'rgba('+heat+',0)');
    ctx.fillStyle=g;
    if(feather&&typeof ctx.filter==='string')ctx.filter='blur('+feather*camera.scale*dpr+'px)';
    ctx.fill();
    ctx.restore();
  }

  // Receiver polygons register the light onto the underlying painting.
  // No background or ground pixels are drawn again above an actor.
  function cottageDoor(now){
    const home=story.eastHouses?.dog==='home';
    const age=now-orenDoorAt;
    const phase=!home?'closed':reduced.matches||age>=3700?'ajar':'opening';
    if(scene.dataset.orenDoor!==phase)scene.dataset.orenDoor=phase;
    if(!home)return;
    const unit=width/background.naturalWidth;
    if(camera.left>1105*unit||camera.left+view.clientWidth/camera.scale<1073*unit)return;
    if(!orenDoor)orenDoor=window.WillowmereOrenDoor.create(background);
    orenDoor.draw(ctx,unit,window.WillowmereOrenDoor.opening(age,reduced.matches));
  }
  function streetReceiverLight(now){
    const layers=layout.receiverLights?.bakery;
    if(!layers)return;
    const state=window.WillowmereBakeryDoor.stages(story.eastBakeryLit,now-bakeryLightsAt,reduced.matches);
    const value=String(Number(state.lower>=.99)+Number(state.upper>=.99));
    if(scene.dataset.bakeryLights!==value)scene.dataset.bakeryLights=value;
    const atDoor=state.door>.01?'open':'closed';
    if(scene.dataset.bakeryDoor!==atDoor)scene.dataset.bakeryDoor=atDoor;
    const unit=width/background.naturalWidth;
    if(!state.lower||camera.left>603*unit||camera.left+view.clientWidth/camera.scale<446*unit)return;
    if(!bakeryDoor)bakeryDoor=window.WillowmereBakeryDoor.create(background,layers);
    bakeryDoor.draw(ctx,unit,state,state.door?image('bakery'):null,state.door?image('brina-standing'):null);
  }
  function preloadCulvert(wick){
    if(culvert.artStatus!=='idle')return;
    culvert.artStatus='loading';
    const img=new Image();
    img.decoding='async';
    img.src=wick.shadeArt;
    culvert.shade=img;
    culvert.decoded=img.decode().then(()=>{culvert.artStatus='ready';},()=>{culvert.artStatus='missing';});
  }
  function culvertPose(wick,progress){
    const path=wick.walk;
    const t=clamp(progress,0,.999)*(path.length-1);
    const i=Math.floor(t),a=point(...path[i]),b=point(...path[i+1]),u=t-i;
    const wickAt=point(...wick.at),middle=point(...path[2]);
    // Keep the authored canal approach and exit. At mid-pass the painted hand
    // (14,73) in the 325×170 artwork reaches the glass on the mounted post.
    const reach=Math.sin(Math.PI*clamp(progress,0,1))**2;
    return {x:a.x+(b.x-a.x)*u+(wickAt.x+31-14*111/325-middle.x)*reach,
      y:a.y+(b.y-a.y)*u+(wickAt.y+55-73*58/170-middle.y)*reach,
      alpha:clamp(Math.min(progress,1-progress)*8,.08,.72)};
  }
  function culvertVisible(p,margin){
    const q=screen(p);
    return q.x>=margin&&q.x<=view.clientWidth-margin&&q.y>=margin&&q.y<=view.clientHeight-margin;
  }
  function paintCulvert(now,dt){
    const wick=layout.receiverLights?.lamp;
    if(!wick)return null;
    const source=point(...wick.at),water=point(...wick.reflection);
    if(scene.dataset.culvertArt!==culvert.artStatus)scene.dataset.culvertArt=culvert.artStatus;
    const pose=culvertPose(wick,culvert.shown/2400);
    // Empty cache, a failed sprite, speech, or an offscreen camera can
    // never spend the beat. Count only frames the player can actually see.
    const clearView=culvert.artStatus==='ready'&&speech.hidden&&culvertVisible(source,12)&&
      culvertVisible({x:pose.x,y:pose.y-28},16);
    if(culvert.state==='lit'&&!streetLamps?.passing&&clearView&&culvert.walking&&culvert.walk>22&&dist(hero,source)<70)culvert.state='passing';
    let visible=culvert.state==='passing'&&clearView;
    if(visible&&culvert.shown>=2400){
      culvert.state=chapter.saveLamp('east-culvert','out')?'snuffed':'lit';
      streetLamps?.rest();culvert.shown=0;culvert.walk=0;visible=false;updateTargets();
    }
    const gain=culvert.state==='snuffed'?0:culvert.state==='passing'?1-clamp((culvert.shown-1250)/525,0,1):
      culvert.state==='relit'&&!reduced.matches?clamp((now-culvert.since)/370,0,1):1;
    if(gain>0){
      for(const poly of wick.water)paintReceiver(water,poly,32,.16,'214,147,65',gain*gain,2.4);
      for(const poly of wick.spill)paintReceiver(source,poly,wick.reach,.42,'230,147,67',gain,1.9);
      for(const poly of wick.faces)paintReceiver(source,poly,23,.94,'255,174,79',gain);
    }
    const value=culvert.state;
    if(scene.dataset.culvertLamp!==value)scene.dataset.culvertLamp=value;
    return visible?{...pose,dt}:null;
  }
  function drawCulvertShade(p){
    ctx.save();ctx.globalAlpha=p.alpha;ctx.drawImage(culvert.shade,p.x-31,p.y-55,111,58);ctx.restore();
    // Update only after compositing the real decoded silhouette.
    culvert.shown+=p.dt*1000;
    if(!scene.dataset.culvertShade)scene.dataset.culvertShade='visible';
  }
  // Fine, torch-lit bark sits on the facade, behind every world actor.
  // This is a visual beat only: no obstacle, interaction, or save flag.
  const shutterRoots=[
    {x:18.1,y:68.0,flip:1,scale:.82},
    {x:36.4,y:65.6,flip:-1,scale:1},
    {x:73.2,y:69.0,flip:1,scale:1.04}
  ];
  function streetShadows(h){
    for(const source of [layout.bakeryLantern,layout.wellLight]){
      const light=point(...source),dx=hero.x-light.x,dy=hero.y-light.y,d=Math.hypot(dx,dy);
      const power=clamp(1-d/147,0,1);
      if(!power)continue;
      ctx.save();ctx.translate(hero.x,hero.y+1);ctx.rotate(Math.atan2(dy,dx*.95));
      const reach=h*(.26+.26*power);
      const fade=ctx.createLinearGradient(0,0,reach,0);
      fade.addColorStop(0,'rgba(9,8,7,'+(.35*power)+')');fade.addColorStop(1,'rgba(9,8,7,0)');
      ctx.fillStyle=fade;ctx.beginPath();ctx.ellipse(reach*.36,0,reach*.64,h*.075,0,0,Math.PI*2);ctx.fill();ctx.restore();
    }
  }
  function torchRoots(now,h,side){
    const torch={x:hero.x+h*side,y:hero.y-h*.78};
    for(const mark of shutterRoots){
      const p=point(mark.x,mark.y),tip={x:p.x,y:p.y-37};
      const brightness=clamp((121-Math.min(dist(torch,tip),dist(torch,p)))/79,0,1);
      if(brightness<.018)continue;
      const bend=reduced.matches?0:Math.sin(now*.0018+p.x)*3.2;
      ctx.save();ctx.translate(p.x,p.y);ctx.scale(mark.flip*mark.scale,mark.scale);
      ctx.globalAlpha=brightness*.91;ctx.lineCap='round';ctx.lineJoin='round';
      const root=()=>{
        ctx.beginPath();ctx.moveTo(-26,12);ctx.bezierCurveTo(-8,4,0,1,7,-13);
        ctx.bezierCurveTo(14,-28,3,-33,23+bend,-55);
        ctx.moveTo(6,-11);ctx.bezierCurveTo(19,-12,23,-23,34+bend*.7,-23);
        ctx.moveTo(10,-27);ctx.bezierCurveTo(1,-29,-5,-42,-1+bend,-49);
        ctx.moveTo(-9,6);ctx.quadraticCurveTo(-11,-1,-19,-5);
      };
      root();ctx.strokeStyle='#151112';ctx.lineWidth=5.1;ctx.stroke();
      ctx.translate(-.65,-.75);root();ctx.strokeStyle='#76624d';ctx.lineWidth=1.25;ctx.stroke();
      // Hair roots catch torchlight unevenly; keep the silhouette low contrast.
      ctx.strokeStyle='#695443';ctx.lineWidth=.72;
      ctx.beginPath();ctx.moveTo(-16,7);ctx.quadraticCurveTo(-20,1,-29,1);
      ctx.moveTo(-4,2);ctx.quadraticCurveTo(8,3,15,-3);
      ctx.moveTo(11,-22);ctx.quadraticCurveTo(20,-19,24,-15);
      ctx.moveTo(17,-44);ctx.quadraticCurveTo(23,-41,29+bend,-43);
      ctx.moveTo(-3,-34);ctx.quadraticCurveTo(-8,-35,-11,-41);ctx.stroke();
      ctx.restore();
    }
  }
  function atmosphere(now){
    const t=reduced.matches?0.76:(Math.max(0,now-entryClock)%8200)/8200;
    if(room==='street'){
      if(layout.receiverLights)return;
      const at=point(...layout.lamp);
      if(!story.eastBakeryLit){
        const travelling=Math.min(t/.72,1);
        pulse(reduced.matches?.72:travelling);
        const dim=reduced.matches?.79:.49+.50*clamp((t-.46)*4,0,1)*clamp((1-t)*9,0,1);
        if(layout.window){
          ctx.save();ctx.beginPath();layout.window.map(pair=>point(...pair)).forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));
          ctx.closePath();ctx.fillStyle='rgba(8,15,17,'+dim*.92+')';ctx.fill();ctx.restore();
        }
        glow(at.x,at.y,44,'246,174,75',.48*(1-dim));
      }else glow(at.x,at.y,81,'255,166,63',.70);
      // The well cannot lift the dark over the village.
      const gate=point(...layout.gateSill);
      if(dist(hero,gate)<190)glow(gate.x,gate.y,24,'216,119,53',reduced.matches?.22:.18+.07*Math.sin(now*.003));
      if(story.eastGrateRaised&&layout.wellLight){
        const p=point(...layout.wellLight);glow(p.x,p.y,51,'221,183,103',.4);
      }
    }else if(room==='bakery'){
      const at=point(...layout.lamp),flicker=reduced.matches?1:.94+.06*Math.sin(now*.012);
      if(!story.eastBakeryLit){
        // The small flame keeps its colour as the pool it casts shrinks.
        // On a still frame the room remains cold and the root shines.
        const reach=reduced.matches?39:28+122*(1-t)*(1-t);
        glow(at.x,at.y,reach,'237,147,72',.43);
      }
      glow(at.x,at.y,story.eastBakeryLit?177:22,'255,146,52',(story.eastBakeryLit?.85:.58)*flicker);
      if(!story.eastBakeryLit)pulse(t);
    }else if(room==='well'){
      wellRig(now);if(!story.eastBellHeard)return;
      const at=point(...layout.lip);glow(at.x,at.y,story.eastGrateRaised?54:24,'246,176,77',.23);
      if(t<.42||reduced.matches){ctx.save();ctx.strokeStyle='rgba(220,192,132,.48)';ctx.lineWidth=1.5;ctx.beginPath();
        ctx.ellipse(at.x,at.y,reduced.matches?22:8+t*80,reduced.matches?6:2+t*18,0,0,2*Math.PI);ctx.stroke();ctx.restore();}
    }else if(room==='depth'){
      const at=point(...layout.lamp);
      glow(at.x,at.y,story.eastSunriseFreed?57:55,'255,172,54',story.eastSunriseFreed?.43:.51);
      sluiceRun(now);
      pulse(reduced.matches?.74:t);
    }
  }
  function drawActor(){
    if(actor)actor.lip=null;
    if(!actor?.art?.naturalWidth)return;
    const art=actor.art,h=layout.npc.height,w=h*art.naturalWidth/art.naturalHeight;
    const walking=dist(actor,actor.goal)>1;
    const rise=walking&&!reduced.matches?Math.abs(Math.sin(actor.distance*.09))*2:0;
    const shadowed=layout.npc.id==='nera'&&!story.eastNera?.met;
    if(shadowed&&dist(actor,hero)>160)return;
    window.WillowmereAppearance.floorContact(ctx,actor.x,actor.y,w*.36,.16,.28);
    ctx.save();ctx.translate(actor.x,actor.y);
    if(shadowed)ctx.filter='brightness(.27)';
    else{
      // The speaker pulls back from the remembered doorway, keeping both feet planted.
      const since=performance.now()-(actor.startledAt??-Infinity);
      if(since<800&&!reduced.matches)ctx.rotate(Math.sin(since/800*Math.PI)*.07);
    }
    ctx.drawImage(art,-w/2,-h-rise,w,h);
    const lip=lips[layout.npc.id];
    if(lip&&actor===speaker){
      // Project through the very same camera, scale, bob and recoil as the paint.
      actor.lip=ctx.getTransform().transformPoint({
        x:w*(lip[0]/art.naturalWidth-.5),y:h*(lip[1]/art.naturalHeight-1)-rise
      });
    }
    ctx.restore();
  }
  function showFurniture(id){
    hush();
    const place={platform:'dogBed',shelf:'woodShelf',bench:'woodBench'}[id];
    const target=targets.find(t=>t.id===place);
    if(target){
      furnitureFlash={id,until:performance.now()+1200};
      go(target,null);
    }else if(place&&room==='orenHome'){
      const door=targets.find(t=>t.id==='wellRoom');
      go(door,()=>moveToRoom('well',null,id));
    }
  }
  function drawProp(prop){
    const art=prop.art;
    if(!art.naturalWidth)return;
    const h=prop.width*art.naturalHeight/art.naturalWidth;
    let raise=0;
    if(prop.platform?.naturalWidth){
      const base=prop.platform,w=prop.width*1.10,bh=w*base.naturalHeight/base.naturalWidth;
      ctx.drawImage(base,prop.x-w/2,prop.y-bh,w,bh);
      raise=bh*.59;
    }
    const now=performance.now(), flash=furnitureFlash&&furnitureFlash.until>now&&!reduced.matches&&
      (furnitureFlash.id===prop.when||(furnitureFlash.id==='platform'&&raise));
    if(flash)ctx.filter='brightness('+ (1+.27*(furnitureFlash.until-now)/1200) +')';
    ctx.drawImage(art,prop.x-prop.width/2,prop.y-h-raise,prop.width,h);
    if(flash)ctx.filter='none';
  }
  function showPipGrate(){
    if(room!=='street'||!layout.pipGrate||!dog?.watch)return;
    if(!dog.nearby)attendGrate();
    const inspection=window.WillowmerePipGrate.open(background,dog.iron,reduced.matches);
    const guide=chapter.wellGuidance('street');
    const text=guide.target==='publicWell'&&!story.eastWaterRestored&&errands[errandIndex]?.quest!=='compass'?
      'Pip noses the root. Check the Well workroom.':
      'Pip watches the daylight slip beneath his paws.';
    speak(text,null,[],null,{controls:inspection.canvas,speaker:'drain'});
    pipInspection=inspection;
  }
  function drawDog(now,g=ctx){
    if(!dog.art.naturalWidth)return;
    const h=heroHeight()*(dog.watch||dog.home ? .45 : .33),w=h*224/172;
    const frame=!reduced.matches&&now-dog.walked<180?Math.floor(dog.pace/9)%2:0;
    window.WillowmereAppearance.floorContact(g,dog.x,dog.y,w*.38,.15,.25);
    g.save();g.translate(dog.x,dog.y);g.scale(dog.facing,1);
    const growling=dog.watch&&now-dog.growledAt<1750;
    if(dog.watch)g.transform(1,0,growling&&!reduced.matches?-.14:-.08,1,0,0);
    g.drawImage(dog.art,frame*224,0,224,172,-w/2,-h,w,h);g.restore();

  }
  function captureCanalForeground(actors){
    if(!canalForeground.length)return [];
    const lit=[],scale=camera.scale*dpr;
    let loaded=0;
    for(const f of canalForeground){
      if(!f.art.naturalWidth)continue;
      loaded++;
      if(!actors.some(([p,hw,h])=>p.y<=f.y && p.x+hw>=f.left&&p.x-hw<=f.left+f.w&&
        p.y>=f.top&&p.y-h<=f.top+f.h))continue;
      const x=(f.left-camera.left)*scale,y=(f.top-camera.top)*scale;
      const w=f.w*scale,h=f.h*scale;
      const left=Math.max(0,Math.floor(x)),top=Math.max(0,Math.floor(y));
      const pw=Math.min(scene.width,Math.ceil(x+w))-left,ph=Math.min(scene.height,Math.ceil(y+h))-top;
      if(pw<=0||ph<=0)continue;
      const plate=f.plate;
      if(plate.width!==pw||plate.height!==ph){plate.width=pw;plate.height=ph;}
      const g=plate.getContext('2d');
      g.clearRect(0,0,pw,ph);
      // Start from the independent transparent rail artwork. Transfer the
      // current amber/torch grade only inside that alpha before any actor
      // draws. No road or full-room rectangle ever returns above a figure.
      g.globalCompositeOperation='source-over';g.drawImage(f.art,x-left,y-top,w,h);
      g.globalCompositeOperation='source-in';g.drawImage(scene,left,top,pw,ph,0,0,pw,ph);
      f.screenX=left;f.screenY=top;
      lit.push(f);
    }
    const ids=lit.map(p=>p.id).join(' ');
    if(scene.dataset.foreground!==ids)scene.dataset.foreground=ids;
    if(scene.dataset.foregroundReady!==String(loaded))scene.dataset.foregroundReady=String(loaded);
    return lit;
  }
  // Resolve a sloping wall or fence at the traveler's horizontal position.
  function contactHeight(piece,x){
    const line=piece.contact;
    for(let i=1;i<line.length;i++){
      const [a,b]=line[i-1],[c,d]=line[i];
      if(x<=c)return c===a?d:b+(d-b)*clamp((x-a)/(c-a),0,1);
    }
    return line[line.length-1][1];
  }
  // Composite on a small world-space sprite surface. Source-atop copies only
  // genuine paint from the independent cutouts into covered actor pixels.
  // Both the visible boots and the foreground then receive the street light.
  const traveler=document.createElement('canvas'),ink=traveler.getContext('2d');
  function laneTraveler(person,h,draw){
    const scale=dpr*camera.scale;
    const left=Math.floor((person.x-h)*scale),top=Math.floor((person.y-1.3*h)*scale);
    const w=Math.ceil(2*h*scale)+2,tall=Math.ceil(1.4*h*scale)+2;
    if(traveler.width<w)traveler.width=w;
    if(traveler.height<tall)traveler.height=tall;
    ink.setTransform(1,0,0,1,0,0);ink.clearRect(0,0,w,tall);
    ink.setTransform(scale,0,0,scale,-left,-top);
    draw(ink);
    ink.globalCompositeOperation='source-atop';
    for(const p of buildingPieces){
      if(!p.art.naturalWidth || p.x>=person.x+h || p.x+p.w<=person.x-h ||
         p.y>=person.y+h*.1 || p.y+p.h<=person.y-h*1.3)continue;
      const depth=contactHeight(p,person.x)-person.y;
      if(depth<0)continue;
      if(p.id==='brina-lane-bakery-wall'&&bakeryDoor&&story.eastBakeryLit){
        // Reveal the current doorway beneath covered actor pixels.
        ink.globalCompositeOperation='destination-out';
      }else if(p.transition){
        // Remove covered actor pixels to reveal the original lit scene under
        // the rake or between the leaves. Ease the last contact at the base.
        const t=Math.min(1,depth/p.transition);
        ink.globalAlpha=t*t*(3-2*t);
        ink.globalCompositeOperation='destination-out';
      }
      ink.drawImage(p.art,p.x,p.y,p.w,p.h);
      ink.globalAlpha=1;ink.globalCompositeOperation='source-atop';
    }
    districtDepth.erase(ink,districtDepth.overlap(person,h*1.3,h));
    // The bridge lantern and chimney retain their original foot planes.
    for(const f of canalForeground){
      if(f.art.naturalWidth&&person.y<=f.y&&person.x+h>f.left&&person.x-h<f.left+f.w&&
         person.y>=f.top&&person.y-h<=f.top+f.h)ink.drawImage(f.art,f.left,f.top,f.w,f.h);
    }
    ink.globalCompositeOperation='source-over';
    ctx.drawImage(traveler,0,0,w,tall,left/scale,top/scale,w/scale,tall/scale);
  }
  function paint(now,dt){
    // Objectives, errands and footer actions can wrap independently of a
    // window resize. Don't stretch the paint away from its DOM hit targets.
    dpr=resizing();
    ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle='#131918';ctx.fillRect(0,0,view.clientWidth,view.clientHeight);
    if(!ready)return;
    followCamera();ctx.scale(camera.scale,camera.scale);ctx.translate(-camera.left,-camera.top);
    if(room==='lampBend')lower.draw(ctx,story,hero,now,reduced.matches,glow);
    else ctx.drawImage(background,0,0,width,height);
    if(room==='street'&&layout.receiverLights){streetReceiverLight(now);cottageDoor(now);}
    let lampShade=null;
    if(room==='street'&&streetLamps){
      const bounds={left:camera.left,top:camera.top,right:camera.left+view.clientWidth/camera.scale,bottom:camera.top+view.clientHeight/camera.scale};
      streetLamps.groundPass(ctx,bounds);
      const authoredPass=culvert.state==='passing'||(culvert.state==='lit'&&culvert.walking&&culvert.walk>10&&dist(hero,point(...layout.receiverLights.lamp.at))<70);
      lampShade=streetLamps.tick(hero,streetStride,dt,bounds,free()&&speech.hidden&&!authoredPass);
    }
    // Flat traces, the shutters and wall fixtures take the room's existing light.
    for(const prop of paintedProps)if(!prop.solid)drawProp(prop);
    const h=heroHeight(),row=hero.face==='up'?2:hero.face==='down'?0:1;
    const side={left:-.22,right:.22,up:.18,down:-.16}[hero.face];
    // The cottage lane ends at the public well. Farther east the culvert
    // retains its own lantern, shade animation and light-receiver order.
    const lane=buildingPieces.length && hero.x<width*layout.places.publicWell[0]/100;
    if(lane&&lampShade&&lampShade.y<hero.y)streetLamps.drawShade(ctx,lampShade);
    if(lane){
      for(const person of [hero,dog].filter(Boolean).sort((a,b)=>a.y-b.y)){
        if(person===dog)laneTraveler(dog,h*.45,g=>drawDog(now,g));
        else laneTraveler(hero,h,g=>window.WillowmereAppearance.draw(g,{...hero,frame:window.WillowmereAppearance.walkFrame(hero,h),row,height:h,fallback,grounded:true,laneFooting:true}));
      }
    }
    if(room==='orenHome'){
      const fire=point(...layout.hearth);
      glow(fire.x,fire.y,38,'251,145,67',reduced.matches?.13:.13+.015*Math.sin(now*.006));
    }else if(room!=='lampBend'&&room!=='lampHouse'){
      nightLight(now,h,side);atmosphere(now);
    }
    bend.trace(ctx,room,story,now,reduced.matches,glow,width,height);
    if(room==='street'&&!layout.receiverLights){torchRoots(now,h,side);streetShadows(h);}
    const passing=room==='street'&&paintCulvert(now,dt);
    if(!passing&&scene.dataset.culvertShade)delete scene.dataset.culvertShade;
    const bodies=[[hero,h*.50,h]];
    if(actor)bodies.push([actor,h*.6,h*1.35]);
    if(dog)bodies.push([dog,h*.3,h*.4]);
    if(passing)bodies.push([passing,82,55]);
    const front=captureCanalForeground(bodies);
    const order=passing||front.length||lampShade?[...figures,...front,...(passing?[passing]:[]),...(lampShade&&(!lane||lampShade.y>=hero.y)?[lampShade]:[])]:figures;
    order.sort((a,b)=>a.y-b.y);
    for(const figure of order){
      if(lane&&(figure===hero||figure===dog))continue;
      if(figure===lampShade){streetLamps.drawShade(ctx,lampShade);continue;}
      if(figure===passing){drawCulvertShade(passing);continue;}
      if(figure.plate){
        ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.drawImage(figure.plate,figure.screenX,figure.screenY);ctx.restore();continue;
      }
      if(room==='street' && (figure===hero || figure===dog)){
        if(figure===dog)laneTraveler(dog,h*.45,g=>drawDog(now,g));
        else laneTraveler(hero,h,g=>window.WillowmereAppearance.draw(g,{...hero,frame:window.WillowmereAppearance.walkFrame(hero,h),row,height:h,fallback,grounded:true,laneFooting:true}));
      }else if(figure===actor)drawActor();
      else if(figure===dog)drawDog(now);
      else if(figure===hero)window.WillowmereAppearance.draw(ctx,{...hero,frame:window.WillowmereAppearance.walkFrame(hero,h),row,height:h,fallback,grounded:true});
      else{
        window.WillowmereAppearance.floorContact(ctx,figure.x,figure.y-3,figure.width*.43,.18,.23);
        drawProp(figure);
      }
    }
    if(room==='lampBend')lower.front(ctx,hero);
    if(room==='street')streetLamps?.drawCue(ctx);
    if(dog?.watch&&speech.hidden&&now-dog.growledAt<1750){
      const x=dog.x-h*.37,y=dog.y-h*.51;
      ctx.save();ctx.font='bold 13px Georgia,serif';ctx.lineWidth=3;
      ctx.strokeStyle='#20231f';ctx.fillStyle='#f0dfbc';
      ctx.strokeText('Rrr…',x,y);ctx.fillText('Rrr…',x,y);ctx.restore();
    }
    scene.dataset.hero=[hero.x.toFixed(1),hero.y.toFixed(1)].join(',');
    if(pipInspection){
      if(!pipInspection.canvas.isConnected)pipInspection=null;
      else if(streetStride>0)hush();
      else pipInspection.draw(now);
    }
    updatePrompts();if(!speech.hidden)positionSpeech();
  }
  function loop(now){
    const dt=Math.min(.05,(now-last)/1000||0);last=now;
    if(controlsAvailable()){
      step(dt);if(!paused)paint(now,dt);
    }
    requestAnimationFrame(loop);
  }
  chapter=window.WillowmereEastChapter.bind({moveToRoom,speak,hush,refresh,suspend,showFurniture,showPipGrate,
    reunitedPip(){orenReveal=true;}
  });
  const saved=chapter.location();
  if(!saved||!chapter.active()){location.replace('/village-2d/');return;}
  window.WillowmereEastHUD.bind({beforeOpen(){
    if(!controlsAvailable()||!chapter.active())return false;
    stop();hush();
    // Never switch slot while this room still has uncommitted position.
    if(dirty&&ready&&!chapter.remember(room,hero.x,hero.y,layout?.checkpointVersion))return false;
    dirty=false;
    return true;
  }});
  joystick=window.WillowmereIndoorJoystick.attach(byId('east-stick'),(x,y)=>{if(x||y){route=[];destination=null;}});
  const objective=byId('east-objective');
  function walkObjective(){
    if(!free()||!objective.hasAttribute('data-walk'))return;
    const target=targets.find(t=>t.id===focus);
    if(target&&label(target.id))go(target,target.id);
  }
  objective.addEventListener('click',walkObjective);
  objective.addEventListener('keydown',e=>{
    if(e.key==='Enter'||e.key===' '){e.stopPropagation();e.preventDefault();walkObjective();}
  });
  byId('night-journal').onclick=()=>{
    if(free()){hush();stop();persist();window.WillowmereNightView.journal(chapter.read(),room,chapter.guidance(room));}
  };
  track.addEventListener('click',()=>{
    const target=targets.find(t=>t.id===errands[errandIndex]?.target);
    if(free()&&target&&label(target.id))go(target,target.id);
  });
  switchQuest.addEventListener('click',()=>{
    if(!errands.length)return;
    const next=(errandIndex+1)%errands.length, quest=errands[next].quest;
    if((quest==='dog'||quest==='compass')&&!chapter.selectSearch(quest))return;
    errandIndex=next;showErrand();updateTargets();
  });
  interact.addEventListener('click',()=>{if(free()&&near)use(near.id);});
  // Leaving uses the current room, not its painting or projected walk targets.
  byId('east-leave').addEventListener('click',()=>{if(controlsAvailable())leave();});
  byId('east-hush').addEventListener('click',hush);
  closeup.addEventListener('cancel',e=>{e.preventDefault();hush();});
  addEventListener('keydown',e=>{
    if(!free()||e.altKey||e.ctrlKey||e.metaKey)return;
    if(keys[e.key]){e.preventDefault();held.add(e.key);route=[];destination=null;}
    if(e.key==='Escape'){hush();stop();}
    if((e.key==='Enter'||e.key===' ')&&!e.target.closest?.('button')&&near){e.preventDefault();use(near.id);}
  });
  addEventListener('keyup',e=>held.delete(e.key));
  addEventListener('pagehide',persist);
  addEventListener('blur',()=>{stop();persist();});
  document.addEventListener('visibilitychange',()=>{if(document.hidden){stop();persist();}});
  document.addEventListener('focusin',()=>{if(document.querySelector('dialog[open]'))stop();});
  addEventListener('resize',resize);
  let pointer=null;
  scene.addEventListener('pointerdown',e=>{if(free())pointer={id:e.pointerId,x:e.clientX,y:e.clientY};});
  scene.addEventListener('pointercancel',()=>pointer=null);
  scene.addEventListener('pointerup',e=>{
    if(!pointer||pointer.id!==e.pointerId||!free())return;
    const start=pointer;pointer=null;if(Math.hypot(e.clientX-start.x,e.clientY-start.y)>14)return;
    const rect=scene.getBoundingClientRect();
    const at={x:camera.left+(e.clientX-rect.left)/camera.scale,y:camera.top+(e.clientY-rect.top)/camera.scale};
    if(pipInspection){hush();return;}
    if(room==='street'&&streetLamps?.relight(hero,at))return;
    go(streetBounds?streetTap(at):at);
  });
  moveToRoom(saved.room,saved);requestAnimationFrame(loop);
})();
