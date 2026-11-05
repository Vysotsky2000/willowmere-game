

(function(M){
"use strict";
M.tavern=function(){
var q=M.s.quest;
if(q==="none") M.speak("Mara the innkeeper","👩‍🦰","My cat Bramble went missing in the forest. I am worried about him. Will you help?",[{text:"I'll find your cat.",action:"accept-cat"},{text:"Not yet.",action:"close",muted:true}],{icon:"🐈",text:"Bramble, the missing cat"});
if(q==="search") M.speak("Mara the innkeeper","👩‍🦰","Ask Selene in the blue-roofed house for a scent-tracking tincture.",[{text:"I'll visit the alchemist.",action:"close"},{text:"Rest here",action:"rest",muted:true}],{icon:"🐈",text:"Missing!"},{icon:"🧙‍♀️",title:"Selene the alchemist",text:"The blue-roofed house on the right."});
if(q==="tonic") M.speak("Mara the innkeeper","👩‍🦰","Your green tracking tincture is ready! Follow the glowing trail into the woods.",[{text:"Go to the forest",action:"go-forest"},{text:"Rest first",action:"rest",muted:true}],{icon:"🐾",text:"Follow the scent."});
if(q==="found") M.speak("Mara the innkeeper","👩‍🦰","Bramble! You found him! Please take this reward.",[{text:"Return Bramble safely",action:"return-cat"}],{icon:"🐈",text:"Safe at last."});
if(q==="done") M.speak("Mara the innkeeper","👩‍🦰","Bramble sleeps by the hearth. The woods still hold mysteries. A bed costs two coins.",[{text:"Rest here",action:"rest"},{text:"Goodbye",action:"close",muted:true}],{icon:"🐈",text:"Bramble is home."});
};
M.acceptCat=function(){
M.s.quest="search";M.save();M.hud();
M.speak("Mara the innkeeper","👩‍🦰","Thank you. First find Selene, the alchemist. Her tracking potion will let you follow Bramble's scent.",[{text:"Find the alchemist",action:"close"}],{icon:"🐈",text:"Find Bramble"},{icon:"🧙‍♀️",title:"Selene",text:"Blue roof, east of the village square."});
};
M.alchemist=function(){
var q=M.s.quest;
if(q==="search") M.speak("Selene the alchemist","🧙‍♀️","For the tracking tincture I need three bottles, each with four drops of moonwater. Can you measure them?",[{text:"Measure the potion",action:"potion-quiz"},{text:"Later",action:"close",muted:true}],{icon:"🧪",text:"Scent tracking tincture"});
else if(q==="tonic") M.speak("Selene the alchemist","🧙‍♀️","Hold the bottle near the ground. It glows when Bramble has passed.",[{text:"Follow the trail",action:"go-forest"},{text:"Goodbye",action:"close",muted:true}],{icon:"🧪",text:"The bottle glows."});
else M.speak("Selene the alchemist","🧙‍♀️","Every potion is a little equation. If you need help, try the Old Stag tavern.",[{text:"Thank you",action:"close"}],{icon:"⚗️",text:"Bubbling tinctures"});
};
M.potionQuiz=function(){
M.pendingQuiz={kind:"potion",correct:12};
M.open('<span class="badge">ALCHEMY</span><h2>Measure the Moonwater</h2><p>Three bottles need four drops each.</p><div class="math-box"><div class="equation">3 × 4 = ?</div></div>'+M.answerButtons(12,"data-quiz-answer")+'<div id="quiz-status"></div>',true);
};
M.foundCat=function(){
M.s.quest="found";M.save();M.hud();
M.speak("Bramble","🐈","Meow! Bramble emerges from behind a log. He is frightened but unharmed, and lets you carry him home.",[{text:"Take Bramble to the tavern",action:"go-tavern"}],{icon:"🐈",text:"Rescued!"});
};
M.returnCat=function(){
if(M.s.quest!=="found")return;
M.s.quest="done";M.s.gold+=12;M.gainXP(14);M.save();M.hud();
M.open('<div class="intro"><div class="mark">🐈</div><span class="badge">QUEST COMPLETE</span><h2>The Missing Cat</h2><p>Bramble curls up beside the fire. Mara thanks you for saving him.</p><div class="result">+12 gold · +14 XP</div></div>'+M.options([{text:"Continue exploring",action:"finish-reward"}]),false);
};
M.forest=function(){if(M.s.quest==="tonic")M.skillCheck("cat","Spot",10,"The potion glows beside a fallen tree. Which tracks belong to Bramble?");else M.startBattle("rat","forest");};
M.bridge=function(){
M.speak("Bridge keeper","🧓","A goblin blocks the crossing and a bandit watches the road. You could also try swimming.",[{text:"Challenge the goblin",action:"fight",value:"goblin"},{text:"Practice a Swim check",action:"skill",value:"river"},{text:"Fight the bandit",action:"fight",value:"bandit"},{text:"Go back",action:"close",muted:true}]);
};
M.tower=function(){
M.speak("The old tower","🏰","A locked door guards an ancient stairway. Farther inside waits an armored sentinel. Be careful.",[{text:"Try opening the lock",action:"skill",value:"lock"},{text:"Fight the sentinel",action:"fight",value:"knight"},{text:"Go back",action:"close",muted:true}]);
};
M.stable=function(){
M.speak("Stable master","🐴","A steady rider must keep balanced when a horse jumps. Care to practice?",[{text:"Try a Ride skill check",action:"skill",value:"ride"},{text:"Goodbye",action:"close",muted:true}]);
};
M.skillFromId=function(id){
var data={
river:["Swim",12,"The stream runs quickly. Can you swim to the far bank?"],
lock:["Open Lock",15,"The rusty lock clicks. One last pin is stuck."],
ride:["Ride",11,"Your horse approaches a fallen branch. Stay balanced!"],
climb:["Climb",13,"The old stone tower wall has narrow handholds."]
};
if(data[id])M.skillCheck(id,data[id][0],data[id][1],data[id][2]);
};
M.skillCheck=function(id,skill,dc,description){
var roll=M.dice(20),bonus=M.skillBonus(skill),total=roll+bonus;
M.pendingQuiz={kind:"skill",id:id,skill:skill,dc:dc,roll:roll,bonus:bonus,correct:total};
M.open('<span class="badge">D20 SKILL CHECK</span><h2>'+M.esc(skill)+'</h2><p>'+M.esc(description)+'</p><div class="math-box"><div class="equation">'+roll+' '+(bonus<0?"− ":"+ ")+Math.abs(bonus)+' = ?</div><small>Dice: '+roll+' · Bonus: '+M.signed(bonus)+' · Difficulty: '+dc+'</small></div>'+M.answerButtons(total,"data-quiz-answer")+'<div id="quiz-status"></div>',true);
};
M.answerQuiz=function(value){
var q=M.pendingQuiz;if(!q)return;
if(Number(value)!==q.correct){M.$("quiz-status").innerHTML='<p class="warning">Try the calculation again. The dice do not change.</p>';return;}
M.pendingQuiz=null;
if(q.kind==="potion"){
M.s.quest="tonic";M.gainXP(2);M.save();M.hud();
M.speak("Selene the alchemist","🧙‍♀️","Exactly twelve drops! Here is your scent-tracking tincture. The green glow will lead you to Bramble.",[{text:"Find the cat in the forest",action:"go-forest"}],{icon:"🧪",text:"Tincture acquired!"});return;
}
if(q.kind!=="skill")return;
var s=M.s,passed=q.correct>=q.dc;
if(!s.answeredSkills[q.id]){s.answeredSkills[q.id]=true;M.gainXP(1);}
if(passed&&q.id==="cat"){M.foundCat();return;}
var html='<span class="badge">'+M.esc(q.skill.toUpperCase())+' CHECK</span><h2>'+(passed?"Success!":"The check failed.")+'</h2><div class="math-box"><div class="equation">'+q.roll+' '+(q.bonus<0?"− ":"+ ")+Math.abs(q.bonus)+' = '+q.correct+'</div><small>Difficulty '+q.dc+'</small></div>';
if(passed){
if(!s.completed[q.id]){var coins=q.id==="river"?4:(q.id==="ride"?3:6),xp=q.id==="lock"?5:3;s.completed[q.id]=true;s.gold+=coins;M.gainXP(xp);html+='<p class="result">You found '+coins+' coins and earned '+xp+' XP!</p>';}
else html+='<p class="result">Success! You have already collected this reward.</p>';
html+=q.id==="lock"?M.options([{text:"Climb the inner stairs",action:"skill",value:"climb"},{text:"Return",action:"close",muted:true}]):M.options([{text:"Return to village",action:"close"}]);
}else{
html+='<p class="warning">'+(q.id==="cat"?"You lose the trail and startle a forest rat. Beat it to find Bramble.":"You can try again after you improve your skills.")+'</p>';
html+=q.id==="cat"?M.options([{text:"Face the rat",action:"fight-cat"},{text:"Retreat",action:"close",muted:true}]):M.options([{text:"Return to village",action:"close"}]);
}
M.save();M.hud();M.open(html,false);
};
M.visit=function(spot){
if(M.battle||M.levelling||!M.$("overlay").classList.contains("hidden"))return;
if(spot==="tavern")M.tavern();
if(spot==="alchemist")M.alchemist();
if(spot==="smith")M.smith();
if(spot==="forest")M.forest();
if(spot==="bridge")M.bridge();
if(spot==="tower")M.tower();
if(spot==="stable")M.stable();
};
})(window.MQ);

