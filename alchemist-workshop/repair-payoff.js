/* Repair grants are separate from chase, brewing, and the missing-girl story. */
(function(root){
  'use strict';
  const actions=Object.freeze({
    catch2:Object.freeze({silver:3,xp:8,done:'The extract is saved.',thanks:'“That was my last good extract. Now I can brew again.”'}),
    attic:Object.freeze({silver:4,xp:10,done:'Every bottle is safe.',thanks:'“The rack will hold now. I can put the medicines back.”'}),
    cellar:Object.freeze({silver:4,xp:10,done:'The pressure falls. The pipes hold.',thanks:'“The cellar won’t flood now. You saved my supplies.”'}),
    refuge:Object.freeze({silver:7,xp:16,done:'The chain runs free. The grate holds open.',thanks:'“The way out is clear. I won’t be trapped down there again.”'})
  });
  const done=(s,id)=>Object.hasOwn(actions,id)&&s?.story?.alchemistRepairs?.[id]===true;
  function earn(s,id){
    if(!s||!Object.hasOwn(actions,id))return null;
    const action=actions[id];
    if(done(s,id))return {...action,earned:false};
    ((s.story||={}).alchemistRepairs||={})[id]=true;
    s.silver=(Number(s.silver)||0)+action.silver;
    s.xp=(Number(s.xp)||0)+action.xp;
    return {...action,earned:true};
  }
  const api=Object.freeze({actions,done,earn});
  root.WillowmereRepairPayoff=api;
  if(typeof module==='object'&&module.exports)module.exports=api;
})(globalThis);
