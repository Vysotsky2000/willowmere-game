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
  const api = {riderPose, flame, lightMode, saveLight, shade, falloff};
  if (typeof window !== 'undefined') window.WillowmereWoodlandTravel = api;
  if (typeof module !== 'undefined') module.exports = api;
})();
