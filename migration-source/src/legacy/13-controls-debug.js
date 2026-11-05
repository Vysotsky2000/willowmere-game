

(function(M){
"use strict";
function action(key,val){
if(["level-vitality","level-skill","train-skill","level-feat"].includes(key)){M.chooseLevel(key,val);return;}
switch(key){
case "close":if(M.pendingSwim){M.cancelRiverSwim();}else{M.close();M.maybeLevel();}break;
case "class":M.selectClass(val);break;
case "accept-cat":M.acceptCat();break;
case "go-tavern":M.close();M.tavern();break;
case "go-forest":M.close();M.forest();break;
case "return-cat":M.returnCat();break;
case "finish-reward":M.close();M.maybeLevel();break;
case "potion-quiz":M.potionQuiz();break;
case "sheet":M.sheet();break;
case "journal":M.journal();break;
case "weather":M.WorldArt.setWeather(val);M.close();break;
case "swim-begin":M.beginRiverSwim();break;
case "swim-cancel":M.cancelRiverSwim();break;
case "walk-spot":M.close();if(M.explore)M.explore.walkToPlace(val);break;
case "job-accept":M.acceptJob();break;
case "job-reward":M.collectJob();break;
case "rest":M.rest();break;
case "buy-armor":M.buyArmor(val);break;
case "buy":M.buy(val);break;
case "fight":M.startBattle(val,"");break;
case "fight-cat":M.startBattle("rat","cat");break;
case "skill":M.skillFromId(val);break;
case "end-battle":M.endBattle();break;
case "reset-prompt":M.resetPrompt();break;
case "reset":M.reset();break;
}
}
document.addEventListener("click",function(e){
var combat=e.target.closest("[data-combat-answer]");
if(combat){M.answerCombat(combat.getAttribute("data-combat-answer"));return;}
var quiz=e.target.closest("[data-quiz-answer]");
if(quiz){M.answerQuiz(quiz.getAttribute("data-quiz-answer"));return;}
var btn=e.target.closest("[data-action]");
if(btn){action(btn.dataset.action,btn.dataset.value||"");return;}
var poi=e.target.closest("[data-spot]");
if(poi)M.visit(poi.dataset.spot);
});
document.querySelectorAll("[data-spot]").forEach(function(poi){
poi.addEventListener("keydown",function(e){
if(e.key==="Enter"||e.key===" "){e.preventDefault();M.visit(poi.dataset.spot);}
});
});
M.$("overlay").addEventListener("click",function(e){
if(e.target===M.$("overlay")&&M.s.started&&!M.battle&&!M.levelling){if(M.pendingSwim)M.cancelRiverSwim();else M.close();}
});
document.addEventListener("keydown",function(e){
if(e.key==="Escape"&&M.s.started&&!M.battle&&!M.levelling){if(M.pendingSwim)M.cancelRiverSwim();else M.close();}
});
M.hud();
if(M.explore)M.explore.init();
if(M.BattleArt)M.BattleArt.init();
if(!M.s.started)M.intro();else M.maybeLevel();
window.addEventListener('pagehide',M.save);
document.addEventListener('visibilitychange',function(){if(document.hidden){M.save();if(M.explore){M.explore.keys={};M.explore.releaseTouch();}}});
window.MathQuestDebug={
getState:function(){return JSON.parse(JSON.stringify(M.s));},
getEnemy:function(){return M.battle?M.battle.id:null;}
};
})(window.MQ);

