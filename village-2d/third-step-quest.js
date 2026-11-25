(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.WillowmereThirdStep=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const rewardGold=4;
 function stage(save){
   if(!save?.story?.gardenRootsComplete||save.testKit)return 'locked';
   const value=save.story.thirdStepRecovery;
   return ['looking','found','returned'].includes(value)?value:'offer';
 }
 function advance(save,action,run){
   const current=stage(save);
   if(action==='accept'&&current==='offer'){save.story.thirdStepRecovery='looking';return true;}
   if(action==='land'&&current==='looking'&&save.story.riverDiveLearned===true&&run?.clapper===true&&run.level?.reachedBed===true&&run.level?.end==='surface'){
     save.story.thirdStepRecovery='found';return true;
   }
   if(action==='return'&&current==='found'){
     save.story.thirdStepRecovery='returned';
     const amount=Number(save.gold);
     save.gold=(Number.isFinite(amount)?Math.max(0,Math.floor(amount)):0)+rewardGold;
     return true;
   }
   return false;
 }
 function hint(save){
   switch(stage(save)){
     case 'offer':return 'At the east riverbank, tap Dive and read the ferryman’s marker.';
     case 'looking':return save.story.riverDiveLearned?'Dive to the third step and lift the brass clapper.':'Practice Dive at the east riverbank first. Reach the glint, then surface.';
     case 'found':return 'At the east riverbank, tap Dive and return the clapper to the marker.';
     default:return '';
   }
 }
 return {stage,advance,hint,rewardGold};
});
