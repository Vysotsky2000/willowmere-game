/* Optional stories in the two inhabited East Village interiors. The chapter's
   writer reloads the selected hero before each change, including the payout. */
(function (root) {
  'use strict';
  const pictures = name => '/east-village/art/homes/' + name + '.svg';
  const states = save => save.story?.eastHouses || {};
  const startingRolls = 8, parcelSize = 4, orderSize = 6 * parcelSize;
  const packed = house => Number.isInteger(house.rolls) ? house.rolls : startingRolls;
  const errands = {
    dog: {
      trail: ['street', 'pipTracks', 'Follow the pawprints outside Oren’s cottage to find Pip.'],
      sluice: ['street', 'pipWheel', 'Turn the drain wheel to lower the water.'],
      cast: ['street', 'drain', 'Go to the lane drain with Pip’s lead.'],
      lost: ['street', 'pipTracks', 'Follow the fresh pawprints to find Pip again.'],
      crossing: ['street', 'pipPlank', 'Lay the last plank so Pip can cross the ditch.'],
      return: ['orenHome', 'dogBed', 'Bring Pip home to his bed in Oren’s cottage.']
    },
    bread: {
      pack: ['bakery', 'breadOrder', 'Pack Brina’s bread order at the bakery for six families.'],
      deliver: ['street', 'shutters', 'Take the basket to the west shutters to feed six families.']
    }
  };

  function bind({read, write, world, routeTarget, hearOren, fightPip}) {
    const house = () => states(read());
    function stage(quest, before, after, finish = false) {
      const ok = write(save => {
        if (states(save)[quest] !== before) return false;
        const h = save.story.eastHouses ||= {};
        if (quest === 'bread' && after === 'deliver' && packed(h) !== orderSize) return false;
        h[quest] = after;
        if (finish) save.silver = (Number(save.silver) || 0) + 4;
        if (quest === 'bread' && after === 'deliver') delete h.rolls;
      });
      if (ok) world.refresh();
      return ok;
    }
    function say(text, image, title, choices = [], options = {}) {
      world.speak(text, image ? pictures(image) : null, choices, title, options);
    }
    const later = ['Not now', () => world.hush()];

    function rescueMath({from,to,title,text,art,visual,choices,right,wrong,success,scene}){
      const controls=document.createElement('div'), diagram=document.createElement('div'), hint=document.createElement('span');
      controls.className='house-stones';
      diagram.className='pip-rescue-diagram';
      for(const [sign,caption] of visual){
        const part=document.createElement('span'), mark=document.createElement('b'), label=document.createElement('small');
        mark.textContent=sign;label.textContent=caption;part.append(mark,label);diagram.append(part);
      }
      hint.className='house-puzzle-hint';hint.setAttribute('role','status');
      if(scene)controls.append(scene);
      controls.append(diagram,hint);
      for(const [value,caption] of choices){
        const button=document.createElement('button');button.type='button';button.textContent=caption;
        button.onclick=()=>{
          if(value!==right){hint.textContent=wrong;return;}
          if(stage('dog',from,to))success();
        };
        controls.append(button);
      }
      say(text,art,title,[],{controls});
    }
    function followTracks(){
      rescueMath({from:'trail',to:'sluice',title:'Follow those paws',text:'Pip’s trail has 7 gaps. Each is 8 feet. Which marker is at the end?',
        art:'wet-rope',visual:[['7','Gaps in all'],['8 ft','Each gap'],['? ft','End marker']],
        choices:[[48,'48 feet'],[56,'56 feet'],[64,'64 feet']],right:56,wrong:'That trail bends away. Use 7 gaps of 8 feet.',
        success:()=>say('One wet print on the last marker. A thin whine comes from the drain wheel.','wet-rope','The trail leads to the wheel')});
    }
    function drainWater(open){
      const scene=document.createElement('div'), water=document.createElement('span');
      scene.className='pip-drain-view';
      scene.dataset.water=open?'falling':'high';
      scene.setAttribute('role','img');
      scene.setAttribute('aria-label',open?'The water recedes and the first stepping stones are exposed.':'High water covers the stepping stones.');
      water.setAttribute('aria-hidden','true');
      scene.append(water);
      return scene;
    }
    function lowerWater(){
      rescueMath({from:'sluice',to:'cast',title:'Lower the water',
        text:'Open the gate to uncover the stones. It opens at 63 marks. The wheel is at 38. How many more?',
        scene:drainWater(false),visual:[['63','Opens here'],['38','Already turned'],['?','Marks to add']],
        choices:[[15,'15 more'],[25,'25 more'],[35,'35 more']],right:25,wrong:'The wheel stops short or goes too far. Find the gap from 38 to 63.',
        success:()=>say('The gate opens. The first stones are dry. Take Pip’s lead to the lane drain.',null,
          'The way to Pip is open',[],{controls:drainWater(true),trackErrand:'dog'})});
    }
    function bridgeDitch(){
      rescueMath({from:'crossing',to:'return',title:'A dry way across',text:'Pip won’t cross the ditch. It’s 23 feet wide. Two planks cover 9 and 6 feet. How long is the last plank?',
        art:'pip-follows',visual:[['9 ft','First plank'],['6 ft','Second plank'],['? ft','Last plank']],
        choices:[[6,'6 feet'],[8,'8 feet'],[11,'11 feet']],right:8,wrong:'That plank doesn’t fit the gap. Take away the lengths of both planks.',
        success:()=>say('Pip steps onto the planks, then trots to your side. Take him to his bed.','pip-follows','Pip trusts the bridge')});
    }
    function dogHome(reward = false) {
      const choices=[['How is Pip?', () => say('“He stole my blanket again.” Oren tucks it around him.',
        'pip-asleep', 'Pip’s blanket', [], {speaker:'oren'})]];
      if(house().pipGrateSeen)choices.push(['What did Pip find?',()=>say(
        'At the lane drain, Pip watched a thread of daylight run down a root.','pip-asleep','Pip’s clue',[],{speaker:'oren'})]);
      say('Pip leaps into Oren’s arms. Two wet prints on his coat!',
        'dog-reunion', reward ? 'Pip is home · +4 silver' : 'Pip is home',
        choices);
    }
    function bringDogHome() {
      if (stage('dog', 'return', 'home', true)) {
        world.reunitedPip?.();
        dogHome(true);
      }
      else if (house().dog === 'home') dogHome();
    }
    function pawprints() {
      say('Take his lead. Follow the pawprints outside my door. Please find Pip.',
        'wet-rope','Pip’s trail',[],{speaker:'oren',trackErrand:'dog'});
    }
    function rememberDog() {
      if (!read().story.eastNera?.met) return hearOren();
      if (stage('dog',undefined,'trail')) pawprints();
    }
    function askOren() {
      switch (house().dog) {
        case 'home': return dogHome();
        case 'return': return bringDogHome();
        case 'trail': return pawprints();
        case 'sluice': return say('Try the drain wheel. We need to see under those stones.','wet-rope','The drain wheel');
        case 'cast': return say('Take his lead down to the stones. Call his name.','empty-lead','The drain stones');
        case 'lost': return say('“He knows these paths. Look for fresh paws in the mud.”','wet-rope','Oren’s advice');
        case 'crossing': return say('“He hates wet paws. Find a plank that fits the gap.”','pip-follows','The ditch');
        default: return say('Oren holds out an empty lead. “He slept by my boots.”',
          'empty-lead', 'Oren’s dog', [['What happened?', rememberDog]]);
      }
    }
    function inspectRope() {
      say('A pawprint on the wet rope. More prints lead outside.',
        'wet-rope', 'Wet rope');
    }
    function rescueDog() {
      if (house().dog !== 'cast') return;
      if (house().pipShadow === 'won') return leadReady();
      const retry=house().pipShadow==='lost', attempt=Number(house().pipShadowAttempts)||0;
      say(retry?'Pip is back by the stones. The shadow still has his memory.':
        'A shadow reaches for Pip. In its grasp, you see Oren’s boots and Pip’s blanket.',
        'pip-shadow',retry?'Get Pip’s memory back':'The shadow reaches for Pip',
        [['Fight the shadow',()=>fightPip?.(won=>resolveShadow(won,attempt), shadowResult)]],
        {discovery:true,alt:'A shadow reaches toward Pip. A thread of light leads from him to a memory of Oren and his blanket.'});
    }
    function resolveShadow(won,attempt) {
      return write(save=>{
        if(states(save).dog!=='cast'||states(save).pipShadow==='won'||(Number(states(save).pipShadowAttempts)||0)!==attempt)return false;
        const h=save.story.eastHouses;
        h.pipShadow=won?'won':'lost';
        if(!won){h.dog='lost';h.pipShadowAttempts=attempt+1;}
      });
    }
    function shadowResult(won) {
      if(won)return leadReady();
      say('Pip doesn’t remember Oren. Pip bolts. Follow his fresh pawprints.',
        'wet-rope','Pip has forgotten Oren',[],{trackErrand:'dog'});
    }
    function followLostPip(){
      rescueMath({from:'lost',to:'cast',title:'Fresh tracks',text:'Four sets of wet pawprints have 6 prints each. Which trail is Pip’s?',
        art:'wet-rope',visual:[['4','Sets of prints'],['6','Prints per set'],['?','Prints in all']],
        choices:[[18,'18 prints'],[24,'24 prints'],[30,'30 prints']],right:24,wrong:'Count 4 sets of 6.',
        success:()=>say('The pawprints lead back to the lane drain. You can still get Pip’s memory back.',
          'wet-rope','You found Pip’s trail',[],{trackErrand:'dog'})});
    }
    function leadReady(){
      say('Pip! He’s alive, shivering behind the drain stones.', 'pip-found', 'You found Pip',
        [['Throw Pip’s lead', castLead]], {discovery:true,alt:'Pip crouches behind the wet drain stones. His ears are back in the lantern light.'});
    }
    function castLead() {
      const controls = document.createElement('div');
      controls.className = 'house-stones';
      const hint = document.createElement('span');
      hint.className = 'house-puzzle-hint';
      hint.setAttribute('role', 'status');
      hint.textContent = 'Throw from the whetstone. It’s the last dry stone.';
      controls.append(hint);
      for (const n of [7, 8, 9]) {
        const stone = document.createElement('button');
        stone.type = 'button';
        stone.textContent = 'Stone ' + n;
        stone.onclick = () => {
          if (n !== 8) {
            hint.textContent = n < 8 ? 'The lead falls short. Try one stone farther.' : 'Splash! That stone is under water.';
          } else if (stage('dog', 'cast', 'crossing')){
            say('You throw from the whetstone. Pip takes the lead and follows you as far as the ditch.','lead-taken','Pip takes the lead');
          }
        };
        controls.append(stone);
      }
      say('13 stones lead to Pip. Water covers the last 5.',
        'dog-stones', 'Pip at the drain', [], {controls});
    }

    function neighbors(reward = false) {
      say('The shutters swing wide. Six families share the rolls.',
        'bread-neighbors', reward ? 'Supper at the shutters · +4 silver' : 'Supper at the shutters',
        [['Look inside', () => say('One boy gives his sister the bigger half of his roll.',
          'bread-siblings', 'At the table', [], {speaker:null})]], {speaker:null});
    }
    function takeOrder() {
      say('“Six families wait behind the shutters. Take their bread?”', 'bread-order', 'The bread order', [
        ['I’ll take it', () => {
          if (stage('bread', undefined, 'pack')) {
            say('“Pack the order on my counter. Use the morning rolls.”',
              'bread-packing', 'Brina’s counter', [], {trackErrand:'bread'});
          }
        }], later
      ]);
    }
    function askBrina() {
      switch (house().bread) {
        case 'fed': return neighbors();
        case 'deliver': return say('“Knock at the shutters on the west lane.”',
          'bread-packing', 'The full basket');
        case 'pack': return say('“Each family gets four. The order is on my counter.”',
          'bread-order', 'The bread order');
        default: {
          const story = read().story;
          const text = story.eastBakeryLit || story.eastSunriseFreed
            ? '“My fire’s back. The children are still afraid to come.”'
            : '“They used to watch my oven. When it went dark, they hid.”';
          return say(text, 'children-at-window', 'Brina’s missing customers', [['Who needs supper?', takeOrder]]);
        }
      }
    }
    function packBread() {
      if (house().bread !== 'pack') return;
      const controls = document.createElement('div');
      controls.className = 'house-packing';
      const parcel = document.createElement('button'), basket = document.createElement('button');
      const undo = document.createElement('button'), hint = document.createElement('span');
      for (const b of [parcel, basket, undo]) b.type = 'button';
      parcel.className = 'house-parcel';
      parcel.textContent = 'Add 4 rolls';
      basket.className = 'house-basket';
      undo.textContent = 'Take 4 out';
      hint.setAttribute('role', 'status');
      hint.className = 'house-puzzle-hint';
      controls.append(parcel, basket, undo, hint);
      function recount(message) {
        const count = packed(house());
        basket.textContent = 'Tie basket · ' + count;
        parcel.disabled = count >= orderSize + 2 * parcelSize;
        undo.disabled = count <= startingRolls;
        hint.textContent = message || (count + ' rolls in the basket.');
      }
      function moveParcel(delta) {
        if (!write(save => {
          const h = states(save), count = packed(h) + delta;
          if (h.bread !== 'pack' || count < startingRolls || count > orderSize + 2 * parcelSize) return false;
          h.rolls = count;
        })) return;
        recount();
      }
      // Keyboard and assistive activation produce a click without a pointer.
      // Touch is handled on release, including a tap immediately after a drag.
      parcel.onclick = event => { if (event.detail === 0) moveParcel(parcelSize); };
      undo.onclick = () => moveParcel(-parcelSize);
      basket.onclick = () => {
        const count = packed(house());
        if (count < orderSize) return recount('Some families would go hungry. Add another parcel.');
        if (count > orderSize) return recount('Too many rolls. Leave some for Brina.');
        if (stage('bread', 'pack', 'deliver')) {
          say('Six orders, all tied up. Knock at the west shutters.',
            'bread-packing', 'Ready for supper');
        }
      };
      // Tapping and dragging the wrapped parcel do the same thing. Capturing
      // the pointer keeps the drop usable on Android if the finger strays.
      let drag = null;
      parcel.onpointerdown = e => {
        if (!e.isPrimary || e.button !== 0) return;
        drag = {id:e.pointerId, x:e.clientX, y:e.clientY, moved:false};
        parcel.setPointerCapture(e.pointerId);
      };
      parcel.onpointermove = e => {
        if (drag?.id !== e.pointerId) return;
        const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
        if (Math.hypot(dx,dy) > 8) drag.moved = true;
        if (drag.moved) parcel.style.transform = `translate(${dx}px, ${dy}px)`;
      };
      parcel.onpointerup = e => {
        if (drag?.id !== e.pointerId) return;
        const tapped = !drag.moved && Math.hypot(e.clientX-drag.x, e.clientY-drag.y) <= 8;
        drag = null;
        parcel.style.transform = '';
        const box = basket.getBoundingClientRect();
        const dropped = e.clientX >= box.left && e.clientX <= box.right && e.clientY >= box.top && e.clientY <= box.bottom;
        if (tapped || dropped) moveParcel(parcelSize);
      };
      parcel.onpointercancel = e => {
        if (drag?.id === e.pointerId) {drag = null; parcel.style.transform = '';}
      };
      recount();
      say('6 families need 4 rolls each. Brina already packed 8.',
        'bread-packing', 'Pack the bread order', [], {controls});
    }
    function deliverBread() {
      if (house().bread === 'fed') return neighbors();
      if (house().bread !== 'deliver') return;
      say('A little hand lifts the latch. “Did Brina send you?”', 'basket-at-shutters', 'Behind the shutters', [
        ['Pass the basket', () => {
          if (stage('bread', 'deliver', 'fed', true)) neighbors(true);
          else if (house().bread === 'fed') neighbors();
        }]
      ]);
    }
    function offer(id) {
      const h = house();
      if (id === 'oren') return [h.dog === 'return' ? 'Bring Pip home' : h.dog ? 'Ask about Pip' : 'Find Pip', askOren];
      if (id === 'brina') return [h.bread ? 'Ask about the bread' : 'Who needs bread?', askBrina];
      return null;
    }
    function label(id) {
      const h = house();
      switch (id) {
        case 'dogBed': return h.dog === 'return' ? 'Bring Pip home' : 'Look in the dog bed';
        case 'orenBed': return 'Inspect Oren’s bed';
        case 'supper': return 'Look at the supper table';
        case 'scratches': return 'Inspect the scratched door';
        case 'wetRope': return 'Check the wet rope';
        case 'ovenMouth': return 'Inspect the oven stones';
        case 'breadOrder': return h.bread === 'pack' ? 'Pack the bread order' : 'Read the bread order';
        case 'deliveryCrate': return 'Inspect the sealed flour chest';
        case 'pipTracks': return h.dog==='trail'?'Check Pip’s pawprints':h.dog==='lost'?'Follow Pip’s fresh pawprints':null;
        case 'pipWheel': return h.dog==='sluice'?'Turn the drain wheel':null;
        case 'pipPlank': return h.dog==='crossing'?'Lay the last plank':null;
        case 'drain': return h.dog==='home'?'Look through the grate':h.dog==='cast'?(h.pipShadow==='won'?'Throw Pip’s lead from the dry stones':'Look for Pip at the drain'):null;
        case 'shutters': return h.bread === 'deliver' ? 'Knock at the shutters' : h.bread === 'fed' ? 'Visit the neighbors' : null;
        default: return null;
      }
    }
    function action(id) {
      if (!label(id)) return false;
      const h = house();
      switch (id) {
        case 'dogBed':
          if (h.dog === 'return') bringDogHome();
          else if (h.dog === 'home') dogHome();
          else say('A hollow in the blanket. Oren’s old boot is tucked inside.', 'dog-bed', 'Pip’s bed');
          break;
        case 'orenBed': say('Oren keeps his boots together at the foot of his bed.',
          'oren-bedtime', 'Oren’s bed'); break;
        case 'supper': say(h.dog === 'home' ? 'Pip has a little bowl beside Oren’s supper.' :
          'Stew and dark bread for Oren. He still sets out Pip’s bowl.',
          'oren-supper', 'Supper for two'); break;
        case 'scratches': say('Three low scratches. Russet fur clings to one splinter.',
          'door-scratches', 'The scratched door'); break;
        case 'wetRope': inspectRope(); break;
        case 'ovenMouth': {
          const s = read().story;
          say(s.eastBakeryLit || s.eastSunriseFreed ? 'Heat rises from the stone again. A tray waits on the lip.' :
            'A flame flickers. The baking stone is cold to the touch.', s.eastBakeryLit || s.eastSunriseFreed ? 'oven-relit' : 'cold-oven', 'The baking stone');
          break;
        }
        case 'breadOrder':
          if (h.bread === 'pack') packBread();
          else if (h.bread === 'fed') neighbors();
          else say('Six families have ordered supper. Four rolls for each.', 'bread-order', 'The bread order');
          break;
        case 'deliveryCrate': say('Rye flour dusts the miller’s knot. The parcel is sealed.',
          'sealed-delivery', 'The unopened delivery'); break;
        case 'pipTracks': h.dog==='lost'?followLostPip():followTracks(); break;
        case 'pipWheel': lowerWater(); break;
        case 'pipPlank': bridgeDitch(); break;
        case 'drain':
          if(h.dog!=='home'){rescueDog();break;}
          if(!h.pipGrateSeen&&!write(save=>{
            const current=states(save);
            if(current.dog!=='home')return false;
            current.pipGrateSeen=true;
          }))break;
          world.showPipGrate();
          break;
        case 'shutters': deliverBread(); break;
        default: return false;
      }
      return true;
    }
    function sides(room) {
      const h = house(), result = [];
      for (const [quest, steps] of Object.entries(errands)) {
        const step = steps[h[quest]];
        if (!step) continue;
        const [destination, place, text] = step;
        result.push({quest, target:routeTarget(room, destination, place), text:'Optional: ' + text});
      }
      return result;
    }
    return {offer, label, action, sides, pawprints};
  }
  root.WillowmereHouseStories = Object.freeze({bind});
})(globalThis);
