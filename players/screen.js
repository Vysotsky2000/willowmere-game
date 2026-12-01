(() => {
  'use strict';
  function mount(host) {
    const players = window.WillowmerePlayers;
    const profiles = window.WillowmereProfiles;
    const key = profiles.saveKey();
    host.innerHTML = '<header class="players-title"><h2>Players</h2></header>' +
      '<p class="players-status" role="status"></p><div class="players-list"></div>' +
      '<details class="players-name"><summary>Your display name</summary><form>' +
      '<label>Shown to other players<input name="alias" maxlength="22" required autocomplete="off"></label>' +
      '<button type="submit">Save name</button><p role="status"></p></form></details>';
    const list = host.querySelector('.players-list');
    const status = host.querySelector('.players-status');
    const form = host.querySelector('form');
    form.elements.alias.value = players.displayName(key);
    form.onsubmit = event => {
      event.preventDefault();
      const ok = players.setName(key,form.elements.alias.value);
      form.querySelector('[role=status]').textContent = ok ? 'Name saved.' : 'Use a game name without an email address.';
    };
    function card(player) {
      const row = document.createElement('section');
      row.className = 'player-card';
      const name = document.createElement('h3');
      name.textContent = player.displayName;
      row.append(name);
      const earned = window.WillowmereBadgeProgress.catalog.filter(b => player.achievements?.[b.id] === true);
      if (!earned.length) {
        const empty = document.createElement('p');
        empty.textContent = 'No badges yet';
        row.append(empty);
        return row;
      }
      const medals = document.createElement('ul');
      for (const badge of earned) {
        const item = document.createElement('li');
        // Only a local catalog ID enters the Badge Book artwork renderer.
        item.innerHTML = window.WillowmereBadgeBook.study(badge.id);
        item.append(document.createTextNode(badge.name));
        medals.append(item);
      }
      row.append(medals);
      return row;
    }
    const stop = players.watch((roster,message) => {
      const rows = Object.values(roster || {}).filter(p => typeof p?.displayName === 'string');
      rows.sort((a,b) => a.displayName.localeCompare(b.displayName));
      list.replaceChildren(...rows.map(card));
      status.textContent = message || (rows.length ? '' : 'No players yet.');
      status.hidden = !status.textContent;
    });
    return {destroy:stop};
  }
  window.WillowmerePlayersScreen = {mount};
})();
