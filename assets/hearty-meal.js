/* A meal helps only Constitution saves, not health, leveling or poison treatment. */
(function(root){
  'use strict';
  const bonus=2,duration=3;
  function remaining(s){
    const n=s?.heartyMeal?.left;
    return s?.testKit||!Number.isSafeInteger(n)?0:Math.min(duration,Math.max(0,n));
  }
  function arm(s){
    if(!s||s.testKit||remaining(s))return false;
    s.heartyMeal={left:duration};
    return true;
  }
  function use(s){
    const left=remaining(s);
    if(!left)return 0;
    if(left===1)delete s.heartyMeal;
    else s.heartyMeal={left:left-1};
    return bonus;
  }
  const api=Object.freeze({bonus,duration,remaining,arm,use});
  root.WillowmereHeartyMeal=api;
  if(typeof module==='object'&&module.exports)module.exports=api;
})(globalThis);
