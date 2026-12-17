// An optional spar in a clearing is not a village road battle. In particular,
// leaving, missing or timing out never takes an item from the player's bag.
export const foes=Object.freeze({
  mossback:{
    name:'Mossback',defend:'Block',counter:'Strike',seconds:7,
    cue:'A claw scrapes the roots. He lowers his head.',
    opening:'The plates of bark slide apart.',
    approach:'He claws a furrow across the path. Then a second, nearer your boots.',
    rematch:'He peers out from the ferns and scratches one line in the dirt. An invitation, this time.',
    won:'A strip of bark comes loose. He sniffs your boot and backs into the ferns.',
    lost:'Mossback shoves you into the bracken.'
  },
  fenlight:{
    name:'Fenlight',defend:'Dodge',counter:'Break the ring',seconds:8,
    cue:'The reeds bend. A light dives at you.',
    opening:'A ring of reeds rises in its wake.',
    approach:'One reflection keeps moving when the ripples stop. It turns to look at you.',
    rematch:'The blue spark circles once and waits. You can try the ring again.',
    won:'The reeds spring open. A single blue spark skips across the pool.',
    lost:'Cold reeds catch your ankle. You scramble ashore.'
  }
});
// Use a saved receipt only for the immediately previous win against this foe.
export function isWoodlandRematch(state,kind){
  const progress=state?.story?.eastWoods,last=progress?.last;
  return Object.hasOwn(foes,kind)&&last?.kind===kind&&last.outcome==='won'&&
    Number.isSafeInteger(last.round)&&last.round>0&&last.round===progress.round;
}
function prompt(b){
  const c=foes[b.kind];
  b.action=b.attacking?c.counter:c.defend;
  b.cue=b.attacking?c.opening:c.cue;
  if(b.attacking){
    const a=b.kind==='mossback'?7:8;
    const tables=[3,4,5,6,7,7,8,8,9,9];
    let d=tables[Math.floor(b.random()*tables.length)];
    if(d===b.lastFactor)d=d===9?6:d+1;
    b.lastFactor=d;
    b.exercise={question:a+' × '+d+' = ?',answer:a*d};
  }else b.exercise=b.defense(b.random);
  const a=b.exercise.answer;
  const off=b.attacking?(b.kind==='mossback'?3:4):2;
  b.choices=[a,a-(b.random()<.5?1:off),a+(b.random()<.5?1:off)];
  for(let i=2;i>=1;i--){
    const j=Math.floor(b.random()*(i+1));
    [b.choices[i],b.choices[j]]=[b.choices[j],b.choices[i]];
  }
  b.limit=b.attacking?c.seconds:11;
  b.remaining=b.limit;
  b.beat++;b.flash=0;b.feedback='';b.correct=null;
}
export function duel(kind,defense,untimed=false,random=Math.random){
  if(!Object.hasOwn(foes,kind)||typeof defense!=='function')return null;
  const b={kind,defense,untimed,random,attacking:false,hits:0,misses:0,beat:0,outcome:null};
  prompt(b);
  return b;
}
export function answer(b,value,beat){
  if(b.outcome||b.flash||beat!==b.beat||value!==null&&!b.choices.includes(value))return false;
  b.correct=value===b.exercise.answer;
  if(b.correct){
    if(b.attacking)b.hits++;
    b.feedback=b.attacking?(b.kind==='mossback'?'Bark splinters!':'The reeds snap!'):
      (b.kind==='mossback'?'Blocked!':'You slip aside!');
  }else{
    b.misses++;
    b.feedback=b.exercise.question.replace('?',String(b.exercise.answer));
  }
  b.flash=b.correct ? .63 : 1.15;
  return true;
}
export function tickDuel(b,dt){
  if(b.outcome||!Number.isFinite(dt)||dt<=0)return;
  dt=Math.min(.09,dt);
  if(b.flash){
    b.flash=Math.max(0,b.flash-dt);
    if(b.flash)return;
    if(b.hits===3||b.misses===3){b.outcome=b.hits===3?'won':'lost';return;}
    b.attacking=!b.attacking&&b.correct;
    prompt(b);
  }else if(!b.untimed){
    b.remaining=Math.max(0,b.remaining-dt);
    if(!b.remaining)answer(b,null,b.beat);
  }
}
