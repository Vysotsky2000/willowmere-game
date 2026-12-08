/* A conversation at Alden's bedside. The room owns movement, saves and travel. */
(function () {
  'use strict';
  function create({read, save, stopMoving, leave, heal, supper, sameProfile}) {
    const panel = document.querySelector('#alden-bedside');
    const speech = panel.querySelector('.alden-speech');
    const memory = panel.querySelector('.alden-memory');
    const caption = panel.querySelector('.alden-objective');
    const choices = panel.querySelector('.alden-choices');
    const {topics, objective} = window.WillowmereAldenDialogue;
    const trust = window.WillowmereAldenTrust;
    const close = () => panel.close();
    const goodbye = {label: 'Goodbye', act: close, quiet: true};
    const more = {label: 'More questions', act: questions};
    function nextQuestion() {
      return {label: objective(read()).intent, act: directions, primary: true, intent: true};
    }

    function show(beat, actions, detail = '') {
      stopMoving();
      speech.textContent = beat.text;
      memory.src = beat.art;
      memory.alt = beat.alt;
      memory.style.setProperty('object-view-box', beat.crop || 'none');
      caption.textContent = detail;
      caption.hidden = !detail;
      if (detail) speech.setAttribute('aria-describedby', caption.id);
      else speech.removeAttribute('aria-describedby');
      choices.replaceChildren();
      choices.classList.toggle('has-intent', !!actions[0]?.intent);
      for (const choice of actions) {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = choice.label;
        button.toggleAttribute('data-primary', !!choice.primary);
        button.toggleAttribute('data-alden-intent', !!choice.intent);
        button.toggleAttribute('data-quiet', !!choice.quiet);
        button.addEventListener('click', () => choice.act(), {once: true});
        choices.append(button);
      }
      if (!panel.open) panel.showModal();
      speech.focus({preventScroll: true});
      panel.scrollTop = 0;
    }

    const ironClue = () => !window.WillowmereInventory?.owns(read(),'cold-iron-sword') ? [ask('iron')] : [];

    function hub() {
      const delivery = supper().map(choice => ({...choice, act() { close(); choice.act(); }}));
      const state=read(),trail=window.WillowmereMemoryTrail;
      const questionsForAlden=[nextQuestion(), ...ironClue(), {label:'Ask about the village',act:questions}];
      if(trail?.available(state,'alden')){
        const talk=window.WillowmereSisterTalk;
        const aboutGirl={label:talk?.label||trail.question,
          act:()=>talk?.ask({id:'alden',read,close,back:hub,lead:askAboutGirl})||(!talk&&askAboutGirl())};
        if(trail.destination(state)==='healer')questionsForAlden.unshift({...aboutGirl,primary:true});
        else questionsForAlden.push(aboutGirl);
      }
      show({...topics.bed, text: 'Warm your hands. What are you trying to do?'}, [
        ...questionsForAlden, {label: 'Let me rest', act() { close(); heal(); }}, ...delivery, goodbye
      ]);
    }
    function askAboutGirl() {
      const current=read(),trail=window.WillowmereMemoryTrail;
      if(!trail.available(current,'alden'))return;
      const fresh={...current,story:{...current.story,girlTrail:{...current.story.girlTrail}}};
      if(!sameProfile()||(!trail.asked(fresh,'alden')&&(!trail.mark(fresh,'alden')||!save(fresh)))){
        show({...topics.bed,text:'Couldn’t save that clue.'},[{label:'Try again',act:askAboutGirl},goodbye]);return;
      }
      show({text:trail.route.alden,art:trail.picture,alt:'A girl holding a compass, her face lost in light.'},[{label:'Back to village',act:leave,primary:true},{label:'Back',act:hub},goodbye]);
    }
    function directions(rescued = false) {
      const goal = objective(read());
      const actions = [{label: 'Back to village', act: leave, primary: true}];
      if (rescued) actions.push(...ironClue(), {label: 'Keep exploring', act: close}, {label: 'Hear Alden’s story', act: questions});
      else actions.push(more, goodbye);
      if (rescued && goal.place === 'Lantern Tavern') {
        show({...goal, text: 'Moth can sleep here again. Look at Mara’s window. Her light is fading.'}, actions, goal.text);
        return;
      }
      const line = rescued ? goal.text : goal.clue;
      show({...goal, text: line}, actions, line.includes(goal.place) ? '' : goal.place);
    }
    function ask(id) {
      return {label: topics[id].question, act: () => tell(id)};
    }
    function tell(id) {
      const topic = topics[id];
      const actions = topic.follow ? [ask(topic.follow)] : [];
      if (id === 'doors' || id === 'cracks') actions.push(ask('neighbours'));
      if (id === 'cracks') actions.unshift(ask('iron'));
      show(topic, [...actions, more, goodbye]);
    }
    function questions() {
      const knowsSecret = trust.status(read()) === 'trusted';
      show({...topics.moth, text: 'Moth listens, too. Go on, ask me.'}, [
        ask('bed'), ask('doors'), ask('bell'), ask('iron'),
        {label: knowsSecret ? 'The mark on the door' : 'Your secret · Diplomacy', act: secret},
        {label: 'Back', act: hub, quiet: true}
      ]);
    }
    function secret() {
      switch (trust.status(read())) {
        case 'trusted': tell('secret'); break;
        case 'later': later(); break;
        default: blanket();
      }
    }
    function later(detail = 'Ask again after you gain a level.') {
      show({...topics.bed, text: 'Thank you for sitting with me. Can we talk about something else today?'},
        [nextQuestion(), more, goodbye], detail);
    }
    function blanket(retry = false) {
      window.WillowmereSkillChallenge.preload();
      show({...topics.bed, text: 'Three beds. Two have blankets. How many more blankets do I need?'}, [
        ...[2, 1, 3].map(n => ({label: n === 1 ? '1 blanket' : n + ' blankets', act: () => answer(n)})),
        {label: 'Back', act: questions, quiet: true}
      ], retry ? 'Two beds are warm. Count the bed that is still cold.' : 'Diplomacy · Help Alden make the beds.');
    }
    function answer(count) {
      if (!sameProfile()) { close(); return; }
      const current = read();
      const updated = {...current, story: {...current.story}};
      const result = trust.answer(updated, count);
      if (result.status === 'wrong') { blanket(true); return; }
      if (result.status === 'trusted' || result.status === 'later') { secret(); return; }
      if (!save(updated)) {
        show({...topics.bed, text: 'My door stays open. We can try again in a moment.'}, [more, goodbye], 'Couldn’t save this answer.');
        return;
      }
      const success = result.status === 'success';
      window.WillowmereSkillChallenge.present(choices, {
        roll:result.roll, skillBonus:result.bonus-2, mathBonus:2, total:result.total, success
      }, {skillName:'Diplomacy', dc:trust.DC, labels:['Alden trusts you','Alden holds back']}, () => {
        if (!panel.open || !sameProfile()) return;
        if (success) show(topics.secret, [ask('figure'), more, goodbye], '+3 XP');
        else later('Try again next level.');
      });
    }

    return {hub, directions, get open() { return panel.open; }};
  }
  window.WillowmereAldenBedside = {create};
})();
