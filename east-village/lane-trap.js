/* The lane is one shared trap: the Stalker's flood gives the hero a way
   to put out the Briar's coals. The chapter still owns the entire payout. */
(function (root) {
  'use strict';

  function paintWater(canvas, open) {
    // Reflections sit on the painted cobbles. Leave an unpainted channel
    // through the ripples when the player finds the exposed stones.
    const ctx = canvas.getContext('2d');
    const {width, height} = canvas;
    ctx.clearRect(0, 0, width, height);
    ctx.save();
    const water = ctx.createLinearGradient(0, 0, 0, height);
    water.addColorStop(0, 'rgba(24,62,69,0)');
    water.addColorStop(.24, 'rgba(38,91,97,.42)');
    water.addColorStop(.72, 'rgba(22,67,81,.57)');
    water.addColorStop(1, 'rgba(36,71,77,0)');
    ctx.fillStyle = water;
    ctx.fillRect(0, 0, width, height);
    // A repeatable, irregular broken surface. These are highlights, not counters.
    let seed = 113;
    function noise() {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    }
    for (let i = 0; i < 460; i++) {
      const t = noise(), x = noise() * width, y = t * height;
      const length = (3 + noise() * 33) * (.28 + 1.25*t);
      const shine = (.13 + noise()*.5) * Math.sin(t*Math.PI);
      ctx.strokeStyle = 'rgba(163,210,210,' + shine + ')';
      ctx.lineWidth = .55 + t * 1.6;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + length*.52, y - .8 - t*1.6, x + length, y + noise()*1.7);
      ctx.stroke();
    }
    if (open) {
      // Let the actual painted paving show through. Dry stone tops get
      // larger towards the hero, with narrow wet gaps between them.
      const stones = [
        [.79,.07,.07,.06], [.73,.17,.08,.065], [.68,.28,.09,.07],
        [.59,.40,.105,.08], [.52,.54,.12,.09], [.41,.69,.14,.10],
        [.29,.86,.16,.12], [.16,1.05,.19,.14]
      ];
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = '#000';
      ctx.filter = 'blur(2px)';
      for (const [cx,cy,rx,ry] of stones) {
        ctx.beginPath();
        for (let i=0; i<20; i++) {
          const angle = 2*Math.PI*i/20;
          const grain = .87 + noise()*.2;
          const x = width*(cx + Math.cos(angle)*rx*grain);
          const y = height*(cy + Math.sin(angle)*ry*grain - Math.cos(angle)*ry*.19);
          if (i===0) ctx.moveTo(x,y);
          else ctx.lineTo(x,y);
        }
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function paintCoals(canvas) {
    // Broken threads of fire show through a single bed of ash. The bed
    // indicates where to splash without drawing countable answers.
    const ctx = canvas.getContext('2d');
    ctx.save();
    ctx.scale(canvas.width/240, canvas.height/100);
    ctx.rotate(-.07);
    let seed = 41;
    const random = () => (seed = seed*16807%2147483647)/2147483647;
    const glow = ctx.createRadialGradient(120,58,4,120,58,102);
    glow.addColorStop(0,'#dd742b77');
    glow.addColorStop(.48,'#bb512544');
    glow.addColorStop(1,'#76381300');
    ctx.save(); ctx.translate(0,29); ctx.scale(1,.50);
    ctx.fillStyle = glow; ctx.fillRect(0,-50,240,230); ctx.restore();
    for (let i=0; i<175; i++) {
      const along=random(), spread=Math.sin(Math.PI*along);
      const x=18+201*along, y=86-52*along+(random()-.5)*35*spread;
      ctx.fillStyle=['#311c18','#713322','#ba4d26','#e17430','#ffb254'][Math.floor(random()*5)];
      ctx.beginPath();
      ctx.ellipse(x,y,1+random()*5, .45+random()*1.7,-.15,0,Math.PI*2); ctx.fill();
    }
    ctx.restore();
  }

  function start(ctx) {
    const {stage, props, actions, tell} = ctx;
    const ground = document.createElement('div');
    ground.className = 'lane-waterline';
    ground.setAttribute('aria-hidden', 'true');
    const water = document.createElement('canvas');
    water.width = 640;
    water.height = 192;
    const wash = document.createElement('i');
    wash.className = 'lane-wave';
    const coals = document.createElement('canvas');
    coals.width = 300; coals.height = 125;
    paintCoals(coals);
    coals.className = 'lane-coals';
    const steam = document.createElement('i');
    steam.className = 'lane-steam';
    ground.append(water, wash, coals, steam);
    props.append(ground);

    let crossings = 0, chasing = false;
    delete stage.dataset.pursuing;
    function flood(q = ctx.defenseQuestion()) {
      stage.dataset.trapBeat = 'flood';
      paintWater(water, false);
      ctx.scene({
        foe:'stalker', windup:'flood', move:'ready',
        message:'The Stalker floods the lane! '+q.a+' stones. '+q.b+' under water. How many are dry?',
        labels:{stalker:'Flooding the lane', briar:'Holding its coals'}
      });
      const name = ctx.shield ? 'Block the wave · find dry stones' : 'Dodge onto dry stones';
      ctx.defense(q, name, smother, result => {
        stage.dataset.trapBeat = 'swept';
        ctx.miss(result === 'expired' ? 'The wave catches your boots.' : 'That step sinks. Water swirls round your boots.', () => flood(q));
      });
    }

    function smother() {
      const q = ctx.product();
      stage.dataset.trapBeat = 'coals';
      paintWater(water, true);
      ctx.scene({
        foe:'briar', windup:'fan', move:ctx.shield?'block':'dodge',
        message:'The path opens! Splash the Briar’s '+q.a+' rows of '+q.b+' coals.',
        labels:{stalker:'Wave broken', briar:'Fanning coals'}
      });
      ctx.choices(q, 'splashes · one per coal', value => {
        if (value !== q.answer) {
          stage.dataset.trapBeat = 'closed';
          paintWater(water, false);
          ctx.scene({
            foe:'briar', windup:'fan', move:'miss',
            labels:{stalker:'Water rising', briar:'Blocking the path'}
          });
          ctx.miss(value < q.answer ? 'Coals still burn. The Briar blocks your path.' : 'Too much water! Your stepping stones sink.', () => flood());
          return;
        }
        crossings++;
        const escapes = crossings === 2 && ctx.lanePair === 1;
        const message = escapes ? 'The Briar falls. The Stalker bolts for the drain!' :
          'Steam blinds the Briar. It crashes into the Stalker!';
        stage.dataset.stalkerEscapes = String(escapes);
        stage.dataset.trapBeat = 'collision';
        ctx.scene({
          foe:'briar', windup:'steam', move:'advance', message,
          labels:{stalker:escapes ? 'Fleeing the lane' : 'Knocked back', briar:'Coals soaked'}
        });
        const remaining = ctx.wound('briar', 3);
        if (!escapes) ctx.wound('stalker', 3);
        if (escapes) {
          ctx.allowRetreat(letGo);
          const chase = ctx.button('Chase the Stalker',() => intercept());
          const leave = ctx.button('Let it go',letGo);
          actions.append(chase,leave);
          chase.focus({preventScroll:true});
        } else {
          const next = ctx.button(remaining ? 'Cross to the next stones' : 'Cross the open lane', remaining ? () => flood() : ctx.win);
          actions.append(next);
          next.focus({preventScroll:true});
        }
      });
    }
    function letGo() {
      stage.dataset.stalkerEscapes = 'true';
      stage.dataset.trapBeat = 'flee';
      ctx.scene({
        foe:'stalker',windup:'retreat',move:'ready',
        message:'The Stalker runs up the lane and slips into the drain.'
      });
      // Save before the visual beat so refreshing during it cannot lose the win.
      ctx.win('escaped',ctx.quiet ? 320 : 1020);
    }

    function intercept(q = ctx.defenseQuestion()) {
      const firstStep = !chasing;
      chasing = true;
      stage.dataset.pursuing = 'true';
      stage.dataset.stalkerEscapes = 'false';
      stage.dataset.trapBeat = 'intercept';
      paintWater(water,false);
      ctx.scene({
        foe:'stalker', windup:'flood', move:firstStep ? 'chase' : 'ready',
        message:'Cut it off! '+q.a+' stones. '+q.b+' under water. How many are dry?',
        labels:{stalker:'Running for the drain'}
      });
      ctx.defense(q,'Reach the drain first',()=>{
        stage.dataset.trapBeat = 'closing';
        paintWater(water,true);
        ctx.scene({
          foe:'stalker',windup:'steam',move:'chase',
          message:'You sprint over the dry stones!',
          labels:{stalker:'Cut off at the drain'}
        });
        // The answer has already secured both defeats. Escape during this
        // short visual must settle the same result, not undo the catch.
        const finishChase = () => ctx.win('caught');
        ctx.allowRetreat(finishChase);
        const strike = () => {
          if (!stage.open || stage.dataset.trapBeat !== 'closing' || actions.childElementCount) return;
          stage.dataset.trapBeat = 'caught';
          ctx.scene({
            foe:'stalker',windup:'steam',move:ctx.bow ? 'shoot' : 'strike',
            message:ctx.bow ? 'You catch up and land a close shot!' : 'You catch up and strike at the drain!',
            labels:{stalker:'Cornered'}
          });
          ctx.wound('stalker',2);
          const onward = () => {
            if (!stage.open || stage.dataset.trapBeat !== 'caught' || actions.childElementCount) return;
            const next = ctx.button('Cross the open lane',finishChase);
            actions.append(next);
            next.focus({preventScroll:true});
          };
          if (ctx.quiet) onward();
          else root.setTimeout(onward, 390);
        };
        if (ctx.quiet) strike();
        else root.setTimeout(strike, 540);
      },result=>{
        stage.dataset.trapBeat = 'chase-miss';
        const footing = ctx.miss(result==='expired'?'The Stalker slips ahead.':'That stone sinks under your boot.',
          () => intercept(q),letGo);
        if (footing) actions.append(ctx.button('Let it go',letGo));
        else {
          tell.textContent = 'The Stalker slips into the drain.';
          stage.dataset.stalkerEscapes = 'true';
          stage.dataset.trapBeat = 'collision';
        }
      });
      actions.append(ctx.button('Let it go',letGo));
    }
    flood();
  }

  root.WillowmereLaneTrap = Object.freeze({start});
})(typeof globalThis !== 'undefined' ? globalThis : this);
