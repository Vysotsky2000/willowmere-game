import {calls,goal,knows,rooms} from './journal.js?v=toma1';

// Each beat uses the actor already standing in the room. Cancelling a line
// leaves the player beside that actor with a short, repeatable next step.
export function people({read,show,save,explore,exit,visitRats,knock,tone,challenge,inside,runHome}){
  function speak(speaker,lines,buttons,options={}){
    const q=read(),bank=q.room==='bank'||inside();
    const [say,...more]=lines;
    show({mode:'talk',speaker,focus:speaker,say,
      title:inside()?'Garden Cottage':bank?'Willow Bank':rooms[q.room],goal:bank?'The Boy Beneath the River':goal(q)[1],
      backLabel:bank?'Leave':'Back',walk:!bank,
      buttons:more.length?[['Next',()=>speak(speaker,more,buttons,options)]]:buttons,
      ...options});
  }
  const back=['Back',()=>explore()];
  const wait=['Not now',()=>explore()];

  function family(){
    const q=read();
    if(q.rescue==='rats'){
      speak('help',['Help! Get them off me!'],[['Drive off the rats',challenge],['Step back',exit]],
        {goal:'Save Toma from the two rats.'});
      return;
    }
    if(q.rescue==='safe'){
      speak('toma',[
        inside()?'I left a light on for Ned.':'You saved me. Thank you.',
        'My son Ned hasn’t come home.',
        'He swam after his red boat.',
        'He taps it twice.',
        'I tap once. It means “I’m here.”',
        'My rope leads to a cave. Find the red float.',
        'Will you find Ned for me?'
      ],[['I’ll find Ned',()=>save('accept',inside()?visitRats:runHome)],['Not now',inside()?exit:runHome]],
      {goal:'Listen to Toma.'});
      return;
    }
    if(q.boy==='home'){
      speak('answer',['I’m here, Ned.'],[['Listen',()=>{
        speak('hug',['I knew you’d tap back.'],[['Back to the village',exit],['Visit the rats',visitRats]],
          {goal:'Ned is home.'});
      }]],{goal:'Ned is home.'});
      return;
    }
    if(q.boy==='inside'){
      const n=q.knocks||0;
      if(n===2){
        speak('toma',['Two taps… Ned?'],[['Tap once',()=>save('reply',()=>{
          knock();family();
        })]],{goal:'Answer Ned on the wooden floor.'});
      }else{
        speak('son',[n?'One more.':'Will he still know it’s me?'],
          [[n?'Tap again':'Tap the boat',()=>save('knock',()=>{knock();family();})]],
          {goal:'Let Ned knock on his red boat.',status:n?'One tap.':''});
      }
      return;
    }
    speak('toma',['His boots are dry now. I’ll keep the fire lit.'],
      [['Walk to the red float',visitRats]],
      {goal:'Toma is safe. Follow his rope at the red float.'});
  }
  function rill(){
    const q=read();
    const clue=['Even rats fear the Memory Thief.','In Salt Cut, go right to Mirror Well.',
      'Still water shows its golden cord.'];
    if(q.boy==='home'){
      speak('rill',['We share our food now.','I kept a bowl for Ned.'],[back],{status:'King Rill'});
    }else if(q.crown==='won'){
      speak('rill',['The crown! I’ll open the food store.'],[
        ['Give Rill the crown',()=>save('crown',()=>speak('rill',clue,[back],{status:'King Rill'}))]
      ]);
    }else if(knows(q)){
      speak('rill',clue,[back],{status:'King Rill'});
    }else if(q.crown==='agreed'){
      speak('rill',['King Rusk is in Chain Court.','Jump away from his chain.'],[back]);
    }else{
      speak('rill',[
        'King Rusk locks up our food.',
        'I want his crown. I’ll feed us all.',
        'But I fear the thing that takes names.',
        'Beat Rusk. I’ll show you where it hides.'
      ],[['Take the bargain',()=>save('agree',()=>explore('Look for the red flags.'))],
        ['Not now',()=>save('decline',()=>explore('You can ask Rill again.'))]],
      {goal:'Rill wants to be Rat King.'});
    }
  }
  function mallow(){
    const thanks=()=>speak('mallow',['A red boat went left at Salt Cut.'],[back],
      {goal:'Supper is ready.',status:'+1 Guard in both fights'});
    if(read().fed)return thanks();
    function count(total,line='Fill the pot.'){
      show({mode:'favor',focus:'mallow',speaker:'mallow',say:'Seven rats. Eight nuts each.',
        goal:'Optional · Help Mallow serve supper.',title:'Spool Market',
        eq:'7 × 8',note:line,status:total+' nuts in the pot',primary:false,
        buttons:[['+10',()=>count(total+10)],['+1',()=>count(total+1)],['Empty',()=>count(0)],
          ['Serve',()=>total===56?save('feed',thanks,{total}):
            count(total,total<56?'Too few. Add some nuts.':'Too many. Empty the pot.')]]});
    }
    speak('mallow',['Help me cook. I’ll tell you what I saw.'],[['Help cook',()=>count(0)],wait],
      {goal:'Optional · Supper gives you extra Guard.'});
  }
  function fenn(){
    const thanks=()=>speak('fenn',['Hear that? The little ones are safe.',
      'Catch the drips in bowls at the well.',
      'Still water sends light back up.'],[back],{goal:'The little rats heard the bell.'});
    if(read().called)return thanks();
    function ring(line='Ring it in this order.'){
      const n=read().notes||0;
      show({mode:'favor',focus:'fenn',speaker:'fenn',say:'Call my family home.',
        goal:'Optional · Play Fenn’s call.',title:'Salt Cut',primary:false,
        note:line,eq:calls.join(' · '),status:'Bell notes   '+n+' / 4',
        buttons:['Low','High'].map(note=>[note,()=>save('call',result=>{
          tone(note);
          if(result==='called')thanks();else ring(result==='miss'?'Start again with Low.':'Keep going.');
        },{note})])});
    }
    speak('fenn',['I lost my voice in the spray.','Ring my bell. I know a secret.'],
      [['Take the bell',()=>ring()],wait],{goal:'Optional · Help Fenn call the little rats.'});
  }
  function ned(){
    const q=read();
    if(q.boy==='lost'){
      // Let him do it, wait and listen before the first line about memory.
      save('find',()=>{
        knock(true);
        show({mode:'talk',focus:'ned',title:'Boat Nest',goal:'Watch the little boat.',walk:true,
          note:'He taps twice. He waits.',buttons:[['Listen to him',ned]]});
      });
    }else if(q.boy==='waiting'){
      speak('ned',[
        'It never taps back.',
        'I won’t go with a stranger.',
        'My dad? I can’t see his face.',
        'That thing stole my memory of him.'
      ],[['I’ll get it back',()=>save('help',()=>explore('Ned will wait here.'))],['Wait here',()=>explore()]],
      {goal:'Listen to Ned.'});
    }else if(q.boy==='promise'){
      speak('ned',['I’ll keep the boat warm.'],[back]);
    }else if(q.boy==='thread'){
      speak('ned',['That light… It knows my boat.'],[
        ['Give back the memory',()=>save('restore',()=>{knock(true);ned();})]
      ]);
    }else if(q.boy==='awake'){
      speak('ned',['Dad taps once.','It means “I’m here.”','Can we go home now?'],[
        ['Walk home',()=>save('escort',()=>explore('Ned is following you.'))],['Wait here',()=>explore()]
      ],{goal:'Ned remembers his father.'});
    }
  }
  function king(){
    speak('king',['The grain is mine. Every last sack.'],[['Face Rusk',challenge],wait],
      {goal:'Break the three locks on his chain.'});
  }
  return {family,rill,mallow,fenn,ned,king};
}
