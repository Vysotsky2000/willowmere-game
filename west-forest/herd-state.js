// Both outdoor maps use the same saved herd and riding-lesson eligibility.
(function () {
  const herd = [
    { id: 'bracken', name: 'Bracken', place: 'oak', coat: 'chestnut', x: 1030, y: 479 },
    { id: 'ripple', name: 'Ripple', place: 'pool', coat: 'silver', x: 1018, y: 796 },
    { id: 'ember', name: 'Ember', place: 'glade', coat: 'dark', x: 272, y: 550 }
  ];
  function progress(save) {
    const raw = save?.story?.westHerd || {};
    const valid = (list) =>
      herd.map((h) => h.id).filter((id) => Array.isArray(list) && list.includes(id));
    const home = valid(raw.home);
    return {
      started: raw.started === true,
      home,
      following: valid(raw.following).filter((id) => !home.includes(id)),
      trained: home.length === 3 && raw.trained === true
    };
  }
  globalThis.WillowmereHerdState = {herd, progress};
})();
