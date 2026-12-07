/* The three ropes bind the great bell painted into the cistern wall. */
(function (root) {
  'use strict';

  function start(ctx) {
    const {stage, props, actions, shield, button} = ctx;
    const chamber = document.createElement('div');
    chamber.className = 'cistern-chamber';
    chamber.innerHTML = '<div class="cistern-rig"><div class="cistern-bindings" aria-hidden="true"></div>' +
      '<div class="cistern-echo" aria-hidden="true"></div></div>' +
      '<div class="cistern-dawn" aria-hidden="true"></div>';
    props.append(chamber);
    const rack = chamber.querySelector('.cistern-bindings');
    const ropes = Array.from({length:3}, () => {
      const rope = document.createElement('img');
      rope.className = 'cistern-binding';
      rope.src = '/shop/forge/rope.svg';
      rope.alt = ''; rope.draggable = false;
      rack.append(rope);
      return rope;
    });
    const bellTarget = button('', ring);
    bellTarget.className = 'cistern-bell-target';
    bellTarget.setAttribute('aria-label', 'Ring the chamber bell');
    bellTarget.hidden = true;
    chamber.querySelector('.cistern-rig').append(bellTarget);
    let freed = 0;

    function scene(beat, windup, message, label, move = 'ready') {
      stage.dataset.trapBeat = beat;
      bellTarget.hidden = beat !== 'ring' && beat !== 'last-ring';
      ctx.scene({foe:'guardian', windup, move, message, labels:{guardian:label}});
    }

    function cut(question) {
      const lead = freed === 0 ? 'Free the bell.' : freed === 1 ? 'One rope falls loose.' : 'One rope left.';
      scene('knots', 'bind', lead + ' Cut ' + question.a + ' groups of ' + question.b + ' knots.',
        (3 - freed) + (freed === 2 ? ' rope holds' : ' ropes hold') + ' the bell');
      ropes[freed].dataset.current = 'true';
      ctx.choices(question, 'knots on this rope', value => {
        if (value !== question.answer) {
          ctx.miss('Your blade catches. The rope pulls you forward.', () => cut(question));
          return;
        }
        delete ropes[freed].dataset.current;
        ropes[freed++].dataset.loose = 'true';
        if (freed === ropes.length) {
          offerRing(false);
        } else {
          cut(ctx.product());
        }
      });
    }

    function offerRing(last) {
      const name = last ? 'Ring the bell once more' : 'Ring the bell';
      const message = last ? (shield ? 'Your shield turns the lash.' : 'The lash misses you.') + ' Ring the bell to break the roots.' :
        'The last rope slips. Ring the bell before the root strikes.';
      scene(last ? 'last-ring' : 'ring', last ? 'open' : 'raised', message,
        last ? 'Guard down' : 'Raising its bell', last ? (shield ? 'block' : 'dodge') : 'ready');
      const pull = button(name, ring);
      pull.dataset.cisternRing = '';
      actions.append(pull);
    }

    function ring() {
      const beat = stage.dataset.trapBeat;
      if (beat !== 'ring' && beat !== 'last-ring') return;
      ctx.ringBell?.();
      if (beat === 'last-ring') {
        scene('released', 'dawn', 'The last toll breaks the roots.', 'Roots broken');
        ctx.wound('guardian', 14);
        ctx.win();
        return;
      }
      scene('counter-tell', 'recoil', 'The toll stops its swing. A root curls back to lash you.', 'Winding up a lash');
      ctx.wound('guardian', 7);
      const question = ctx.defenseQuestion();
      const brace = button(shield ? 'Ready your shield' : 'Get ready to dodge', () => defend(question));
      brace.dataset.cisternBrace = '';
      actions.append(brace);
    }

    function defend(question) {
      scene('counter', 'lunge', 'The lash throws ' + question.a + ' thorns. ' + question.b + ' hit the wall. How many reach you?',
        'Thorn lash');
      ctx.defense(question, shield ? 'Block the thorns' : 'Dodge the thorns', () => offerRing(true), () => {
        ctx.miss('The thorns catch your boot. The bell is still free.', () => defend(question));
      });
    }

    cut(ctx.product());
  }

  root.WillowmereCisternTrap = Object.freeze({start});
})(typeof globalThis !== 'undefined' ? globalThis : this);
