// Each save generation owns one anonymous Firebase user. Only a public name
// and catalog badge IDs cross the network. All other save fields stay local.
(() => {
  'use strict';
  const profiles = window.WillowmereProfiles;
  const badges = window.WillowmereBadgeProgress;
  const config = window.WillowmerePlayerFirebase;
  const prefix = 'willowmere-players-v1/';
  const activeKey = profiles.saveKey();
  const pending = new Map();
  const read = key => JSON.parse(localStorage.getItem(key) || 'null');
  const put = (key, value) => localStorage.setItem(key, JSON.stringify(value));
  const field = (key, name) => prefix + key + '/' + name;
  const cacheKey = prefix + 'roster';
  const validName = name => typeof name === 'string' && name.trim().length > 0 &&
    name.length <= 22 && !/[@\x00-\x1f\x7f]/.test(name);
  // An old character label was entered for local use only.
  function displayName(key) {
    const nameKey = field(key, 'name');
    let name = read(nameKey);
    if (!validName(name)) {
      const [a,b,c] = crypto.getRandomValues(new Uint16Array(3));
      const first = ['Alder','Ash','Birch','Cedar','Fern','Maple','Rowan','Willow'];
      const last = ['Badger','Finch','Fox','Hare','Heron','Lynx','Owl','Wren'];
      name = first[a % first.length] + ' ' + last[b % last.length] + ' ' + c.toString(36).toUpperCase();
      put(nameKey, name);
    }
    return name;
  }

  let configRequest;
  async function webKey() {
    if (config.apiKey) return config.apiKey;
    configRequest ||= fetch(config.configURL, {credentials:'omit', referrerPolicy:'no-referrer'})
      .then(async response => {
        if (!response.ok) throw Error('Firebase web configuration unavailable');
        const web = await response.json();
        if (web.projectId !== config.projectId || !web.apiKey) throw Error('Invalid Firebase project');
        return web.apiKey;
      }).catch(error => { configRequest = null; throw error; });
    return configRequest;
  }
  const fresh = current => current && current.expires > Date.now() + 120000;
  async function session(key) {
    const storageKey = field(key, 'auth');
    const cached = read(storageKey);
    if (fresh(cached)) return cached;
    // Serialize first sign-in and token rotation across tabs for this hero.
    return navigator.locks.request(storageKey, async () => {
      const old = read(storageKey);
      if (fresh(old)) return old;
      const endpoint = old ? config.refreshURL : config.signupURL;
      const body = old ? new URLSearchParams({grant_type:'refresh_token', refresh_token:old.refresh})
        : JSON.stringify({returnSecureToken:true});
      const result = await fetch(endpoint + '?key=' + encodeURIComponent(await webKey()), {
        method:'POST', body, credentials:'omit', referrerPolicy:'no-referrer',
        headers:old ? {} : {'Content-Type':'application/json'}
      });
      if (!result.ok) throw Error('Player sign-in unavailable');
      const data = await result.json();
      const account = old
        ? {uid:data.user_id, token:data.id_token, refresh:data.refresh_token, expiresIn:data.expires_in}
        : {uid:data.localId, token:data.idToken, refresh:data.refreshToken, expiresIn:data.expiresIn};
      if (!account.uid || !account.token || !account.refresh || (old && old.uid !== account.uid))
        throw Error('Invalid player session');
      account.expires = Date.now() + Number(account.expiresIn) * 1000;
      put(storageKey, account);
      return account;
    });
  }
  function url(path, account) {
    const address = new URL(config.databaseURL + '/players' + path + '.json');
    address.searchParams.set('auth', account.token);
    if (config.namespace) address.searchParams.set('ns', config.namespace);
    return address;
  }
  // Earned IDs are monotonic: patch individual IDs so delayed writes from an
  // older tab cannot erase a later award. Never send a complete save object.
  function writeCard(key, account, card) {
    const previous = read(field(key,'sent'));
    const patch = card && (previous?.displayName === card.displayName ? {} : {displayName:card.displayName});
    if (card) for (const id of card.achievements) patch['achievements/' + id] = true;
    return fetch(url('/' + encodeURIComponent(account.uid), account), {
      method:card ? 'PATCH' : 'DELETE', body:card ? JSON.stringify(patch) : undefined,
      keepalive:true, credentials:'omit', referrerPolicy:'no-referrer'
    });
  }
  const inFlight = new Map();
  async function send(key) {
    // The local queue survives navigation, offline play and changing heroes.
    const queueKey = field(key, 'outbox');
    while (localStorage.getItem(queueKey)) {
      // Start a keepalive request in the award handler itself whenever the
      // warmed-up identity is available. The next action may close this tab.
      const cached = read(field(key,'auth'));
      const account = fresh(cached) ? cached : await session(key);
      const raw = localStorage.getItem(queueKey);
      if (!raw) return;
      const card = JSON.parse(raw);
      inFlight.set(key,raw);
      const result = await writeCard(key, account, card);
      if (!result.ok) throw Error('Player update unavailable');
      // Another tab or a newer award can replace the queued snapshot in flight.
      if (localStorage.getItem(queueKey) !== raw) continue;
      if (card) put(field(key, 'sent'), card);
      else for (const item of ['name','auth','sent']) localStorage.removeItem(field(key,item));
      localStorage.removeItem(queueKey);
    }
  }
  let retryTimer;
  function flush(key) {
    if (pending.has(key)) return;
    const task = send(key)
      .catch(() => {
        if (!retryTimer) retryTimer = setTimeout(() => { retryTimer = null; drain(); }, 30000);
      }).finally(() => { pending.delete(key); inFlight.delete(key); });
    pending.set(key, task);
  }
  function saved(key, state) {
    try {
      if (!state || key !== activeKey || key !== profiles.saveKey() || !profiles.selectedExplicitly()) return;
      const card = {displayName:displayName(key),
        achievements:badges.describe(state).items.filter(item => item.earned).map(item => item.id)};
      const value = JSON.stringify(card);
      if (localStorage.getItem(field(key,'outbox')) === value) return;
      if (!localStorage.getItem(field(key,'outbox')) && localStorage.getItem(field(key,'sent')) === value) return;
      localStorage.setItem(field(key,'outbox'), value);
      flush(key);
    } catch { /* Local gameplay does not depend on network or storage availability. */ }
  }
  function drain() {
    try {
      for (const k of Object.keys(localStorage)) {
        if (k.startsWith(prefix) && k.endsWith('/outbox')) flush(k.slice(prefix.length,-7));
      }
    } catch {}
  }
  function remove(key) {
    try {
      if (read(field(key,'auth')) || localStorage.getItem(field(key,'outbox'))) {
        put(field(key,'outbox'), null);
        flush(key);
      }
    } catch {}
  }
  function setName(key, name) {
    name = typeof name === 'string' ? name.trim() : '';
    if (!validName(name)) return false;
    try {
      put(field(key,'name'), name);
      if (key === activeKey) saved(key, profiles.readSlot(profiles.activeSlot()));
      return true;
    } catch { return false; }
  }

  // The initial stream event includes offline players. Keep the last complete
  // roster for instant reopening and reconnect after a token or network change.
  function watch(render) {
    let source, timer, stopped = false, revision = 0, cached = null;
    try { cached = read(cacheKey); } catch {}
    function show(roster) {
      cached = roster || {};
      try { put(cacheKey,cached); } catch {}
      render(cached,'');
    }
    function reconnect() {
      if (stopped) return;
      revision++;
      source?.close();
      clearTimeout(timer);
      render(cached,'Reconnecting…');
      timer = setTimeout(connect,5000);
    }
    async function connect() {
      const run = ++revision;
      try {
        const account = await session(activeKey);
        if (stopped || revision !== run) return;
        const endpoint = url('',account);
        source = new EventSource(endpoint);
        // Initial data and replacements arrive at /. Child changes use relative
        // paths and can carry a multi-location PATCH. Fetch one fresh snapshot
        // after those events instead of rebuilding Firebase's tree in the UI.
        let change = 0;
        async function update(event) {
          const version = ++change;
          try {
            const eventData = JSON.parse(event.data);
            if (event.type === 'put' && eventData.path === '/') {
              show(eventData.data);
              return;
            }
            const result = await fetch(endpoint,{cache:'no-store', credentials:'omit', referrerPolicy:'no-referrer'});
            if (!result.ok) throw Error('Roster unavailable');
            const roster = await result.json();
            if (!stopped && revision === run && change === version) show(roster);
          } catch { if (!stopped && revision === run) reconnect(); }
        }
        for (const type of ['put','patch']) source.addEventListener(type,update);
        for (const type of ['error','cancel','auth_revoked']) source.addEventListener(type,reconnect);
      } catch { if (!stopped && revision === run) reconnect(); }
    }
    render(cached, cached ? 'Updating…' : 'Loading players…');
    connect();
    return () => { stopped = true; revision++; source?.close(); clearTimeout(timer); };
  }
  window.WillowmerePlayers = {saved, remove, displayName, setName, watch};
  // A second award can arrive while the previous write is still being
  // acknowledged. Dispatch the final snapshot before Android freezes the page.
  function leaving() {
    try {
      const raw = localStorage.getItem(field(activeKey,'outbox'));
      const account = read(field(activeKey,'auth'));
      if (raw && raw !== inFlight.get(activeKey) && fresh(account))
        writeCard(activeKey,account,JSON.parse(raw)).catch(() => {});
    } catch {}
  }
  addEventListener('pagehide',leaving);
  document.addEventListener('visibilitychange',() => {
    if (document.hidden) leaving();
    else { warmSession(); drain(); }
  });
  let refreshTimer;
  function warmSession() {
    if (!profiles.selectedExplicitly() || profiles.saveKey() !== activeKey) return;
    clearTimeout(refreshTimer);
    session(activeKey).then(account => {
      refreshTimer = setTimeout(warmSession,Math.max(1000,account.expires-Date.now()-119000));
    }).catch(() => {});
  }
  warmSession();
  addEventListener('online',drain);
  addEventListener('pageshow',drain);
  addEventListener('storage',e => {
    if (e.key === activeKey && profiles.saveKey() === activeKey) saved(activeKey,profiles.readSlot(profiles.activeSlot()));
  });
  if (profiles.selectedExplicitly()) saved(activeKey,profiles.readSlot(profiles.activeSlot()));
  drain();
})();
