// Original West Stable and West Forest scores. Notes use MIDI pitches; a dash
// leaves space for the other instruments. Bars 9–16 answer the opening phrases.
const stableRoots = [48,43,45,41,48,50,43,43,45,41,48,43,41,50,43,48];
const stableTune = [
  '67 - 64 60 - -', '62 - - 67 69 -', '69 - 67 64 - 60', '65 - - - 64 -',
  '67 72 - 71 - 67', '65 - 69 74 - -', '71 - 67 62 65 -', '62 - - - - -',
  '64 - 69 72 - 71', '69 - - 65 67 -', '67 - 64 60 - 64', '62 - - 59 - -',
  '65 - 69 72 69 -', '74 - 72 69 - 65', '67 71 - 74 65 -', '64 - 60 - - -'
];
const forestRoots = [40,43,38,40,48,45,47,40,43,38,41,40,45,48,47,40];
const forestTune = [
  '71 - - - 67 - 69 -', '- - 74 - - 71 - -', '69 - 65 - - - 67 -', '64 - - - - - - -',
  '- 67 - - 72 - 71 -', '69 - - 64 - - - -', '66 - 71 - - 69 - -', '67 - - - 64 - - -',
  '74 - - - 71 - 67 -', '- 69 - - 65 - - -', '69 - 72 - - 76 - -', '71 - - 67 - - - -',
  '69 - - - 72 - 76 -', '- - 74 - 72 - 67 -', '66 - 69 - 71 - 66 -', '64 - - - - - - -'
];
const tackRoots = [45,45,41,43,45,48,46,40,45,41,43,40,46,41,40,45];
const tackTune = [
  '69 - 72 67 - 64 -','- 69 67 64 - 60 64','65 - 69 72 - 69 -','67 - 62 65 67 - -',
  '69 72 - 76 - 72 69','67 - 72 74 - 76 -','70 - - 65 70 - 74','68 - 71 64 - - -',
  '76 - 72 69 67 - 64','72 - 69 65 - 64 -','71 74 - 67 - 62 67','68 - 71 76 - 74 -',
  '77 - 74 70 - 65 -','72 69 - 65 69 - -','71 - 68 64 - 68 71','69 - 64 60 - - -'
];
const rootBass = [38,41,39,38,43,41,45,38,46,43,39,38,43,41,45,38];
const rootTune = [
  '62 - - 65 - - 69 - - -','- 65 - - 68 - 72 - - 69','63 - - 67 - 70 - - 67 -','62 - - - 57 - 65 - - -',
  '67 - - 70 - - 74 - 72 -','65 - 69 - - 72 - - 69 -','69 - - 73 - 76 - - 67 -','65 - - - 62 - - - - -',
  '70 - - 74 - - 77 - 74 -','67 - - - 70 - 74 - 69 -','70 - - 67 - 63 - - 62 -','65 - 69 - - 74 - - - -',
  '67 - 70 - - 74 - 77 - -','72 - - 69 - - 65 - - 64','69 - - 73 - 76 - 73 - -','65 - - 62 - - - - - -'
];
function part(id,title,tempo,subdivision,roots,phrases,arrange,ambient=false,resumeKey='') {
  const bars=phrases.map(line=>line.split(' ').map(token=>token==='-'?0:Number(token)));
  const meter=bars[0].length;
  return {id,title,tempo,subdivision,meter,ambient,resumeKey,
    render(step,when,dt,{voice,strike}) {
      const bar=Math.floor(step/meter)%bars.length, beat=step%meter;
      const note=bars[bar][beat], root=roots[bar];
      const play=(pitch,length,loudness,color,offset=0)=>voice(pitch,when+offset*dt,dt*length,loudness,color);
      arrange({bar,beat,note,root,play,thump:(hard=false)=>strike(when,hard)});
    }
  };
}
function wood(play,pitch,level) {
  play(pitch,.67,level,'pluck');
  play(pitch+19,.28,level*.22,'bell',.018);
}
function lantern({bar,beat,note,root,play}) {
  if(beat===0)play(root-12,5.6,.12,'strings');
  if(beat===3)play(root+7,2.5,.057,'strings');
  if(beat===0||beat===3||beat===5&&bar%2)wood(play,root+(beat===3?19:12),.074);
  if(note)wood(play,note,beat===0?.16:.12);
  if(bar>=8 && beat===4 && bar%2===0)play(root+16,1.6,.049,'harp');
}
function forest(night) {
  return ({bar,beat,note,root,play})=>{
    if(!beat)play(root-12,7.6,night?.071:.105,'drone');
    if(beat===0||beat===5&&!night)play(root+(beat?7:0),1.7,night?.048:.079,'pluck');
    if(note&&(!night||beat===0||bar%2===0&&beat>=4)) {
      const melody=note-(night?12:0);
      play(melody,night?3.5:2.35,night?.105:.153,'flute');
      if(!beat&&!night)play(melody+12,1.55,.013,'flute',.12);
    }
    if(beat===6 && bar%4===2)play(root+(night?24:19),1.7,night?.030:.057,night?'bell':'harp');
  };
}
function buckles({bar,beat,note,root,play,thump}) {
  if([0,3,5].includes(beat)) {
    play(root-12,beat===0?2.1:.85,.102,'strings');
    wood(play,root+(beat===3?19:12),.095);
    if(!beat||beat===5&&bar%2)thump(false);
  }
  if(note)wood(play,note,beat===0?.149:.095);
  if(bar>=8&&beat===4)play(root+7,.8,.048,'reed');
}
function rings({bar,beat,note,root,play,thump}) {
  if(!beat){play(root-12,8.8,.134,'drone');thump(true);}
  if(beat===3||beat===6){play(root+(beat===3?7:12),1.8,.1,'strings');if(beat===6)thump(false);}
  if(note){play(note,beat===0?2.8:1.64,.108,'flute');if(beat===3||bar%4===2)play(note-12,1.6,.064,'strings');}
  if(beat===8&&bar%2)play(root+19,1.3,.051,'bell');
}
export const westScores = [
  part('west-hayloft','Timber and Twine',74,3,stableRoots,stableTune,lantern,true,'hayloft'),
  part('west-thicket','A Call Through Alder',68,2,forestRoots,forestTune,forest(false),true,'alder'),
  part('west-thicket-moon','A Call Through Alder · Moonlight',58,2,forestRoots,forestTune,forest(true),true,'alder'),
  part('west-tackling','Seven Loose Buckles',128,2,tackRoots,tackTune,buckles),
  part('west-ringward','Rings Under Root',96,2,rootBass,rootTune,rings),
  part('west-roam-root','Something under the Moss',102,2,rootBass,rootTune,({beat,note,root,play,thump})=>{
    if(beat===0||beat===5){play(root-12,beat===0?4.8:1.7,.119,'drone');thump(beat===0);}
    if(note)play(note-7,1.1,.091,beat%2?'pluck':'reed');
  }),
  part('west-roam-light','Lantern with a Hollow Flame',106,2,forestRoots,forestTune,({bar,beat,note,root,play,thump})=>{
    if(beat===0)play(root-12,4,.092,'strings');
    if(beat===1||beat===4){play(root+18,1,.108,'bell');if(bar%3===0)thump(false);}
    if(note)play(note+5,1.27,.085,'flute');
  })
];
