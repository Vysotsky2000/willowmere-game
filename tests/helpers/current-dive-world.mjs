import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import dive from '../../village-2d/river-dive.js';
import wraith from '../../village-2d/river-wraith.js';
import step from '../../village-2d/third-step-quest.js';
import current from '../../village-2d/current-dive.js';
const source=readFileSync(new URL('../../village-2d/index.html',import.meta.url),'utf8');
export function diveWorld(seed={}, delayedEntry=false){
 const button={},returnClapper={},sheetShade={hidden:true},hero={...dive.spot};
 let state=structuredClone({story:{},skills:{Swim:4},gold:12,xp:3,inventory:{riverPerch:true},...seed});
 let key='hero-1',writes=0,positionWrites=0,html='',active=null,pending=null,entry=null,failNextSave=false;
 const scope={
  hero,sheetShade,message:{textContent:'Riverbank: Fish, Swim or Dive.'},clapperArrivalCue:'Tap Return clapper.',
  villageArrivalHint:()=> 'Riverbank: Fish, Swim or Dive.',swimChecking:false,divePlaying:false,wraithRun:null,stepMarkerKey:null,saves:null,
  window:{
   WillowmereDive:dive,WillowmereWraith:wraith,WillowmereThirdStep:step,
   WillowmereInventory:{changeIngredient(s,k,n){s.inventory[k]=(s.inventory[k]||0)+n;}},
   WillowmereCurrentDiveView:{open(options){active={options,run:current.create(options)};}},
   WillowmereRiverEntry:{play(options){entry=options;pending=options.onDone;if(!delayedEntry)pending('played');}}
  },
  document:{querySelector:s=>s==='#return-clapper'?returnClapper:button},profiles:{saveKey:()=>key},navigator:{},litCanvas:{},
  readProgress:()=>structuredClone(state),saveProgress:s=>{if(failNextSave){failNextSave=false;return false;}state=structuredClone(s);writes++;return true;},
  searchAvailable:()=>sheetShade.hidden&&!scope.swimChecking,free:()=>true,lineFree:()=>true,
  saveVillagePosition(){positionWrites++;state.villagePosition={x:hero.x,y:hero.y};},
  preparedHeroAtlas(){},cancelWalk(){},joystick:{reset(){}},pressed:new Set(),keyDirs:new Set(),horrorAudio:{enabled:()=>false},
  sheetContent:{querySelector:()=>null},
  openSheet(value){scope.wraithRun=scope.stepMarkerKey=null;sheetShade.hidden=false;html=value;},
  closeSheet(){scope.wraithRun=scope.stepMarkerKey=null;sheetShade.hidden=true;html='';}
 };
 const start=source.indexOf('    const dive=');
 vm.runInNewContext(source.slice(start,source.indexOf('    const fishing=',start)),scope);
 function correct(){
  const q=active.run.view().question;const [a,s,b]=q.text.split(' ');
  return active.run.answer(s==='×'?a*b:s==='+'?Number(a)+Number(b):a-b);
 }
 function finish(){
  const token=active;active=null;
  token.options.onDone({outcome:token.run.view().phase,run:token.run.view()});
  return token.options.onDone;
 }
 return {
  scope,button,hero,correct,finish,
  close:()=>scope.closeSheet(),select:s=>{key=s;},
  resolveEntry:reason=>pending(reason),
  get entry(){return entry;},get active(){return active;},get html(){return html;},get state(){return state;},
  rejectNextSave(){failNextSave=true;},get writes(){return writes;},get positionWrites(){return positionWrites;},
  toBed(){if(active.run.view().phase==='practice')correct();for(let i=0;i<4;i++)correct();},
  surface(){active.run.ascend();correct();correct();return finish();},
  marker(){const cb=active.options.onMarker;active=null;cb();},
  wraith(){const cb=active.options.onWraith;active=null;cb();}
 };
}
