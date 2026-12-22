import {weights} from './quay.js?v=quay1';
import {panel} from '../under-river/panel.js?v=toma1';
import {title,rooms,goal} from './journal.js?v=quay1';

let style;
export function layout(){
  if(style)return style;
  style=new Promise((ok,fail)=>{
    const link=document.createElement('link');
    link.rel='stylesheet';link.href=new URL('./visit.css?v=quay1',import.meta.url).href;
    link.onload=ok;link.onerror=()=>{link.remove();style=null;fail(Error('No chapter layout'));};
    document.head.append(link);
  });
  return style;
}

export function controls(host,back,move){
  const ui=panel(host,back,move);
  const get=selector=>host.querySelector(selector);
  const stage=get('.ur-stage'),speech=get('.ur-speech'),pins=get('.ur-pins'),status=get('.ur-status');
  const letter=document.createElement('article');
  letter.className='rk-letter';letter.hidden=true;letter.setAttribute('aria-label','Ned’s note');
  stage.append(letter);host.classList.add('rk');
  const names={toma:'Toma',hero:'Platon',ferry:'Ferryman',net:'Net mender',ned:'Ned',
    song:'Toma’s voice',voice:'Toma’s voice',rill:'King Rill'};
  let last='';
  function show(s,view){
    const {speaker,say,letter:text,...options}=view;
    ui.set({id:s.id,title:s.id==='cottage'?title:rooms[s.id],goal:goal(s.q,s.id),...options});
    host.dataset.pose=s.pose||'';host.dataset.beat=s.film?.id||'';
    pins.classList.remove('rk-labels');
    letter.hidden=!text;letter.textContent=text||'';
    if(view.weight){
      const hooks=get('.ur-bowls');
      weights.forEach((n,i)=>{
        const el=document.createElement('button');
        el.type='button';el.className='rk-weight';
        el.style.left=(17+22*i)+'%';
        el.setAttribute('aria-pressed',String(!!s.q.weights?.includes(n)));
        el.setAttribute('aria-label','Weight '+n);
        el.textContent=n;
        el.onclick=()=>{if(el.isConnected)view.weight(n);};
        hooks.append(el);
      });
    }
    line(s,speaker,say);
  }
  function line(s,speaker,say){
    s.speaker=speaker;
    speech.hidden=!speaker;
    if(speaker){
      get('.ur-speech b').textContent=speaker==='girl'?(s.known?'Nera':'The girl'):names[speaker];
      get('.ur-speech span').textContent=say;
    }
    last='';
  }
  function anchor(at){
    if(!at||speech.hidden)return;
    const w=stage.offsetWidth,h=stage.offsetHeight,bw=speech.offsetWidth,bh=speech.offsetHeight;
    const x=at.x*w,y=at.y*h;
    const left=Math.max(7,Math.min(w-bw-7,x-bw/2));
    // If a close shot puts the mouth near the upper edge, hang the bubble
    // just below the chin. Never move it into the controls.
    const below=y<bh+14,top=below?Math.max(7,y+39):Math.min(h-bh-8,y-bh-8);
    const key=[left,top,x,bw,below].join(',');
    if(last===key)return;
    last=key;
    speech.toggleAttribute('data-below',below);
    speech.style.left=left+'px';speech.style.top=top+'px';
    speech.style.setProperty('--tail',Math.max(15,Math.min(bw-15,x-left))+'px');
  }
  function map(sites,choose){
    for(const p of sites){
      const el=document.createElement('button');
      el.type='button';el.className='rk-pin';el.dataset.site=p.id;
      el.setAttribute('aria-label',p.label);
      el.style.left='clamp(23px,'+p.x*100/1024+'%,100% - 23px)';
      el.style.top='clamp(23px,'+p.y*100/1536+'%,100% - 23px)';
      const span=document.createElement('span');
      span.textContent=p.label;
      if(p.x<200)span.style.left='0';
      else if(p.x>824)span.style.right='0';
      el.append(span);
      el.onclick=()=>{if(el.isConnected)choose(p.id);};
      pins.append(el);
    }
  }
  function labels(){
    const visible=pins.classList.toggle('rk-labels');
    const toggle=get('.ur-buttons button:last-child');
    toggle.setAttribute('aria-pressed',String(visible));
    toggle.textContent=visible?'Hide names':'Show names';
  }
  function caption(text){
    if(status.textContent!==text)status.textContent=text;
  }
  function heading(text){get('.ur-goal').textContent=text;}
  return {...ui,show,line,anchor,map,labels,caption,heading};
}
