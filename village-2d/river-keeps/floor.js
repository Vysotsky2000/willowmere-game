import {inside,plan} from '../under-river/paths.js?v=keeps1';
import {rooms,other} from './journal.js?v=quay1';

// Feet in the 1024 by 1536 playing space. A site has a touch centre on
// the object and a distinct place for the player to stand beside it.
const ground={
  cottage:plan.cottage.floor,
  bank:[[55,1444],[83,1212],[48,1034],[235,913],[196,852],[300,772],[469,690],[605,593],[588,545],
    [764,503],[837,512],[855,558],[919,617],[846,812],[693,1008],[691,1079],[847,1122],[741,1230],[638,1401],[483,1446]],
  sluice:[[86,1440],[84,1098],[145,1040],[278,1021],[430,826],[586,661],[724,657],[821,614],
    [734,430],[190,428],[190,385],[371,350],[684,350],[805,412],[890,588],[955,620],[889,693],
    [771,718],[599,1004],[627,1034],[932,1050],[961,1440]],
  mine:[[101,1440],[62,992],[143,879],[193,814],[190,691],[239,628],[267,560],[328,499],[301,464],
    [352,440],[397,378],[555,377],[592,439],[712,469],[838,410],[917,406],[913,437],[755,570],[788,624],
    [874,672],[969,752],[915,834],[922,950],[997,1090],[960,1440]],
  gallery:[[191,1440],[79,1247],[60,876],[111,803],[76,686],[46,589],[72,466],[161,467],[230,560],
    [222,638],[363,676],[508,671],[598,632],[793,617],[898,566],[976,530],[954,792],[934,960],[974,1258],[833,1438]],
  echo:[[221,1440],[309,1083],[204,1018],[128,921],[128,784],[196,708],[274,628],[242,564],[103,455],
    [170,421],[312,498],[438,598],[590,598],[690,512],[845,420],[908,453],[792,551],[737,629],[838,737],
    [894,824],[874,919],[793,1022],[682,1080],[800,1440]],
  quay:[[147,1450],[226,1141],[259,951],[261,775],[733,775],[761,997],[792,1124],[916,1450]],
  city:[[215,1440],[104,1279],[52,1143],[218,1075],[416,1026],[657,1018],[814,1062],[953,1144],[933,1280],[788,1440]]
};
const table=[[508,921],[809,854],[894,938],[889,1024],[582,1086],[514,1010]];
export const site=(id,label,x,y,tx,ty)=>({id,label,x,y,tx,ty});
const away=(x,y,cx,cy,w,h)=>((x-cx)/w)**2+((y-cy)/h)**2>=1;
const entry={cottage:[489,1290],bank:[310,1322],sluice:[473,1312],mine:[511,1301],gallery:[495,1308],
  echo:[507,1304],city:[514,1354]};
