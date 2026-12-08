/* The folded request and the two measures share the real workshop's save and walking controls. */
(function(root){
  'use strict';
  const portrait='/assets/portrait-alchemist-quest-v1.webp';
  const proof='/investigation-art/proof.svg', cure='/investigation-art/cure.svg';
  const buttons={
    ask:'Have you seen my sister?','find-proof':'Look in the herb book','show-proof':'Show the folded request',
    diplomacy:'Talk about the request',measure:'Go to the measuring bench',fill:'Finish the lamp oil',
    confess:'Ask what happened',east:'Recall his clue',return:'Show the east clues',cured:'Check the marked steps'
  };
  function create({memory,read,change,panel,populate,choice,goBook,goBench,goEast}){
    const description=document.getElementById('description');
    const slip=document.getElementById('prescription');
    const order=document.getElementById('oil-order');
    let rolling=false;
    function stage(){return memory.workshopStage(read());}
    function advance(action,complete){
      if(change(s=>memory.advanceWorkshop(s,action))){complete();return;}
      populate('The investigation','Check your last saved step.');
      choice('Continue',()=>{panel.close();open();});
    }
    function say(line){
      populate('The alchemist',line,portrait);
      panel.classList.add('alchemist-speaking');
    }
    function walkTo(target){panel.close();target();}
    function showNote(title,line){
      populate(title,line,proof);
      slip.hidden=false;
      document.getElementById('detail').alt='A folded request with a compass stamped in red wax and a washed-out name.';
    }
    function inspectBook(){
      if(stage()!=='find-proof')return false;
      showNote('The folded request','The same hooked letters are on his jars.');
      choice('Keep the request',()=>advance('take-proof',()=>{
        panel.close();
      }));
      return true;
    }
    function askForOil(){
      say('Fill the night lamps for my patients. Then I’ll tell you.');
      choice('Go to the measuring bench',()=>walkTo(goBench));
    }
    function diplomacy(){
      if(rolling||stage()!=='diplomacy')return;
      panel.close();rolling=true;
      const s=read(),bonus=(Number(s.skills?.Diplomacy)||0)+Math.floor(((Number(s.stats?.CHA)||10)-10)/2);
      root.WillowmereSkillChallenge.openQuick({
        title:'Ask him to help',description:'Give him a reason to trust you.',skillName:'Diplomacy',
        skillBonus:bonus,dc:11,labels:['He trusts you','He draws back'],
        onComplete:result=>{
          rolling=false;
          if(stage()!=='diplomacy')return;
          if(result.success){advance('trust',askForOil);return;}
          say('What if someone finds out I wrote it?');
          choice('Try Diplomacy again',diplomacy);
        },
        onCancel:()=>{rolling=false;}
      });
    }
    function askForTrust(){
      showNote('His handwriting','“Yes. That’s my hand.”');
      choice('Ask him to help · Diplomacy',diplomacy);
    }
    function measureOil(){
      const step=stage();
      if(step!=='measure'&&step!=='fill')return false;
      const total=step==='measure';
      populate('The lamp oil',total?'How much oil will keep all seven lamps burning?':'How much more oil belongs in the jug?', '/investigation-art/measure.svg');
      order.hidden=false;
      order.querySelector('strong').textContent=total?'7 lamps × 8 mL':'56 mL − 19 mL';
      order.querySelector('span').textContent=total?'8 mL for each night lamp':'19 mL already in the jug';
      const answer=total?56:37;
      for(const volume of total?[48,64,56]:[37,43,47]){
        choice(volume+' mL',()=>{
          if(stage()!==step){panel.close();return;}
          if(volume!==answer){
            description.textContent=total?'Count eight millilitres for each lamp.':'Leave the nineteen millilitres in the jug.';return;
          }
          if(total){advance('measure',measureOil);return;}
          advance('fill',()=>{
            say('My patients will have light tonight.');
            choice('Ask what happened',open);
          });
        });
      }
      return true;
    }
    function eastLead(){
      say('She crossed the stone bridge toward Brina’s bakery. Her coat had a copper fox button.');
      choice('Follow her trail',()=>walkTo(goEast));
      choice('What happened to her?',confession);
    }
    function confession(){
      say('She asked me for a potion.');
      choice('What for?',()=>{
        say('She was turning into a creature.');
        choice('Did you help?',()=>{
          say('I was afraid. I shut my door to keep myself safe.');
          choice('Where did she go?',()=>{
            if(stage()==='confess')advance('confess',eastLead);
            else eastLead();
          });
        });
      });
    }
    function markedCure(){
      populate('The cure','Take the cure below and find her before she loses herself.',cure);
      document.getElementById('cure-mark').hidden=false;
      document.getElementById('detail').alt='A sealed blue cure flask bearing the brass compass mark.';
      choice('Find the marked steps',()=>walkTo(goEast));
    }
    function offerCure(){
      say('She may still be herself. Take this to her.');
      choice('Take the cure',()=>advance('give-cure',markedCure));
    }
    function open(){
      const current=stage();
      switch(current){
        case 'ask': {
          const deny=()=>advance('deny',()=>{
            say('A girl with a compass? I’ve never met her.');
            document.getElementById('book-clue').hidden=false;
            choice('Look in the herb book',()=>walkTo(goBook));
          });
          const talk=root.WillowmereSisterTalk;
          if(talk)talk.ask({id:'alchemist',read,close:()=>panel.close(),back:()=>panel.close(),lead:deny});
          else deny();
          break;
        }
        case 'find-proof':walkTo(goBook);break;
        case 'show-proof':advance('show-proof',askForTrust);break;
        case 'diplomacy':askForTrust();break;
        case 'measure':case 'fill':walkTo(goBench);break;
        case 'confess':confession();break;
        case 'east':eastLead();break;
        case 'return':offerCure();break;
        case 'cured':markedCure();break;
      }
    }
    return {open,inspectBook,measureOil,button:s=>buttons[memory.workshopStage(s)]||'',get rolling(){return rolling;}};
  }
  root.WillowmereGirlInvestigation={create};
})(globalThis);
