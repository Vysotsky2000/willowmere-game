/* The first rescue clue is also available to reread from Hero and Village Map. */
(function(root){
  'use strict';
  function markup(){
    return `<article class="alden-letter" aria-label="Letter from Alden">
      <header><span>A letter from Willowmere</span><strong>Please help us.</strong></header>
      <div class="alden-letter-message">
        <img src="/healer/healer-portrait-v1.webp" alt="Alden, the village healer">
        <div><p>I’m Alden, the village healer. The sun never rose. Wild animals roam our streets.</p>
        <p>I’m trapped in my cottage. My door is marked below. Please bring lockpicks.</p>
        <p class="alden-signature">Alden</p></div>
      </div>
      <figure><div class="alden-letter-chart">
        <img src="/healer/alden-letter-map.svg" alt="Map of Willowmere with Alden’s cottage marked on the west side">
        <svg viewBox="0 0 1536 1024" aria-hidden="true"><g transform="translate(438 563)">
          <path d="M0 0C-12-20-32-37-32-58a32 32 0 0 1 64 0C32-37 12-20 0 0Z" fill="#ffda91" stroke="#262017" stroke-width="8"/>
          <path d="M-14-57 0-70l14 13v13h-28z" fill="#36271b"/><path d="M-4-44v-11h8v11" fill="#ffda91"/>
          <path d="M40-58h78" stroke="#ffda91" stroke-width="7" stroke-linecap="round"/>
        </g></svg><span>Alden’s cottage</span>
      </div><figcaption>West side · Look for the marked door</figcaption></figure>
      </article>`;
  }
  root.WillowmereHealerLetter=Object.freeze({markup});
})(globalThis);
