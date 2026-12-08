// The flame is part of the painted atlas. These anchors locate its light pool
// on the same pose used for the walker or seated rider.
(function () {
  function riderPose(hero) {
    const right = hero.face === 'right';
    return {x:hero.x + (right ? -3 : 3), y:hero.y - 24, face:right ? 'right' : 'left', row:1, frame:1};
  }
  function flame(hero, mounted) {
    const pose = mounted ? riderPose(hero) : hero;
    const side = {down:-8, up:9, left:-11, right:11}[pose.face] ?? -8;
    return {x:pose.x + side, y:pose.y - 44};
  }
  function lightMode(key) {
    try {
      const mode = localStorage.getItem(key + '-west-forest-light-v1');
      if (mode === 'daylight' || mode === 'moonlit') return mode;
    } catch {}
    return 'torchlit';
  }
  function saveLight(key, mode) {
    try {
      const item = key + '-west-forest-light-v1';
      if (mode === 'torchlit') localStorage.removeItem(item);
      else localStorage.setItem(item, mode);
      return true;
    } catch { return false; }
  }
  function shade(ctx, at, left, top, width, height, strength = 1) {
    const gradient = ctx.createRadialGradient(at.x, at.y, 10, at.x, at.y, 187);
    for (const [stop, opacity] of falloff) gradient.addColorStop(stop, 'rgba(2,7,16,' + opacity + ')');
    ctx.save();
    ctx.globalAlpha *= strength;
    ctx.fillStyle = gradient;
    ctx.fillRect(left, top, width, height);
    ctx.restore();
  }
  const falloff = [[0,0],[.23,.025],[.44,.19],[.66,.60],[.87,.87],[1,.94]];
  const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
  function pace(save,mounted,footSpeed=150){
    if(mounted)return 235*clamp(1+.085*(rideRank(save)-1),.915,1.51);
    const dex=Number(save?.stats?.DEX ?? 10);
    return footSpeed*clamp(1+.035*((Number.isFinite(dex)?dex:10)-10),.76,1.35);
  }
  function rideRank(save){
    const value=Number(save?.skills?.Ride ?? 0);
    return Number.isFinite(value)?clamp(Math.floor(value),0,99):0;
  }
  function impact(ride,canter,random=Math.random){
    const raw=Number(ride);
    const bonus=Number.isFinite(raw)?clamp(Math.floor(raw),0,8):0;
    const die=clamp(1+Math.floor(random()*20),1,20),dc=canter?12:9;
    return {die,bonus,dc,stayed:die+bonus>=dc};
  }
  function impactText(result,remount='Tap Mount to get back on.'){
    return 'Ride check: '+result.die+' + '+result.bonus+' vs '+result.dc+'. '+
      (result.stayed?'You stay in the saddle.':'You fall off. '+remount);
  }
  function contact(){
    let blockedFor=0,latched=false,since=-Infinity;
    return (dt,moved,stride,now)=>{
      if(stride<=0||moved>=stride*.35){blockedFor=0;latched=false;return false;}
      if(latched||now-since<1300)return false;
      blockedFor+=dt;
      if(blockedFor<.16)return false;
      blockedFor=0;latched=true;since=now;return true;
    };
  }
  const api = {riderPose, flame, lightMode, saveLight, shade, falloff, pace, rideRank, impact, impactText, contact};
  if (typeof window !== 'undefined') window.WillowmereWoodlandTravel = api;
  if (typeof module !== 'undefined') module.exports = api;
})();
