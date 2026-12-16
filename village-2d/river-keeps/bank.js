import {rooms,note} from './journal.js?v=keeps1';

// The cottage is also the front door to a saved expedition. Looking around
// here must not move that checkpoint or start a second conversation reward.
export function upstream({scene,show,talk,save,explore,choose,go,resume,visitRats}){
  const back=['Look around',()=>explore()];
  const rats=['Visit the rats',visitRats];
  const again=q=>['Resume · '+rooms[q.room],resume];
  function toma(){
    const {q}=scene();
    if(q.promise){
      const more=q.room==='cottage'?['Walk to Willow Bend',()=>go('bank')]:again(q);
      talk('toma',q.done?'You saw his light? Then I’ll keep mine burning.':
        'I leave the door open. So he won’t have to knock.',[more,rats],{focus:'fire'});
      return;
    }
    if(q.note)return confide();
    const listen=()=>talk('toma','His boots are gone. Moss went after him.',[
      ['Look at the bowls',()=>{explore();choose('table');}],rats
    ],{focus:'fire',pose:'grief'});
    talk('toma','I’ve warmed his bowl three times.',[
      ['Listen',()=>q.spoke?listen():save('talk',listen)]
    ],{focus:'fire'});
  }
  function table(){
    const {q}=scene();
    if(!q.spoke)return talk('hero','Two bowls. One still full.',[
      ['Talk to Toma',()=>{explore();choose('toma');}]],{focus:'table'});
    const open=()=>{
      const q=scene().q;
      show({mode:'letter',focus:'table',pose:'note',letter:note,goal:'A note in Ned’s hand.',note:'Folded under the full bowl.',
        buttons:q.promise?[back]:[['Show Toma',()=>{explore();choose('toma');}]]});
    };
    if(q.note)return open();
    talk('hero','A corner of paper. Under his bowl.',[['Unfold it',()=>save('read',open)]],{focus:'table'});
  }
  function confide(){
    const opts={focus:'fire',pose:'grief'};
    const tell=value=>{
      const first=value==='ask'?'Moss stole my scarf to sleep on his first night.':'He did choose. I found the latch oiled.';
      talk('toma',[first,value==='ask'?'I tied a green strand to his collar.':'I taught him that. So he wouldn’t wake me.',
        'When you gave his memory back, he remembered a hand.',
        'A little one, pushing him up to the air.',
        'He thinks that child is still down there.',
        'Last night he asked me who went back for them.'],
        [['What did you say?',()=>talk('toma',[
          'I said, “Eat before it gets cold.”',
          'Take my lamp. Moss wears green wool.',
          'Look by the ferry at Willow Bend.'
        ],[['Take the lamp',()=>save('promise',()=>explore('One lamp. A green thread to follow.'),value)]],opts)]],opts);
    };
    talk('toma','“Please don’t follow me.” He went on his own?',[
      ['He chose to go',()=>tell('tell')],['Ask about Moss',()=>tell('ask')]
    ],opts);
  }

  function prints(){
    const line=()=>talk('hero',['A chipped heel. Like Ned’s boot.','Pawprints on top. Moss came after him.'],
      [['Ask the ferryman',()=>{explore();choose('ferry');}],['Ask the net mender',()=>{explore();choose('net');}]],
      {focus:'prints'});
    if(scene().q.prints)line();else save('prints',line);
  }
  function witness(id){
    const {q}=scene(),boat=id==='ferry',alt=boat?'net':'ferry',opts={focus:id};
    if(!q.prints)return talk(id,boat?'I look at the river. Try looking down.':
      'The mud keeps a better count than I do.',[back],opts);
    const finish=()=>talk(id,boat?'Your dog caught his collar on my rope.':'Green wool in my net. Look on the willow.',
      [back,['Ask the other',()=>{explore();choose(alt);}]],{...opts,pose:boat?'rope':'net'});
    if(q[id])return finish();
    const account=boat?['That girl with black hair? She opened the sluice.','I saw her lift the bar.','The water took a child that night.']:
      ['The girl with black hair carried a child out.','Barefoot. Blood right up to her knees.'];
    const ask=boat?'Did you help?':'Whose blood?';
    talk(id,account,[[ask,()=>talk(id,boat?['I cut my boat loose.','It’s all we own.']:['I didn’t look.','I was counting fingers.'],
      [[q[alt]?'Both could be true':'And Moss?',()=>save('witness',finish,id)]],opts)]],opts);
  }
  function thread(id){
    const {q}=scene(),boat=id==='ferry',opts={focus:boat?'knot':'mesh'};
    if(!q[id])return talk('hero',boat?'A strand high up the rope. I’ll ask the ferryman.':
      'A green knot. The net mender might know it.',[back],opts);
    const finish=()=>talk('hero',q.thread&&q.thread!==id?'The same twist of green wool.':
      'Green wool. A few more threads by the water.',[back],opts);
    if(q.thread)finish();else save('thread',finish,id);
  }
  function reeds(){
    const {q}=scene();
    if(!q.thread)return talk('hero','The stalks are broken on the river side.',[back],{focus:'reeds'});
    const trace=()=>talk('hero',['More green wool.','Wet paws climbing out of the river.'],[back],{focus:'reeds'});
    if(q.reeds)trace();else save('reeds',trace);
  }
  function arch(){
    const {q}=scene();
    if(!q.reeds)return talk('hero','Two sets of prints. Are these his?',[back],{focus:'arch'});
    talk('hero','A chipped heel, right beside the paws.',[['Wade inside',()=>go('sluice')],back],{focus:'arch'});
  }
  return {toma,table,bed:()=>talk('hero','The bed hasn’t been slept in.',[back]),
    prints,ferry:()=>witness('ferry'),net:()=>witness('net'),knot:()=>thread('ferry'),mesh:()=>thread('net'),reeds,arch};
}
