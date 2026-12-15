import {project,source,cupSpot} from './paint.js?v=toma1';

const speakers={
  help:['Toma',253,657],toma:['Toma',295,611],son:['Ned',699,813],answer:['Toma',397,498],hug:['Ned',609,502],
  rill:['Rill',678,686],mallow:['Mallow',268,619],fenn:['Fenn',686,583],
  king:['King Rusk',473,201],ned:['Ned',688,488]
};

function button(container,label,action){
  const el=document.createElement('button');
  el.type='button';el.textContent=label;
  el.onclick=()=>{
    if(el.isConnected&&!el.disabled)action();
  };
  container.append(el);return el;
}
function place(el,x,y){
  el.style.left=x*100/1024+'%';el.style.top=y*100/1536+'%';
}

export function panel(host,back,move){
  host.innerHTML=
    '<div class="ur-head"><div><strong></strong><span class="ur-goal" role="status"></span></div>'+
      '<button type="button" class="ur-back">Back</button></div>'+
    '<div class="ur-stage">'+
      '<canvas width="768" height="1152"></canvas>'+
      '<div class="ur-pins"></div><div class="ur-bowls"></div>'+
      '<div class="ur-speech" aria-live="polite" hidden><b></b><span></span></div>'+
      '<div class="ur-status" role="status"></div>'+
    '</div>'+
    '<div class="ur-foot">'+
      '<div class="wm-joystick" role="group" aria-label="Walk" tabindex="0">'+
        '<div class="wm-joystick-knob">✦</div><span class="wm-joystick-label">Walk</span></div>'+
      '<div class="ur-controls"><div class="ur-note"></div><div class="ur-eq"></div>'+
        '<div class="ur-buttons"></div></div>'+
    '</div><div class="ur-load" role="status"></div>';
  const get=selector=>host.querySelector(selector);
  const canvas=get('canvas'),stage=get('.ur-stage'),speech=get('.ur-speech');
  const stick=get('.wm-joystick'),keys=window.WillowmereIndoorJoystick.attach(stick,move);
  const pins=get('.ur-pins'),bar=get('.ur-buttons'),bowls=get('.ur-bowls'),loading=get('.ur-load');
  const backBtn=get('.ur-back'),equation=get('.ur-eq'),note=get('.ur-note'),status=get('.ur-status');
  backBtn.onclick=back;
  // Keep the actual village mute control, its listeners and preference.
  const music=document.querySelector('#music-toggle'),placeInHud=document.createComment('music');
  if(music){music.before(placeInHud);backBtn.before(music);}
  let target=null;
  function align(){
    if(!target||speech.hidden)return;
    const {x,y}=target,w=stage.offsetWidth,h=stage.offsetHeight,bw=speech.offsetWidth;
    const left=Math.max(8,Math.min(w-bw-8,x*w-bw/2));
    speech.style.left=left+'px';
    speech.style.top=Math.max(8,y*h-speech.offsetHeight-10)+'px';
    speech.style.setProperty('--tail',Math.max(16,Math.min(bw-16,x*w-left))+'px');
  }
  const resize=new ResizeObserver(align);
  resize.observe(stage);
  function set({id,mode,title,goal,note:line='',eq='',status:caption='',speaker,say,focus,
    backLabel='Back',buttons=[],walk=false,primary=true}){
    host.dataset.mode=mode;host.dataset.room=id;
    get('.ur-head strong').textContent=title;
    get('.ur-goal').textContent=goal;
    canvas.setAttribute('aria-label',title);
    note.textContent=line;status.textContent=caption;
    equation.textContent=eq;equation.toggleAttribute('data-words',String(eq).length>14);
    backBtn.textContent=backLabel;stick.hidden=!walk;
    pins.replaceChildren();bar.replaceChildren();bowls.replaceChildren();loading.replaceChildren();
    speech.hidden=!speaker;
    if(speaker){
      const [name,x,y]=speakers[speaker];
      target=project(id,focus,{x,y});
      get('.ur-speech b').textContent=name;
      get('.ur-speech span').textContent=say;
      align();
    }
    buttons.forEach(([label,action],index)=>{
      const el=button(bar,label,action);
      if(typeof label==='number')el.dataset.number='';
      if(index===0&&primary)el.classList.add('ur-main');
    });
  }
  function map(points,active,select){
    for(const point of points){
      const el=button(pins,'',()=>select(point));
      el.className='ur-pin';el.dataset.site=point.id;
      el.toggleAttribute('data-active',point.id===active);
      const optional=point.id==='mallow'||point.id==='fenn';
      el.toggleAttribute('data-optional',optional);
      el.setAttribute('aria-label',point.label+(optional?' · Optional':''));
      const span=document.createElement('span');span.textContent=point.label;
      el.append(span);
      // Keep the arches open for walking figures and the boat's cord visible.
      if(point.id==='thief')place(el,806,207);
      else if(point.gate&&point.y<715)place(el,point.x,Math.max(98,point.y-251));
      else place(el,point.x,point.y+(point.gate?0:48));
    }
  }
  function cups(q,select){
    for(let slot=0;slot<5;slot++){
      const {x,y}=cupSpot(slot),placed=!!q.cups?.includes(slot);
      const el=button(bowls,'',()=>select(slot));
      el.className='ur-bowl';el.setAttribute('aria-pressed',String(placed));
      el.setAttribute('aria-label','Bowl '+(slot+1));
      el.disabled=placed;
      const img=new Image();img.alt='';img.src=source('bowl');el.append(img);
      place(el,x,y);
    }
  }
  function block(message,buttons=[]){
    loading.textContent=message;
    buttons.forEach(([text,action])=>button(loading,text,action));
  }
  return {canvas,keys,set,map,cups,block,notice:text=>{note.textContent=text;},
    stop(){resize.disconnect();keys.reset();if(music)placeInHud.replaceWith(music);}};
}
