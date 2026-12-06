// Mounted only after opening the Dressing Room. Gear actions bubble to the Pack,
// which owns the combat guard, save write, and appearance-change notification.
const artURL=new URL('./art.mjs?v=cold-iron2',import.meta.url);
const retry=new URL(import.meta.url).searchParams.get('retry');
// Retry the small layer catalogue too if it was the failed request.
if(retry)artURL.searchParams.set('retry',retry);
const {portraitArt}=await import(artURL);

const stylesheet=document.createElement('link');
stylesheet.rel='stylesheet';
stylesheet.href=new URL('./room.css',import.meta.url);
document.head.append(stylesheet);

function element(tag,text,className){
  const node=document.createElement(tag);
  if(text)node.textContent=text;
  if(className)node.className=className;
  return node;
}

function action(label,attribute,value){
  const button=element('button',label);
  button.type='button';
  button.dataset[attribute]=value;
  return button;
}

export function show(content,save,inventory,heroName,from){
  const scroll=content.scrollTop;
  const room=element('section','','wm-dressing');
  const bar=element('div','','dress-bar');
  bar.append(action('‹ '+(from==='bag'?'Gear':'Hero'),'wmiTab',from),
    element('span',save.className||'Fighter'));
  const figure=element('figure');
  const frame=element('div','','dress-frame');
  const caption=element('figcaption');
  caption.setAttribute('aria-live','polite');
  const missing=new Set();
  function updateCaption(){
    caption.textContent=Array.from(missing).join(' · ');
    caption.hidden=missing.size===0;
  }
  function addPicture(file,id,box,onError){
    const image=element('img');
    image.alt='';
    image.decoding='async';
    image.dataset.item=id;
    if(box){
      const [x,y,w,h]=box;
      Object.assign(image.style,{left:x+'%',top:y+'%',width:w+'%',height:h+'%'});
    }
    image.addEventListener('error',()=>{
      image.hidden=true;
      onError();
      updateCaption();
    });
    image.src=new URL(file+'.svg',import.meta.url);
    frame.append(image);
  }
  // Long coats fall over shin plates; the weapon hangs over the belt.
  // The strapped shield faces out from the free left forearm, over its glove.
  const depth=['greaves','boots','torso','weapon','helm','ring','gauntlets','shield'];
  const worn=depth.map(slot=>inventory.itemById(inventory.wornId(save,slot))).filter(Boolean);
  frame.setAttribute('role','img');
  const illustrated=[];
  const base=portraitArt.base;
  addPicture(base,'hero',null,()=>{
    frame.classList.add('dress-unavailable');
    frame.append(element('p','Portrait unavailable.'));
    frame.setAttribute('aria-label','Portrait unavailable');
  });
  for(const item of worn){
    if(item.slot==='ring'&&inventory.wornId(save,'gauntlets')==='worn-gauntlets'){
      missing.add(item.name+' — under gauntlet');
      continue;
    }
    const art=portraitArt[item.id];
    if(!art){missing.add(item.name+' — not illustrated');continue;}
    illustrated.push(item.name);
    if(art.file)addPicture(art.file,item.id,art.box,()=>{
      missing.add(item.name+' — art unavailable');
      frame.setAttribute('aria-label',heroName+' · '+illustrated.filter(name=>!missing.has(name+' — art unavailable')).join(', '));
    });
  }
  frame.setAttribute('aria-label',[heroName,...illustrated].join(' · '));
  updateCaption();
  figure.append(frame,caption);
  const wardrobe=element('div','','dress-wardrobe');
  wardrobe.id='dress-wardrobe';
  wardrobe.hidden=true;
  const toggle=action('Change gear','dressToggle','');
  toggle.setAttribute('aria-expanded','false');
  toggle.setAttribute('aria-controls',wardrobe.id);
  toggle.addEventListener('click',()=>{
    wardrobe.hidden=!wardrobe.hidden;
    figure.hidden=!wardrobe.hidden;
    toggle.textContent=wardrobe.hidden?'Change gear':'View portrait';
    toggle.setAttribute('aria-expanded',String(!wardrobe.hidden));
    content.scrollTop=0;
  });
  bar.append(toggle);
  const owned=inventory.ownedGear(save);
  for(const slot of inventory.SLOTS){
    const choices=owned.filter(item=>item.slot===slot.id);
    if(!choices.length)continue;
    const group=element('section');
    group.append(element('h3',slot.name));
    for(const item of choices){
      const row=element('div','','dress-choice');
      row.append(element('span',item.name));
      if(item.equipped){
        row.append(element('small','Worn'));
        if(slot.id!=='torso'&&slot.id!=='weapon')row.append(action('Remove','wmiUnequip',slot.id));
      }else row.append(action('Equip','wmiEquip',item.id));
      group.append(row);
    }
    wardrobe.append(group);
  }
  room.append(bar,figure,wardrobe);
  content.replaceChildren(room);
  content.scrollTop=scroll;
}
