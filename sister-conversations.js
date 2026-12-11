/* The first question after the road encounter. Math and dice use the existing
   skill-check UI. Only the original quest handlers can record evidence. */
(function(root,factory){
  const api=factory(root);
  if(typeof module==='object'&&module.exports)module.exports=api;
  root.WillowmereSisterTalk=api;
})(globalThis,function(root){
  'use strict';
  const label='Have you seen my sister?';
  const picture='/shop/compass-girl-memory-v1.svg';
  const speakers=Object.freeze({
    alden:['Alden','Which girl? I’ve seen a lot of faces at this door.','Tell him about the compass','Try Torren at the Worn Shield. He’d notice sturdy brasswork.','Ask about the healer’s notes','I keep names, not sketches. A compass is the clue you have.'],
    torren:['Torren','Tell me something she carried. I remember things better than faces.','Show him the brass compass','Try Alden at the Healer’s Cottage. Someone may have asked him for help.','Ask what he remembers','Travel clothes and tools tell me more than a face in the dark.'],
    mara:['Mara','A lot of girls sat at these tables before the dark. What was she carrying?','Describe the compass','I don’t know that compass. Alden kept track of people who needed help.','Ask about her guests','I remember the people who stayed. Most travelers never gave me their names.'],
    ilya:['Ilya','A face can slip away. I know how that feels. What do you still remember?','Tell him what the Shade took','I don’t know her. Try Alden. He remembers people even when they can’t help themselves.','Ask how he remembered','I kept going back to one thing I knew. Hold on to that compass.'],
    garrick:['Garrick','I watch roots, not faces. Was she carrying anything I’d notice?','Show him the compass','No, I’d remember that. Ask Torren. Brass catches his eye even in this dark.','Ask about the river path','I see travelers by the river. I can’t swear who they are from here.'],
    nell:['Nell','Who do you mean? I’ve seen plenty of girls pass that window.','Tell her what you remember','I’d ask Mara. People talk more freely once there’s a warm bowl in front of them.','Ask about the window','From up here I only see coats and lanterns. A face is too far away.'],
    librarian:['The Librarian','Do you have a name, or only a story about her?','Describe the memory','I can’t find her in my books without a name. Alden may remember the person, rather than the entry.','Ask about the old register','Water blurred the travelers’ register. I won’t guess at what it said.'],
    alchemist:['The Alchemist','Who do you mean? Many people used to come here for remedies.','Ask about a girl with a compass','I’m not ready to talk about her. Try another question, or come back a little later.','Look at his reaction','He looks toward the herb book, then quickly away.'],
    brina:['Brina','I see a lot of faces at the bread counter. What should I look for?','Tell her about the compass','An object might ring a bell. Start with the Alchemist; he used to see everyone.','Ask about her bakery','Help me set things right here, and I’ll have time to think about who came by.'],
    oren:['Oren','Your sister? Tell me what you remember. Don’t make me guess.','Hold up the compass','Try the Alchemist. He used to know who needed help on this side of the bridge.','Ask him about the well lane','People cut through here for water. All these tracks cross one another.'],
    edra:['Edra','I saw people coming and going. Which one do you mean?','Describe the girl’s compass','The Alchemist may know who crossed over. Ask him before you go looking down dark lanes.','Ask about the gate','When the lamps failed, I could only see as far as the first post.'],
    sella:['Sella','I saw cloaks and boots through my shutter. Can you tell me something more?','Describe what she carried','I don’t know her. Brina saw more travelers from the bakery than I did.','Ask what she could see','Only the road in front of my workshop. I won’t pretend I saw a face.'],
    nera:['Nera','I’m not the one you’re looking for. What did your sister carry?','Show her the compass','I don’t recognize it. Don’t let anyone tell you a stranger is your sister just because they look alike.','Ask what to trust','Trust what someone actually saw, not what the frightened neighbors guessed.'],
    wellNeighbors:['Neighbors at the well','Most people came for water. Which person are you looking for?','Show them the compass','I don’t recognize it. Oren spends more time here than any of us.','Ask who walks past','Travelers fill their bottles here before heading toward the gate.'],
    rowan:['Rowan','I was hiding in the hay. How would I know which girl you mean?','Ask if he saw a compass','I haven’t seen her. Ask Alden. He let people in even when everyone else barred their doors.','Ask about the hayloft','I can see the path between the boards. I can’t see people’s faces.']
  });
  const eligible=s=>!!(!s?.testKit&&s?.story?.compassMemoryTaken===true&&!s.story.memoryThief);
  // An armed replay keeps the story flags so required leads can remain usable.
  function optionalEligible(s,storage=root.localStorage,key=root.WillowmereProfiles?.saveKey()){
    return eligible(s)&&!(key&&root.WillowmereMemorySurprise?.read(storage,key));
  }
  const bonus=s=>Math.floor(((Number(s?.stats?.CHA)||10)-10)/2)+(Number(s?.skills?.Diplomacy)||0);
  const heading=id=>'Charisma · Ask '+speakers[id][0];
  function render(name,line,choices){
    const doc=root.document;
    if(!doc.getElementById('sister-talk-style')){
      const css=doc.createElement('style');css.id='sister-talk-style';
      css.textContent='.sister-talk{box-sizing:border-box;width:min(92vw,400px);max-height:88dvh;overflow:auto;padding:16px;border:1px solid #968056;border-radius:12px;background:#1a231e;color:#ffe9bb;font:16px/1.35 Georgia,serif}.sister-talk::backdrop{background:#090f0dc9}.sister-talk h2{margin:0 0 8px;font-size:23px}.sister-talk p{margin:10px 0}.sister-talk img{display:block;width:min(100%,240px);height:min(24dvh,180px);object-fit:contain;margin:auto}.sister-talk button{display:block;width:100%;margin-top:7px;min-height:44px;padding:7px;border:1px solid #a48d62;border-radius:6px;background:#30382c;color:#fff0c9;font:600 14px/1.2 system-ui;text-align:center}.sister-talk button:first-of-type{background:#665135}.sister-talk button:focus-visible{outline:2px solid #ffe4a0}';
      doc.head.append(css);
    }
    const dialog=doc.createElement('dialog');dialog.className='sister-talk';dialog.setAttribute('aria-label',name);
    const title=doc.createElement('h2');title.textContent=name;dialog.append(title);
    const art=doc.createElement('img');art.src=picture;art.alt='A girl in a green cloak holding a brass compass.';dialog.append(art);
    const text=doc.createElement('p');text.textContent=line;dialog.append(text);
    function exit(callback){
      if(!dialog.isConnected)return;
      dialog.close();dialog.remove();callback?.();
    }
    for(const [text,act] of choices){
      const b=doc.createElement('button');b.type='button';b.textContent=text;b.onclick=()=>exit(act);dialog.append(b);
    }
    dialog.addEventListener('keydown',e=>{if(/^Arrow|^[wasd]$/.test(e.key))e.stopPropagation();});
    dialog.addEventListener('cancel',e=>{e.preventDefault();exit(choices.at(-1)?.[1]);});
    doc.body.append(dialog);dialog.showModal();
  }
  function ask({id,read,close,back,lead}){
    const person=speakers[id];
    const available=lead?eligible:optionalEligible;
    if(!person||!available(read())||!root.WillowmereSkillChallenge)return false;
    const profileKey=root.WillowmereProfiles?.saveKey();
    const current=()=>root.WillowmereProfiles?.saveKey()===profileKey&&available(read());
    const [name,first,approach,fallback,question,detail]=person;
    function help(){if(current())render(name,detail,[['Back',back]]);}
    function inquire(){
      if(!current())return;
      root.WillowmereSkillChallenge.openQuick({
        title:heading(id),description:'Solve one math question, then roll.',skillName:'Charisma',
        skillBonus:bonus(read()),freshDialogSelector:'.sister-talk button',dc:10,labels:['They answer','They hesitate'],
        onComplete:result=>{
          if(!current())return;
          if(result.success&&lead){lead();return;}
          if(result.success){render(name,fallback,[[question,help],['Back',back]]);return;}
          render(name,first,[['Try Charisma again',inquire],['Talk about something else',back]]);
        },
        onCancel:()=>{if(current())prompt();}
      });
    }
    function prompt(){if(current())render(name,first,[[approach+' · Charisma',inquire],['Back',back]]);}
    close?.();prompt();return true;
  }
  return Object.freeze({label,eligible,optionalEligible,speakers,heading,bonus,ask});
});
