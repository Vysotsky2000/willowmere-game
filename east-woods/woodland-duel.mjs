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
    approach:'One reflection keeps moving when the ripples stop. It turns and drifts between you and the water.',
    rematch:'The spark circles the lilies, still barring the water. It lets you approach the bank.',
    won:'The reeds part. Beneath the lilies, you glimpse stone steps. Then the ring closes again. Fenlight lets you leave, but not enter.',
    lost:'Cold reeds catch your ankle. You scramble ashore.'
  },
  thornboar:{
    name:'Thornboar',defend:'Brace',counter:'Strike the flank',seconds:7,
    cue:'Thorns scrape over its hide. It charges low.',
    opening:'Its tusks snag in a root. Strike the flank!',
    approach:'A black boar tears through the brambles. Its back is covered in living thorns.',
    won:'The boar wrenches free and crashes into the bracken.',
    lost:'You back away as it splinters a fallen branch.',table:6,good:'The boar stumbles!',safe:'You brace against the charge!'
  },
  gloamowl:{
    name:'Gloam Owl',defend:'Duck',counter:'Drive it back',seconds:8,
    cue:'A vast shadow sweeps over the trail. Wings rush down.',
    opening:'The owl lands, its pale wings spread.',
    approach:'Yellow eyes open among the branches. A huge owl drops silently across your path.',
    won:'The owl lifts off in a whirl of feathers.',
    lost:'You scramble beneath a branch as the owl wheels away.',table:9,good:'A feather falls!',safe:'You duck the wings!'
  },
  briarhart:{
    name:'Briarhart',defend:'Sidestep',counter:'Cut the vines',seconds:9,
    cue:'Vines twist round its antlers. The stag bursts forward.',
    opening:'The tangled vines catch on a branch. Cut them!',
    approach:'A spectral stag steps from the mist, its crown of antlers tangled in thorny vines.',
    won:'The vines unravel. The stag lowers its head, then dissolves into the mist.',
    lost:'Its antlers rake the ferns. You step back to safety.',table:12,good:'The vines part!',safe:'You slip past its antlers!'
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
    const a=c.table??(b.kind==='mossback'?7:8);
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
  b.beat++;b.flash=0;b.feedback='';b.correct=null;b.motion=0;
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
    b.feedback=b.attacking?(foes[b.kind].good??(b.kind==='mossback'?'Bark splinters!':'The reeds snap!')):
      (foes[b.kind].safe??(b.kind==='mossback'?'Blocked!':'You slip aside!'));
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
  b.motion=(b.motion??0)+dt;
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
