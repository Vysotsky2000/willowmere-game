import {other} from './journal.js?v=keeps1';

// Toma's single answer comes from the reunion. The first test is useful
// once. After the mimic learns it, only the water remains trustworthy.
export function depths({scene,talk,show,save,explore,go,film,ringReset}){
  const back=['Step back',()=>explore()];
  function light(){
    const {q}=scene();
    if(q.oil&&!q.mica)return [back];
    return [[q.oil?'Reflect the light':'Hold out the lamp',aim],back];
  }
  function aim(){
    show({mode:'aim',goal:'Tap the water to put your light there.',
      note:'A broken reflection won’t fool it.',
      buttons:[['Left pool',()=>castLight('left')],['Right pool',()=>castLight('right')]],primary:false});
  }
  function castLight(side){
    const s=scene();
    if(!side)return aim();
    if(side!==s.q.voice){
      return film('shatter',1.23,{goal:'The ripples tear your light apart.',note:'It lunges at the real light.'},()=>{
        ringReset();
        show({mode:'caught',goal:'Back at the ring.',note:'Still water makes an unbroken copy.',
          buttons:[['Try again',aim],back]});
      });
    }
    save('lure',()=>film('lure',1.68,{focus:'lure',goal:'It leans toward the second light.',
      note:'Leave the reflection behind.'},()=>explore('The wet arch is clear.')),side);
  }
  function ring(){
    const {q}=scene();
    if(q.lured)return explore('Leave the light. Take the wet path.');
    if(q.revealed)return talk('hero','It knows the answer now. Watch its feet.',light(q),{focus:'ring'});
    const knock=()=>film('reply',2.65,{focus:'voice',goal:'Watch the stone. Count the rings.',note:'Two taps mean Ned. One means “I’m here.”'},()=>{
      const hear=()=>talk('voice','I’m here, Ned. Come to me.',[
        ['Check the water',()=>explore('Compare the paws by the two pools.')]],
        {focus:q.voice,goal:'Two taps came back. Toma answers once.',status:'Tap, tap. The same as yours.'});
      if(q.tapped)hear();else save('tap',hear);
    });
    talk('hero','Ned taps twice. His father answers once.',[['Tap twice',knock],back],{focus:'ring'});
  }
  function snare(){
    film('snare',.92,{goal:'The voice grabs your shadow!',note:'Pull back to the ring.',focus:'voice'},()=>{
      ringReset();
      show({mode:'caught',goal:'You slipped free at the ring.',note:'It copied the two taps. Look for tracks that stir the water.',
        buttons:[['Try again',()=>explore('Compare the ripples.')],['Test the voice',ring]]});
    });
  }
  function block(){
    const {q}=scene();
    talk('voice','One. I’m here. Is that better?',[
      ['Look at its feet',()=>talk('hero',[
        'It moves when I move.',
        'It follows my light.',
        q.oil?'No lamp oil. I need something shiny.':'What if the light moved without me?'
      ],[['Draw it away',()=>explore(q.oil?'Find something that catches light.':'Make a reflection in the still pool.')]],{focus:'lure'})]
    ],{focus:other(q.voice),goal:'Now it answers once.',status:'It has learned Toma’s tap.'});
  }
  function select(side){
    save('choose',result=>{
      if(result==='caught')return snare();
      film('steal',1.57,{focus:'lure',goal:'The voice changes sides.',note:'It blocks the wet arch.'},block);
    },side);
  }
  function arch(side){
    const {q}=scene(),dry=q.voice===side;
    if(q.lured){
      if(dry)return explore('It bends over the light. Slip past the other way.');
      return talk('hero','Those wet pawprints go under the arch.',[['Slip past',()=>go('city')],back],{focus:side});
    }
    if(q.revealed)return dry?pool(side):block();
    if(!q.tapped){
      if(dry)return talk('voice','Platon! Quick, before the water rises!',[back],{focus:side,goal:'Can you test that voice?'});
      return explore('Where would Toma answer? Try the ring.');
    }
    if(!q[side])return explore('Check the prints beside this pool first.');
    show({mode:'path',focus:side,goal:dry?'The voice calls from this arch.':'No voice. Ripples in the water.',
      note:dry?'The pawprints look real, but the pool is still.':'The pawprints end in moving water.',
      buttons:[[dry?'Follow the voice':'Trust the tracks',()=>select(side)],back]});
  }
  function pool(side){
    const {q}=scene(),dry=q.voice===side;
    if(q.lured)return explore('The wet path is open.');
    if(q.revealed){
      if(!dry)return talk('hero','The ripples break up my reflection.',light(q),{focus:side});
      if(q.oil&&!q.mica)return talk('hero','I spent the oil. A silver chip could catch the light.',[back],{focus:side});
      return talk('hero','The pool is still as glass.',light(q),{focus:side});
    }
    const inspect=()=>talk('hero',dry?'Paws, right to the edge. Not one ripple.':
      'Water in every print. Rings spreading out.',[back],{focus:side});
    if(q[side])inspect();else save('pool',inspect,side);
  }
  function mica(){
    talk('hero','A silver chip. It catches the light.',[
      ['Take the shard',()=>save('mica',()=>explore('Try the still pool.'))],back
    ],{focus:'ring'});
  }
  function watch(){
    film('street',7.55,{focus:'street',goal:'Their lantern, far below.',note:'Watch the windows ahead of them.'},()=>{
      const remain=()=>explore('A light comes on at the next bend.');
      if(scene().q.done)remain();else save('watch',remain);
    });
  }
  function edge(){
    show({mode:'edge',goal:'The road is far below your feet.',note:'A speck of gold between the roofs.',
      buttons:[[scene().q.done?'Watch again':'Look down',watch],back]});
  }
  return {ring,mica,castLight,left:()=>pool('left'),right:()=>pool('right'),
    leftDoor:()=>arch('left'),rightDoor:()=>arch('right'),edge};
}
