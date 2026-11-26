/* Torren's optional work tickets. The screen can always be closed between moves. */
(function () {
  'use strict';
  const orders = window.TorrenOrders;
  const stations = {
    plate: {
      title:'Rivet bench', names:['Top left', 'Bottom right', 'Top right', 'Bottom left'],
      points:[[14.7,22.5],[85.5,73.5],[85.5,22],[15,73.5]],
      prompts:['Set the first rivet at the top left.', 'Tap the opposite corner to hold the plate flat.', 'Set the other top rivet.', 'Tap its opposite corner.'],
      hint:'Follow the diagonal from the last rivet.', finish:'Torren stacks the bracers. Every plate holds.'
    },
    hilt: {
      title:'Grip bench', names:['Short grip socket','Long grip socket'], points:[[33.8,45.5],[58.8,45.5]],
      prompts:['Choose wood for the first 3 cm. Fit it by the round end.', 'Fit the remaining wood up to the guard.'],
      hint:'Match the piece to the length between the two marks.', finish:'Torren packs the practice swords with their new grips.'
    },
    mail: {
      title:'Mail bench', names:['Left tear','Right tear'], points:[[36,49],[63,49]],
      prompts:['Bridge the left tear with a pair of rings across.', 'Turn a pair down to lock the right edge.'],
      hint:'Match the slant of the two pale links.', finish:'Torren folds the mended mail. The weave holds.'
    },
    polish: {
      title:'Polishing bench', names:['Heel mark','Middle mark','Tip mark'], points:[[23,46],[54,46],[84,46]],
      prompts:['Swipe or tap the dull mark by the guard.', 'Follow the blade to the middle mark.', 'Buff the last mark near the tip.'],
      hint:'Follow the marks from the guard toward the tip.', finish:'Leaf marks shine on the blades as Torren wraps them.'
    }
  };
  let dialog;
  function open({read, commit, back}) {
    if (dialog || !read().story?.outfitterQuestComplete) return;
    dialog = document.createElement('dialog');
    dialog.className = 'repair-bench paid-bench';
    dialog.setAttribute('aria-labelledby','paid-title');
    dialog.innerHTML = '<header class="repair-header"><div><p class="repair-quest"></p><h2 id="paid-title" tabindex="-1"></h2></div><button type="button" class="repair-close" aria-label="Close paid repairs">Close</button></header><div class="paid-content"></div>';
    const content = dialog.querySelector('.paid-content'), title = dialog.querySelector('h2');
    const eyebrow = dialog.querySelector('.repair-quest');
    let job=null, selected=null, busy=false, live=true;
    function el(tag, cls, text) {
      const node = document.createElement(tag);
      node.className=cls;
      if (text!==undefined) node.textContent=text;
      return node;
    }
    function button(parent, cls, label, fn) {
      const b=el('button',cls,label);
      b.type='button'; b.onclick=fn; parent.append(b); return b;
    }
    function close() {
      if (!live) return;
      live=false; dialog.close(); dialog.remove(); dialog=null; back();
    }
    function tickets() {
      job=null; selected=null; content.replaceChildren();
      title.textContent='Paid repairs'; eyebrow.textContent='Torren’s work orders';
      const s=read(), list=el('div','paid-tickets');
      content.append(list);
      for (const j of orders.jobs) {
        const step=orders.progress(s,j), done=step===orders.samples[j.kind].length+2;
        const ticket=button(list,'paid-ticket','',()=>{job=j;render();title.focus();});
        ticket.dataset.kind=j.kind;
        ticket.append(el('span','paid-thumb'),el('span','paid-job-name',j.name),
          el('span','paid-wage',done?'Paid ✓':(step?'Resume · ':'')+j.silver+' silver'));
      }
      title.focus({preventScroll:true});
    }
    function render() {
      const s=read(), station=stations[job.kind], index=orders.progress(s,job);
      const sample=orders.samples[job.kind], done=index===sample.length+2;
      const q=index>=sample.length && !done ? orders.questions(job)[index-sample.length] : null;
      const kind=job.kind;
      title.textContent=job.name; eyebrow.textContent=station.title+' · '+job.silver+' silver';
      content.replaceChildren();
      const board=el('div','paid-scene'); board.dataset.kind=kind;
      board.setAttribute('role','group'); board.setAttribute('aria-label',station.title);
      if (done) board.classList.add('paid-delivered');
      else if (kind==='polish') board.style.setProperty('--clean-end',[0,38,69,100][Math.min(index,3)]+'%');
      const tools=el('div','paid-details'), text=el('p','paid-prompt');
      text.setAttribute('aria-live','polite');
      const tray=el('div','paid-tray');
      content.append(board,tools);
      if (q) tools.append(el('strong','paid-equation',q.equation));
      text.textContent=done?station.finish:q?q.line:station.prompts[index];
      tools.append(text,tray);
      const footer=el('footer','paid-footer'); tools.append(footer);
      footer.append(el('span','paid-stage',done?'Paid · '+job.silver+' silver':q?'Order '+(index-sample.length+1)+' of 2':'Sample · '+(index+1)+' of '+sample.length));
      button(footer,'paid-back','Work orders',tickets);
      if (done) return;
      function hint() {
        text.textContent=q?q.hint:station.hint;
        board.classList.remove('paid-hint');
        void board.offsetWidth;
        board.classList.add('paid-hint');
      }
      async function attempt(value) {
        if (busy || !live) return;
        busy=true;
        try {
          const changed=await commit(job.id,index,value,()=>live && board.isConnected);
          if (!live || !board.isConnected) return;
          if (!changed && orders.progress(read(),job)===index) {hint();return;}
          selected=null; render();
          const next=content.querySelector('.paid-number, .paid-part') || content.querySelector('.paid-target.current, .paid-back');
          next?.focus({preventScroll:true});
        } catch { if (board.isConnected) text.textContent='Could not save. Try that step again.'; }
        finally { busy=false; }
      }
      if (!q && (kind==='mail'||kind==='hilt')) {
        const options=kind==='mail'?['across','down']:['3','4','5'];
        for (const option of options) {
          const label=kind==='mail'?(option==='across'?'Across':'Down'):option+' cm';
          const b=button(tray,'paid-part','',()=>choose(option));
          b.dataset.part=option;
          const prop=el('span','paid-part-art');
          prop.setAttribute('aria-hidden','true');
          if (kind==='mail') prop.classList.add('pair',option);
          else {prop.classList.add('wood');prop.style.width=(+option*10)+'px';}
          b.append(prop,el('span','',label));
          b.setAttribute('aria-pressed',String(selected===option));
          function choose(value) {
            selected=value;
            for (const peer of tray.children) peer.setAttribute('aria-pressed',String(peer===b));
          }
          let origin, ghost;
          function clearDrag() { ghost?.remove(); ghost=null; origin=null; }
          b.onpointermove=e=>{
            if (!origin || Math.hypot(e.clientX-origin[0],e.clientY-origin[1])<6) return;
            if (!ghost) {
              ghost=prop.cloneNode(true); ghost.classList.add('paid-drag'); dialog.append(ghost);
              choose(option);
            }
            ghost.style.left=e.clientX+'px'; ghost.style.top=e.clientY+'px';
          };
          b.onpointerdown=e=>{origin=[e.clientX,e.clientY]; b.setPointerCapture(e.pointerId);};
          b.onpointercancel=clearDrag;
          b.onlostpointercapture=clearDrag;
          b.onpointerup=e=>{
            if (!origin) return;
            const moved=Math.hypot(e.clientX-origin[0],e.clientY-origin[1])>6; clearDrag();
            if (!moved) return;
            choose(option);
            const target=document.elementFromPoint(e.clientX,e.clientY)?.closest('.paid-target');
            if (target && board.contains(target)) target.click();
          };
        }
      }
      if (kind==='hilt') {
        const ruler=el('div','paid-ruler');
        for (let i=0;i<=7;i++) ruler.append(el('span','',String(i)));
        ruler.setAttribute('aria-label','Grip ruler in centimetres'); board.append(ruler);
      }
      for (const [n,[x,y]] of station.points.entries()) {
        const fitted=n<Math.min(index,sample.length);
        const target=button(board,'paid-target','',()=>{
          if (q || fitted) return;
          if (n!==index) return hint();
          if (kind==='hilt') return attempt('fit-'+(selected||''));
          if (kind==='mail') return attempt(selected+'-'+(n?'right':'left'));
          return attempt(sample[n]);
        });
        target.dataset.n=n; target.classList.toggle('fitted',fitted);
        target.disabled=fitted||!!q;
        target.setAttribute('aria-label',station.names[n]);
        target.style.left=x+'%';target.style.top=y+'%';
        if (n===index) target.classList.add('current');
        const mark=el('span','paid-mark');
        mark.setAttribute('aria-hidden','true');
        if (kind==='mail') mark.classList.add('pair',n?'down':'across');
        if (kind==='hilt') mark.classList.add('wood');
        if (kind==='polish') mark.textContent=fitted?'❧':'◌';
        target.append(mark);
        if (kind==='polish' && !fitted && !q) {
          // A stroke rubs the tarnish off at the player's fingertip. A tap
          // performs that same stroke for single-switch and touch players.
          let startX;
          target.onpointerdown=e=>{
            startX=e.clientX;target.setPointerCapture(e.pointerId);
            target.classList.add('rubbing');
          };
          target.onpointermove=e=>{
            if (startX===undefined) return;
            mark.style.setProperty('--rub',Math.min(1,Math.abs(e.clientX-startX)/32));
          };
          target.onpointercancel=()=>{startX=undefined;mark.style.removeProperty('--rub');target.classList.remove('rubbing');};
          target.onpointerup=e=>{
            if(startX===undefined)return;
            const swept=Math.abs(e.clientX-startX)>=16;
            target.onpointercancel();
            if(swept) target.click();
          };
        }
      }
      if (q) {
        for (const answer of q.choices) button(tray,'paid-number',String(answer),()=>attempt(answer));
      }
    }
    dialog.querySelector('.repair-close').onclick=close;
    dialog.addEventListener('cancel',e=>{e.preventDefault();close();});
    dialog.addEventListener('keydown',e=>e.stopPropagation());
    document.body.append(dialog);dialog.showModal();tickets();
  }
  window.TorrenPaidRepairs={open,isOpen:()=>!!dialog};
})();