export function surface(room,q,crowned){
  if(room==='quay'){
    const plaza=[[171,508],[190,415],[145,315],[690,310],[805,350],[858,272],[932,273],[908,381],[871,503]];
    const contains=(x,y)=>{
      if(inside(ground.quay,x,y))return away(x,y,354,808,82,37);
      if(!q.bridge)return false;
      if(x>=545&&x<=675&&y>=488&&y<=790)return true;
      return !!q.trail&&inside(plaza,x,y);
    };
    const resume=q.weights?.length&&!q.bridge;
    return {contains,entry:resume?{x:453,y:854,face:'up'}:{x:510,y:1430,face:'up'}};
  }
  const contains=(x,y)=>{
    if(!inside(ground[room],x,y))return false;
    if(room==='cottage')return !inside(table,x,y)&&away(x,y,247,906,86,43);
    if(room==='bank')return away(x,y,316,837,59,36)&&away(x,y,753,1157,59,34);
    if(room==='sluice')return q.down||y>=1040;
    if(room==='mine'){
      if(crowned&&!away(x,y,234,697,44,23))return false;
      if(q.route==='rails')return true;
      if(q.route==='side'&&x>776&&y<434)return false;
      return (y>=538||x>618)&&away(x,y,471,624,147,62);
    }
    if(room==='gallery'&&!q.gone)return away(x,y,409,811,52,28)&&away(x,y,556,788,52,31)&&away(x,y,722,824,65,24);
    if(room==='echo'&&q.revealed&&!q.lured&&y<516&&((x<510)===(q.voice==='right')))return false;
    return true;
  };
  const retry=room==='mine'&&q.fight?[474,924]:
    room==='sluice'&&q.crossed?[849,638]:
    room==='gallery'&&q.asked!=null&&!q.gone?[464,999]:
    room==='echo'&&q.tapped?[511,909]:null;
  const [x,y]=retry||entry[room];
  return {contains,entry:{x,y,face:'up'}};
}
export function sites(room,q,crowned){
  const a=[],add=(...args)=>a.push(site(...args));
  if(room==='cottage'){
    add('toma','Talk to Toma',247,760,391,949);
    add('table',q.note?'Read Ned’s note':'Look at the bowls',724,923,681,1123);
    add('bed','Look at the bed',807,492,799,750);
  }else if(room==='bank'){
    add('prints','Muddy tracks',340,1159,462,1200);
    add('ferry','Ferryman',316,727,478,864);
    add('net','Net mender',753,1040,616,1103);
    add('knot','Ferry rope',407,568,506,715);
    add('mesh','Willow net',904,823,718,853);
    add('reeds','Crushed reeds',593,480,662,600);
    add('arch','Stone drain',798,382,756,556);
  }else if(room==='sluice'){
    if(!q.down)add('ned','Call to Ned',500,330,518,1114);
    else{
      add('pebbles','Pick up a pebble',119,1308,228,1228);
      add('steps','Wet steps',766,485,800,514);
      add('gate','Tide gate',207,263,301,405);
      add('door','Lamp arch',926,622,857,634);
    }
  }else if(room==='mine'){
    if(q.route!=='rails')add('beast','Stoneback',465,500,474,924);
    else add('rails','Mine tunnel',467,305,475,419);
    add('cart','Ore cart',107,809,263,852);
    add('chain','Hanging chain',109,426,284,588);
    if(crowned)add('rill','King Rill',229,625,309,747);
    add('wheel',q.route==='side'?'Side lift':'Brass wheel',q.route==='side'?835:929,340,752,511);
  }else if(room==='gallery'){
    if(!q.gone){
      add('group','Talk to Ned',433,722,464,999);
      add('moss','Moss',720,781,644,948);
    }
    add('winch','Old winch',353,467,362,709);
    add('dust','Dry passage',115,372,131,516);
    add('tunnel','Wet passage',894,472,883,595);
  }else if(room==='echo'){
    add('ring','Tap the stone ring',501,826,510,923);
    for(const side of ['left','right']){
      const left=side==='left';
      add(side,(left?'Left':'Right')+' pool',left?145:876,681,left?264:754,720);
      add(side+'Door',(left?'Left':'Right')+' arch',left?180:845,366,left?277:732,538);
    }
    if(q.oil&&q.revealed&&!q.mica)add('mica','Silver shard',639,1031,588,979);
  }else if(room==='city'){
    add('edge','Look down',505,984,511,1053);
    if(q.done)add('descend','Down to the street',832,1147,806,1165);
  }else if(room==='quay'){
    if(!q.bridge)add('canalWinch','Winch',354,735,453,854);
    else if(!q.trail)add('danger','Cross the bridge',610,560,610,493);
    else add('stairs','Dark stairs',881,243,873,323);
  }
  if(room!=='cottage'&&room!=='city'){
    const back=Object.keys(rooms)[Object.keys(rooms).indexOf(room)-1];
    const x=room==='bank'?280:501;
    add('back','Back to '+rooms[back],x,1445,x,1371);
  }
  return a;
}

export function hint(room,q){
  if(room==='bank')return !q.prints?'Small boots in the lower mud.':!q.first?'A ferryman and a net mender are here.':
    !q.thread?q.first==='net'?'The net hangs on the tree.':'Look at the knot by the ferry.':
    !q.reeds?'Where did the reeds bend?':'Look past the bent reeds.';
  if(room==='sluice')return !q.down?'Tap the boy across the water.':q.crossed?'The light under the stairs is still warm.':
    'Walk softly, or throw a stone away from the path.';
  if(room==='mine')return q.route?q.route==='side'?'Tap the lift at the end of the planks.':'Tap the tunnel behind the rails.':!q.pin?'Someone left a cart by the water.':'The wheel is above the planks.';
  if(room==='gallery')return q.gone?'Which tunnel has wet stones?':'Tap Ned or Moss to talk.';
  if(room==='echo')return q.lured?'Follow the ripples.':q.revealed?
    q.oil&&!q.mica?'A bright chip on the near rim.':'The empty pool copies light.':
    q.tapped?'Which prints make ripples?':'Tap twice, like Ned on his boat.';
  if(room==='quay')return q.trail?'Follow the tracks to the stairs.':
    q.bridge?'Tap the far end of the bridge.':'Tap the brass wheel on the left.';
  if(room==='city')return q.done?'Follow their light down.':'Go to the rim of the rock.';
  return 'Tap a person or an object to walk over.';
}

// Only a ripple on the same side as the real footsteps is evidence.
export const wetSide=q=>other(q.voice);
