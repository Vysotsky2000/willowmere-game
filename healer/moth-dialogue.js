/* Local story responses. Only topic counters and a riddle index live for
 * this conversation. Questions are classified, discarded, and never echoed. */
(function(root){
 'use strict';
 const limit=120;
 const main=Object.freeze(['Where are the shadows?','Is Alden safe?']);
 const riddlePrompt='Tell me a riddle';
 const play=Object.freeze(['Offer an imaginary fish','Can you meow?','Tell me a joke','Can I pet you?','Are you really Moth?']);
 const prompts=Object.freeze([...main,riddlePrompt,...play.slice(0,2)]);
 const voices=(shadow,cat)=>'Shadow: “'+shadow+'”\nMoth: “'+cat+'”';
 const riddles=[
  {id:'bell',question:'What has a tongue, wears a little coat of brass, and rings when I run?',hint:'It used to hang from my collar.',patterns:/^(?:a |the |your |moth's )?bell$|\bbrass bell\b/,options:['A bell','A spoon'],win:voices('It has no business making so much noise.','Exactly. It announces me.')},
  {id:'whiskers',question:'What grows on my face and tells me whether I can squeeze into a box?',hint:'I have some on both sides of my nose.',patterns:/^(?:(?:your|the|moth's|cat) )?whiskers?$/,options:['Whiskers','Paws'],win:voices('His measurements are not always correct.','The boxes are the wrong size.')},
  {id:'candle',question:'I stand taller when I’m new, and grow shorter while I light a room. What am I?',hint:'Alden melts wax to make me.',patterns:/^(?:a |the |wax )?candle$/,options:['A broom','A candle'],win:voices('It works so hard just to disappear.','And the best part is that it makes a warm place to sit.')},
  {id:'comb',question:'I have teeth in a row, but I can’t bite. I pull knots out of fur. What am I?',hint:'Alden keeps one in his grooming drawer.',patterns:/^(?:a |the |your )?comb$/,options:['A comb','A button'],win:voices('Unpleasant rows of little teeth.','Yes. Do not try it on my tail.')},
  {id:'footprints',question:'The more steps you take in fresh mud, the more of me you leave behind. What am I?',hint:'Look down behind you after a walk.',patterns:/^(?:(?:your|my|the) )?(?:pawprints|footprints|tracks)$/,options:['Buttons','Footprints'],win:voices('Even the quietest visitor leaves a trail.','Not me. I walk where the mud isn’t.')}
 ];
 const lines={
  alden:[voices('He is behind the boards. I can hear his heart.','Please hurry. He’s my person.'),voices('He is still behind the boards.','He always saves me the warm chair. I’d like him back.')],
  identity:[voices('I know his name. That is not the same as being him.','Then why do you answer when he shakes the dinner tin?'),voices('We share a body. Its name is Moth.','We do not share the sunny end of the blanket.')],
  fish:[voices('We hunger for the light of dying stars.','Fish. You mean fish.'),voices('I accept this offering.','That was imaginary. Your half can be imaginary too.')],
  meow:[voices('I could speak in thunder.','Mrrp.'),voices('Behold my ancient voice: mraaaow.','Not bad. Needs more squeak.')],
  joke:[voices('What do you call a ghost who can’t scare a cat?','Furniture.'),voices('Nothing escapes my notice.','Then where did I hide the second sock?')],
  pet:[voices('No mortal hand shall touch me.','Behind the left ear, please.'),voices('This is a temporary truce.','You may continue scratching.')],
  gentle:['Moth sits a little nearer. “We can keep it quiet. You don’t have to be brave all at once.”','Moth tucks his paws underneath himself. The shadow sits down too. “Look, we’re both just loafing.”'],
  dawn:[voices('I remember windows being warm.','Best place for a nap. I miss it.'),voices('Dawn is a faint and foolish hope.','So is opening a pantry. I still try every morning.')],
  greeting:[voices('Enter, little wanderer.','That means hello.'),voices('You have our undivided attention.','Except for one bit of string.')],
  unknown:[voices('Your words have slipped through a crack in the world.','Try Alden, shadows, or fish. I know all three.'),voices('A riddle, surely.','If it’s about a mouse, I didn’t see anything.'),voices('Say it in words an ancient thing can understand.','He means words a cat can understand.')]
 };
 function normalize(input){return String(input??'').slice(0,limit).trim().toLowerCase().replace(/[’‘]/g,"'");}
 function classify(m){
  if(/\b(?:less scary|too scary|don't scare|do not scare|i am scared|i'm scared|not so scary|be gentle)\b/.test(m))return 'gentle';
  if(/\b(?:alden|healer|barricade|boards|door)\b/.test(m))return 'alden';
  if(/\b(?:shadow\w*|sisters?|bed|table|corner)\b/.test(m)||/\bwhere\b.*\bhide\b|\b(?:clue|hint)\b/.test(m))return 'shadow';
  if(/\b(?:riddle|quiz|puzzle|guessing game)\b/.test(m))return 'riddle';
  if(/\b(?:fish|tuna|salmon|milk|food|treat\w*)\b/.test(m))return 'fish';
  if(/\b(?:meow\w*|mew\w*|mrrp|miaow\w*)\b/.test(m))return 'meow';
  if(/\b(?:joke\w*|funny|laugh)\b/.test(m))return 'joke';
  if(/\b(?:pet|scratch|stroke|purr|pat)\b/.test(m))return 'pet';
  if(/\b(?:help|save|free|fight|hurt|rescue|afraid|scared|okay)\b/.test(m))return 'help';
  if(/\b(?:dark|night|sun|dawn|morning|light|lantern)\b/.test(m))return 'dawn';
  if(/\b(?:moth|cat|name|who|really|possess\w*|real)\b/.test(m))return 'identity';
  if(/\b(?:hello|hi|hey|friend|goodbye|bye)\b/.test(m))return 'greeting';
  return 'unknown';
 }
 function line(topic,shades,index){
  const last=(shades&7)===7,alt=index%2===1;
  if(topic==='shadow'){
   if(last)return alt?voices('The other shadows are gone. Mine remains.','Look behind me, not at my whiskers.'):voices('Look at my shadow. It is the only one still standing.','Please. It’s the shadow you have to fight.');
   const hiding=[[1,'beneath the sickbed'],[2,'under the treatment table'],[4,'in the dark corner']].filter(([bit])=>!(shades&bit)).map(([,spot])=>spot);
   const spots=hiding.length===1?hiding[0]:hiding.slice(0,-1).join(', ')+' and '+hiding.at(-1);
   return alt?voices('The others are '+spots+'.','Mind the floorboards. They like to tattle.'):voices('Listen '+spots+'.','Quiet feet. Like mine.');
  }
  if(topic==='help')return last?voices('Only I remain.','It’s the shadow you have to fight. Not me.'):
    voices('Find the others first. Then come back for me.','I’ll be here. I’ve claimed this floorboard.');
  const choices=lines[topic]||lines.unknown;
  return choices[index%choices.length];
 }
 function createSession(solved=[]){
  const seen=Object.create(null),visited=new Set(Array.isArray(solved)?solved:[]);
  let pending=null,next=0,playAt=0;
  const suggested=()=>pending===null?[...main,riddlePrompt,play[playAt%play.length],play[(playAt+1)%play.length]]:
    [...main,...riddles[pending].options,'Riddle hint'];
  function ask(input,shades=0){
   const message=normalize(input);if(!message)return null;
   const topic=classify(message);
   let text,riddleSolved=null,wrongRiddle=false;
   if(pending!==null&&/\b(?:hint|clue)\b/.test(message)&&!(/\b(?:shadow|alden|healer)\b/.test(message))){
    text='Moth: “'+riddles[pending].hint+'”';
   }else if(topic==='riddle'){
    if(pending===null){
     const fresh=riddles.findIndex(r=>!visited.has(r.id));
     pending=fresh<0?next:fresh;next=(pending+1)%riddles.length;
    }
    text='Moth: “'+riddles[pending].question+'”';
   }else if(pending!==null&&(riddles[pending].patterns.test(message.replace(/[.!?]+$/,''))||
           topic==='unknown'||/^i guess\b|^my answer\b/.test(message))){
    const riddle=riddles[pending],guess=message.replace(/^(?:i guess(?: it's)?|my answer is|it's|it is)\s+/,'').replace(/[.!?]+$/,'');
    if(riddle.patterns.test(guess)){
     text=riddle.win;riddleSolved=riddle.id;visited.add(riddle.id);pending=null;playAt=(playAt+1)%play.length;
    }else if(guess.split(/\s+/).length<=4&&!/[<>@]/.test(guess)){
     text='Moth shakes his head. “Not quite. Try again, or ask for a riddle hint.”';
     wrongRiddle=riddle.options.some(option=>normalize(option)===message);
    }
   }
   if(!text){
    const visit=seen[topic]??0;
    seen[topic]=visit+1;text=line(topic,shades,visit);
    if(pending===null&&play.includes(input)&&!main.includes(input))playAt=(playAt+1)%play.length;
   }
   return {text,prompts:suggested(),riddleSolved,wrongRiddle};
  }
  return Object.freeze({ask,prompts:suggested});
 }
 function dodgeQuestion(random=Math.random){
  const choose=n=>Math.max(0,Math.min(n-1,Math.floor(random()*n)||0));
  const a=2+choose(8),b=2+choose(8),correct=a*b,wrong=[correct-a,correct+b];
  wrong.splice(choose(3),0,correct);
  return Object.freeze({equation:a+' × '+b+' = ?',choices:Object.freeze(wrong),correct});
 }
 const answer=(input,shades=0)=>createSession().ask(input,shades)?.text??null;
 const api=Object.freeze({limit,prompts,answer,createSession,dodgeQuestion});
 if(typeof module==='object'&&module.exports)module.exports=api;
 root.WillowmereMothDialogue=api;
})(typeof globalThis!=='undefined'?globalThis:this);
