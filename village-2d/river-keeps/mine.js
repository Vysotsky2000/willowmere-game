import {battle,lift,questions} from './journal.js?v=keeps1';

// A signal can be seen again until the pair go down. The gallery commits
// the chosen question before its answer, so a reload cannot buy a second one.
export function below({scene,show,talk,save,explore,go,film,observe,arm,tone}){
  const back=['Step back',()=>explore()];
  function ned(){
    const signal=()=>talk('ned','Shh…',[['Keep still',knocks]],{focus:'hands',pose:'hush',goal:'Watch Ned’s hands.'});
    if(scene().q.hush)signal();
    else talk('hero','Ned!',[['Look closer',()=>save('hush',signal)]]);
  }
  function knocks(){
    film('knocks',2.14,{focus:'steps',goal:'A sound below the stairs.',note:'Ned is listening.'},()=>{
      show({mode:'hold',focus:'hands',pose:'grip',goal:'Three knocks from below.',
        note:'Ned reaches for her hand.',buttons:[['Watch him',()=>{
          film('pull',2.93,{focus:'steps',goal:'Ned goes first.',note:'He pulls her down the steps.'},()=>{
            save('follow',observe);
          });
        }]]});
    });
  }
  function pebbles(){
    if(scene().q.crossed)return explore('You’re across. The stones are smooth and cold.');
    show({mode:'pebbles',goal:'Make a splash away from the path.',note:'Throw from this dry step.',
      buttons:[['Take a pebble',arm],back]});
  }
  function steps(){
    if(!scene().q.crossed)return explore('Reach the bottom step first.');
    talk('hero','These marks go down. They stop by a lamp.',[back],{focus:'steps'});
  }
  function gate(){
    talk('hero','The bar is up. Someone wound it by hand.',[back]);
  }
  function door(){
    if(!scene().q.crossed)return explore('The last step is across the water.');
    talk('hero','Moss scratched the wood here.',[['Go through',()=>go('mine')],back],{focus:'steps'});
  }
  function rill(){
    const {q}=scene(),opts={focus:'rill'},secret=()=>{
      talk('rill',['Rusk hid grain over the water.','The cart has a pin for his wheel.','My last tin of oil freed it.'],[back],opts);
    };
    const clue=()=>talk('rill',['Rusk used to call me from the pools.','After you beat him.','His tracks made no ripples.'],[back],opts);
    if(q.rill)return q.rill==='secret'?secret():clue();
    talk('rill','Please. Don’t tell them I’m down here.',[
      ['Keep his secret',()=>save('rill',secret,'secret')],
      ['Why hide?',()=>save('rill',clue,'refuse')]
    ],{...opts,pose:'hide'});
  }
  function chain(){
    talk('hero',['A chain goes under the rails.','It rises by the brass wheel.'],[back]);
  }
  function cart(){
    const {q}=scene(),opts={focus:'cart'};
    if(q.pin||q.route)return talk('hero',q.pin?'The pin fits a wheel.':'Empty. One wheel is gone.',[back],opts);
    talk('hero','There’s a loose brass pin in this cart.',[
      ['Take the pin',()=>save('pin',()=>explore('A little oil might free a stuck wheel.'))],back
    ],opts);
  }
  function balance(miss=false){
    const task=lift(scene().q);
    if(!task)return explore();
    show({mode:'lift',focus:'wheel',title:'Side lift',goal:task.goal,note:task.hint,eq:task.text,primary:false,
      status:miss?'The cable slips. Try again.':scene().q.loaded?'Lift balanced':'The pin holds.',
      buttons:task.options.map(value=>[value,()=>save('lift',result=>{
        tone(result==='miss'?'low':'bell');
        if(result==='open'){
          film('hoist',1.7,{focus:'wheel',goal:'The wheel turns.',note:'The bucket rises. The lift comes down.'},
            ()=>explore('The lift has reached the planks.'));
        }
        else balance(result==='miss');
      },value)])});
  }
  function wheel(){
    const {q}=scene(),opts={focus:'wheel'};
    if(q.route==='side')return show({mode:'pass',...opts,goal:'The side lift is here.',note:'Your lamp is empty.',
      buttons:[['Ride the lift',()=>go('gallery')],back]});
    if(q.route)return explore('The tunnel beyond the rails is clear.');
    if(!q.pin)return talk('hero','The wheel’s missing a pin. Brass, like the cart.',[back],opts);
    if(q.oil)return balance();
    talk('hero','It fits. The wheel’s rusted tight.',[
      ['Use the lamp oil',()=>save('oil',()=>balance())],back
    ],{...opts,note:'Use all the oil? The lamp will go dark.'});
  }
  function beast(){
    const {q}=scene();
    if(q.route)return explore('The side lift is ready.');
    talk('hero','Its shell is stone. I could roll a cart at it.',[
      ['Face the stoneback',()=>save('fight',()=>fight())],['Look for another way',()=>explore('The little cart by the water is off the rails.')]
    ],{focus:'stone',note:'Three hits break your guard. You can retreat.'});
  }
  function retreat(){
    save('retreat',()=>explore('Off the rails. The side lift is still there.'));
  }
  function fight(message=''){
    const s=scene(),f=s.q.fight,task=battle(f);
    const opts={mode:'fight',focus:'stone',title:'Stoneback',backLabel:'Retreat'};
    if(!task)return show({...opts,goal:'Your guard broke.',note:'Start with full Guard or step off the rails.',
      buttons:[['Try again',()=>save('retry',()=>fight())],['Step back',retreat]]});
    show({...opts,goal:task.goal,note:task.hint,eq:task.text,primary:false,
      status:'Guard '+f.guard+' / 3   ·   '+(message||['Empty cart','Cart full','One cart','Two carts','On the rails'][f.beat]),
      buttons:task.options.map(value=>[value,()=>save('answer',result=>{
        if(result==='won'){
          tone('iron');
          return film('ram',1.29,{goal:'The carts drive it back!',focus:'stone',note:'The rails are clear.'},
            ()=>explore('The rails run straight into the tunnel.'));
        }
        if(result==='lost'||result==='miss'){
          s.hitAt=s.time;tone('low');return fight('Hit! Try again.');
        }
        if(result==='safe'){
          s.evadeAt=s.time;s.evade=value==='Left'?-1:1;
        }
        tone('iron');fight(result==='safe'?'Safe!':'Loaded!');
      },value)])});
  }
  function rails(){
    show({mode:'pass',goal:'The tunnel is clear.',note:'Three sets of tracks.',
      buttons:[['Follow the rails',()=>go('gallery')],back]});
  }
  function group(){
    const {q}=scene();
    if(q.call)return song();
    if(q.asked!=null)return answer();
    talk('ned','One question. Then I have to go.',
      questions.map((text,i)=>[text,()=>save('ask',answer,i)]),
      {mode:'question',focus:'friends',primary:false,goal:'Ask one question.'});
  }
  function answer(){
    const {q}=scene();
    const [speaker,...lines]=[
      ['ned','Someone smaller than me.','I felt a hand under my foot.','They held me up so I could breathe.'],
      ['girl','Which time?','Sometimes you let the river in to get someone out.'],
      ['ned','I was safe. I could still hear them.','Would you have stayed at the table?']
    ][q.asked];
    talk(speaker,lines,[['Listen',fear]],{focus:'friends',goal:questions[q.asked]});
  }
  function fear(){
    film('fear',1.21,{pose:'fear',focus:'friends',goal:'Moss stops wagging.',note:'His ears go flat.'},
      ()=>save('call',song));
  }
  function song(){
    const opts={focus:'sing',pose:'fear'};
    tone('song');
    talk('song','Ned? Little boat, row me home…',[
      ['Look at Ned',()=>talk('girl','Your father doesn’t know that song.',[
        ['Moss!',()=>film('chase',3.64,{focus:'sing',goal:'Moss bolts toward the voice.',note:'Ned and the girl run after him.'},
          ()=>save('chase',()=>explore('Their prints cross the stone.')))]
      ],opts)]
    ],{...opts,goal:'Toma’s voice. Under the winch.'});
  }
  function winch(){
    talk('hero','The rope is still warm. It leads below.',[back]);
  }
  function dust(){
    talk('hero','A skin of dust. No tracks.',[back]);
  }
  function tunnel(){
    if(!scene().q.gone)return explore('Ned is still by the winch.');
    talk('hero','Paws. Small boots. One long stride.',[['Follow the prints',()=>go('echo')],back]);
  }
  return {ned,pebbles,steps,gate,door,cart,chain,rill,wheel,beast,rails,fight,retreat,group,
    moss:()=>scene().q.asked!=null?group():talk('ned','Moss. Stay behind me.',[back,['Talk to Ned',group]],{focus:'friends'}),
    winch,dust,tunnel};
}
