// The same articulated painting appears in the fight and the stolen memory.
(function (root) {
  'use strict';
  let painting;
  function load(onError) {
    if (!painting) {
      painting = new Image();
      painting.onerror = onError || null;
      painting.src = '/combat/memory-thief-v1.svg';
    }
    return painting;
  }

  // Atlas coordinates are half the original painter's coordinates.
  // Each finger retains its own painted contour and pivots at its knuckle.
  const digits = [
    {art:[1056,144,118,28,6,330], knuckle:[111,342]},
    {art:[1056,240,98,38,6,346], knuckle:[96,352]},
    {art:[1056,336,90,44,18,354], knuckle:[99,357]},
    {art:[1056,432,60,44,56,356], knuckle:[109,361]},
    {art:[1056,528,74,50,82,344], knuckle:[147,356]}
  ];
  const windows = [
    [1232,144,66,78,544,304],
    [1232,248,58,76,584,448],
    [1232,352,60,78,548,602]
  ];
  const body = [16,16,1024,1536,0,0];
  const palm = [1056,16,226,96,94,330];

  function paint(ctx, image, [u,v,w,h,x,y]) {
    ctx.drawImage(image,u/2,v/2,w/2,h/2,x,y,w,h);
  }

  // Return attachment points in the caller's coordinate space. This also
  // works on a scaled canvas (e.g. a mobile screen with fractional DPR).
  function draw(ctx, {x,y,height,time=0,reach=0,empowered=false,quiet=false,alpha=1}) {
    const image = load();
    const t = quiet ? 0 : time / 1000;
    const extension = Math.max(0, Math.min(1, reach));
    const scale = height / 1536;
    const widthScale = scale * (empowered ? 1.075 : 1);
    const bob = quiet ? 0 : Math.sin(t * .81) * height * .004;
    const lean = -.035 * extension + (quiet ? 0 : Math.sin(t * .57) * .007);
    const wrist = -.045 * extension + (quiet ? 0 : Math.sin(t * .93) * .025);
    const armStretch = 1 + .62 * extension;
    const knuckleAngle = i => (quiet ? 0 : Math.sin(t * (1.25 + .16*i) + i*1.26) * .068) +
      (i === 0 ? .045 : -.035 * i) * extension;
    const fingerStretch = i => 1 + extension * (.62 - .07*i);
    function rotate(dx,dy,angle) {
      return [dx*Math.cos(angle)-dy*Math.sin(angle),dx*Math.sin(angle)+dy*Math.cos(angle)];
    }
    function onScreen(px,py) {
      const [dx,dy] = rotate(px-530,py-1529,lean);
      return {x:x+dx*widthScale,y:y+bob+dy*scale};
    }
    const [knuckleX,knuckleY] = digits[0].knuckle;
    const [tipX,tipY] = rotate((10-knuckleX)*fingerStretch(0),352-knuckleY,knuckleAngle(0));
    const [handX,handY] = rotate((knuckleX+tipX-307)*armStretch,knuckleY+tipY-397,wrist);
    const anchors = {hand:onScreen(307+handX,397+handY),heart:onScreen(565,331)};
    if (!image.complete || !image.naturalWidth) return anchors;

    ctx.save();
    ctx.globalAlpha *= alpha * (empowered ? .98 : .87);
    ctx.translate(x,y+bob);
    ctx.scale(widthScale,scale);
    ctx.rotate(lean);
    ctx.translate(-530,-1529);

    // Curl in a stagger, then open the joints as the wrist reaches.
    ctx.save();
    ctx.translate(307,397);
    ctx.rotate(wrist);
    ctx.scale(armStretch,1);
    ctx.translate(-307,-397);
    for (let i=digits.length-1;i>=0;i--) {
      const digit=digits[i], [kx,ky]=digit.knuckle;
      ctx.save();
      ctx.translate(kx,ky);
      ctx.rotate(knuckleAngle(i));
      ctx.scale(fingerStretch(i),1);
      ctx.translate(-kx,-ky);
      paint(ctx,image,digit.art);
      ctx.restore();
    }
    paint(ctx,image,palm);
    ctx.restore();
    paint(ctx,image,body);

    // Fragments move behind the veil. Keep their light local to the ribs.
    if (empowered) {
      ctx.save();
      ctx.globalCompositeOperation='lighter';
      ctx.drawImage(image,528,432,147.5,192.5,192,0,590,770);
      ctx.restore();
    }
    windows.forEach((art,i) => {
      const phase=t*.54+i*2.15;
      const dx=quiet?0:Math.sin(phase)*(empowered?13:7);
      const dy=quiet?0:Math.sin(phase*.71+i)*(empowered?20:14);
      ctx.save();
      ctx.globalAlpha *= (empowered?.89:.63)+(quiet?0:.10*Math.sin(phase));
      ctx.translate(dx,dy);
      paint(ctx,image,art);
      ctx.restore();
    });
    if (empowered) {
      ctx.save();
      ctx.translate(544,274+(quiet?0:Math.sin(.68*t)*5));
      ctx.rotate(-.30);
      ctx.globalAlpha *= .95;
      ctx.drawImage(image,528,330,101.5,73,-46,-32,93,67);
      ctx.restore();
    }
    ctx.restore();
    return anchors;
  }
  root.WillowmereMemoryThiefArt = Object.freeze({load,draw});
})(window);
