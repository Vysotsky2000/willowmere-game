

(function(M){
"use strict";
var JOBS=[
{name:"Pests in the Orchard",target:"slime",count:1,gold:0,xp:10,story:"The orchard keeper needs a wandering slime driven off the road."},
{name:"Rats on the Road",target:"rat",count:1,gold:0,xp:12,story:"A large rat is scattering the grain carts near the village gates."},
{name:"Bridge Trouble",target:"beetle",count:1,gold:0,xp:16,story:"The bridge guard needs help driving off a moss beetle blocking the crossing."}
];
M.JOBS=JOBS;
M.noticeBoard=function(){
var s=M.s,html='<span class="badge">WILLOWMERE NOTICE BOARD</span><h2>Village Notices</h2>';
if(s.questStage>=3){
html+='<p>The early village jobs are finished. Mara at the Old Stag might have a different kind of problem to discuss.</p>'+M.options([{text:"Back to the village",action:"close"}]);
M.open(html,true);return;
}
var job=JOBS[s.questStage];
html+='<div class="feature"><strong>'+M.esc(job.name)+'</strong><small>'+M.esc(job.story)+'</small></div>';
if(s.activeJob===null){
html+='<p>This is optional. You can keep wandering and earning coins without accepting anything.</p>';
html+=M.options([{text:"Accept this simple battle job",action:"job-accept"},{text:"Not now",action:"close",muted:true}]);
}else if(s.jobProgress>=job.count){
html+='<div class="result"><b>Task completed!</b><p>Collect '+job.gold+' gold and '+job.xp+' XP.</p></div>';
html+=M.options([{text:"Collect your reward",action:"job-reward"},{text:"Later",action:"close",muted:true}]);
}else{
html+='<p>You have defeated '+s.jobProgress+' of '+job.count+' '+job.target+' enemies. Keep walking and more creatures will appear.</p>';
html+=M.options([{text:"Continue exploring",action:"close"}]);
}
M.open(html,true);
};
M.acceptJob=function(){
var s=M.s;
if(s.questStage>=3||s.activeJob!==null)return;
s.activeJob=s.questStage;s.jobProgress=0;M.save();M.hud();
M.speak("Town notice keeper","🧔","No rush, adventurer. Those creatures appear along the roads whenever you take a stroll. Defeat the creature and come back for your reward.",
[{text:"I'll explore the roads",action:"close"}]);
};
M.collectJob=function(){
var s=M.s,job=JOBS[s.questStage];
if(!job||s.activeJob!==s.questStage||s.jobProgress<job.count)return;
s.gold+=job.gold;M.gainXP(job.xp);
s.activeJob=null;s.jobProgress=0;s.questStage++;
if(s.questStage===3)s.quest="none";
M.save();M.hud();
var message=s.questStage===3?"The village jobs are complete. The innkeeper now has a different kind of request, but you may explore as long as you like.":"The next notice will be here when you want more work.";
M.open('<div class="intro"><div class="mark">🏅</div><span class="badge">JOB COMPLETED</span><h2>'+M.esc(job.name)+'</h2><p>'+message+'</p><div class="result">+'+job.gold+' gold · +'+job.xp+' XP</div></div>'+
M.options([{text:"Return to village",action:"finish-reward"}]),false);
};
var originalTavern=M.tavern;
M.tavern=function(){
if(M.s.quest==="locked"){
M.speak("Mara the innkeeper","👩‍🦰","Welcome to the Old Stag. Travelers are always welcome by our fire. You're free to explore—nothing urgent needs doing.",
[{text:"A room for the night",action:"rest"},{text:"Thanks, I'll explore",action:"close",muted:true}],
{icon:"🍲",text:"Warm food and a quiet table."});
return;
}
originalTavern();
};
var originalAlchemist=M.alchemist;
M.alchemist=function(){
if(M.s.quest==="locked"){
M.speak("Selene the alchemist","🧙‍♀️","Hello, young traveler. I've been collecting herbs by the stream. There will be plenty of time for experiments later.",
[{text:"Goodbye",action:"close"}]);
return;
}
originalAlchemist();
};
var originalBridge=M.bridge;
M.bridge=function(){
if(M.s.roamWins<5){
M.speak("Bridge keeper","🧓","The stream is high today. The village lanes are safe for practicing with little creatures. The wider world can wait.",
[{text:"I'll explore nearby",action:"close"}]);
return;
}
originalBridge();
};
var originalTower=M.tower;
M.tower=function(){
if(M.s.roamWins<5){
M.speak("The old tower","🏰","The broken tower waits quietly beyond the lane. You feel you're not yet ready to explore it.",
[{text:"Leave it for another day",action:"close"}]);
return;
}
originalTower();
};
var originalForest=M.forest;
M.forest=function(){
if(M.s.quest==="locked")M.speak("The Forest Path","🌲","The trees rustle softly. A small creature could emerge from the brush at any moment. Explore on foot to find one.",
[{text:"Continue exploring",action:"close"}]);
else originalForest();
};
var originalVisit=M.visit;
M.visit=function(spot){
if(spot==="board"){
if(M.battle||M.levelling||!M.$("overlay").classList.contains("hidden"))return;
M.noticeBoard();return;
}
originalVisit(spot);
};
var originalVictory=M.victory;
M.victory=function(){
var s=M.s,b=M.battle;
if(!b||M.battleDone)return;
b.questVictory=!!(b.source==="roam"&&s.activeJob===s.questStage&&JOBS[s.questStage]&&JOBS[s.questStage].target===b.id&&s.jobProgress<JOBS[s.questStage].count);
if(b.questVictory)s.questWins++;else if(b.source==="roam")s.streetWins++;
if(b&&b.source==="roam"){
s.roamWins=(Number(s.roamWins)||0)+1;
if(s.activeJob!==null&&s.activeJob===s.questStage){
var job=JOBS[s.questStage];
if(job&&job.target===b.id)s.jobProgress=Math.min(job.count,s.jobProgress+1);
}
}
M.save();originalVictory();
if(s.activeJob!==null&&s.jobProgress>=JOBS[s.questStage].count){
M.toast("Village job completed! Visit the notice board.");
}else if(s.roamWins===5&&s.questStage===0){
M.toast("A new village notice is available whenever you're ready.");
}
};
})(window.MQ);

