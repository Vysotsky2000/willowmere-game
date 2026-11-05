

/* Walk-into-water swimming: two short math questions, d20 Swim check,
   safe-bank return on a failed check. No automatic open-world water access. */
(function(M){
'use strict';
var W=M.WorldArt,X=M.explore;
function bankTarget(){
 var s=M.s,p=W.unproject(s.worldX,s.worldY);
 var goalV=p.v<20?22.36:19.64;
 var candidates=[0,.35,-.35,.7,-.7,1,-1,1.4,-1.4];
 var best=null,score=Infinity;
 for(var i=0;i<candidates.length;i++){
  var u=p.u+candidates[i],e=W.project(u,goalV);
  if(!W.canWalk(e.x,e.y))continue;
  var sc=Math.abs(candidates[i]);
  if(sc<score){score=sc;best=e;}
 }
 return best;
}
M.offerRiverSwim=function(){
 if(M.battle||M.levelling||M.pendingSwim)return;
 var target=bankTarget();
 if(!target){M.toast('The current is too dangerous here. Try another bank.',1100);
  X.swimPromptCooldown=(typeof performance!=='undefined'?performance.now():0)+1800;return;}
 if(X.releaseTouch)X.releaseTouch();
 X.waypoints=[];X.targetSpot=null;
 M.pendingSwim={fromX:M.s.worldX,fromY:M.s.worldY,toX:target.x,toY:target.y,
    roll:M.dice(20),bonus:M.skillBonus('Swim'),dc:11};
 M.open('<span class="badge">RIVER CROSSING</span><h2>Swim across the stream?</h2>'+
  '<p>The stream is shallow near the shore, but its current is strong. Answer a multiplication question, then roll a d20 Swim check. You will return safely to the bank if the check fails.</p>'+
  M.options([{text:'Enter the water',action:'swim-begin'},
  {text:'Stay on the bank',action:'swim-cancel',muted:true}]),true);
};
M.cancelRiverSwim=function(){
 M.pendingSwim=null;M.pendingQuiz=null;M.close();
 X.swimPromptCooldown=(typeof performance!=='undefined'?performance.now():0)+1200;
};
M.beginRiverSwim=function(){
 var p=M.pendingSwim;if(!p)return;
 var a=2+M.dice(6),b=2+M.dice(7);
 M.pendingQuiz={kind:'swim-stroke',a:a,b:b,correct:a*b};
 M.open('<span class="badge">SWIM · STROKE 1/2</span><h2>Find your rhythm</h2>'+
 '<p>One good stroke against the current. Solve the multiplication to continue.</p>'+
 '<div class="math-box"><div class="equation">'+a+' × '+b+' = ?</div></div>'+
 M.answerButtons(a*b,'data-quiz-answer')+'<div id="quiz-status"></div>',true);
};
var previousAnswerQuiz=M.answerQuiz;
M.answerQuiz=function(value){
 var q=M.pendingQuiz,p=M.pendingSwim;
 if(!p||!q||!/^swim-/.test(q.kind))return previousAnswerQuiz(value);
 if(Number(value)!==q.correct){
  var status=M.$('quiz-status');if(status)status.innerHTML='<p class="warning">Try again. Take your time; the river will wait.</p>';
  return;
 }
 if(q.kind==='swim-stroke'){
  var b=p.bonus,r=p.roll,total=r+b;
  M.pendingQuiz={kind:'swim-roll',correct:total};
  M.open('<span class="badge">SWIM · D20 SKILL CHECK</span><h2>Hold your course</h2>'+
  '<p>Your Swim skill helps resist the current. Add the d20 roll and your skill bonus.</p>'+
  '<div class="math-box"><div class="equation">'+r+' '+(b<0?'− ':'+ ')+Math.abs(b)+' = ?</div>'+
  '<small>D20: '+r+' · Swim bonus: '+M.signed(b)+' · Difficulty: '+p.dc+'</small></div>'+
  M.answerButtons(total,'data-quiz-answer')+'<div id="quiz-status"></div>',true);
  return;
 }
 if(q.kind==='swim-roll'){
  var passed=p.roll+p.bonus>=p.dc;
  M.pendingQuiz=null;M.pendingSwim=null;M.close();
  if(passed){
    var now=(typeof performance!=='undefined'?performance.now():0);
    X.swimMotion={x0:p.fromX,y0:p.fromY,x1:p.toX,y1:p.toY,started:now,duration:1300};
    X.encounterCooldown=now+3000;X.waypoints=[];X.targetSpot=null;
    if(!M.s.completed.swimCrossing){M.s.completed.swimCrossing=true;M.gainXP(4);}
    else M.gainXP(1);
    M.toast('Swim check passed!',700);
  }else{
    X.swimPromptCooldown=(typeof performance!=='undefined'?performance.now():0)+1500;
    M.s.hp=Math.max(1,M.s.hp);M.gainXP(1);
    M.toast('The current pushes you safely back to shore.',1300);
  }
  M.save();M.hud();return;
 }
};
})(window.MQ);

