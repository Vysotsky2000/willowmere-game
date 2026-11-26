/* Each index is one persisted action on this hero's work ticket.
   The last correct answer and the coin conversion share one save write. */
(function (root, factory) {
  if (typeof module === 'object') module.exports = factory(require('../tavern/counter-ledger.js'));
  else root.TorrenOrders = factory(root.MaraLedger);
})(globalThis, function (ledger) {
  'use strict';
  const samples = {
    plate: ['upper-left', 'lower-right', 'upper-right', 'lower-left'],
    hilt: ['fit-3', 'fit-4'],
    mail: ['across-left', 'down-right'],
    polish: ['heel', 'middle', 'tip']
  };
  const jobs = [
    {id:'watch', name:'Watch bracers', kind:'plate', silver:2, count:7, ready:9},
    {id:'yard', name:'Yard practice swords', kind:'hilt', silver:2, count:6, stock:50},
    {id:'scouts', name:'Scout mail', kind:'mail', silver:3, stock:27},
    {id:'parade', name:'Parade blades', kind:'polish', silver:2, count:8, ready:3},
    {id:'gate', name:'Gate bracers', kind:'plate', silver:3, count:9, ready:14},
    {id:'school', name:'School practice swords', kind:'hilt', silver:3, count:8, stock:65},
    {id:'riders', name:'Rider mail', kind:'mail', silver:3, stock:38},
    {id:'banner', name:'Banner blades', kind:'polish', silver:3, count:11, ready:4}
  ];
  function question(line, equation, answer, choices, hint) {
    return {line, equation, answer, choices, hint};
  }
  function questions(j) {
    if (j.kind === 'plate') {
      const total = j.count * 4, need = total - j.ready;
      return [question(j.count+' plates. Four rivets each. How many rivets?', j.count+' × 4', total, [total-4,total,total+4], 'Count the four corners once for each plate.'),
        question(j.ready+' rivets still hold. How many new ones?', total+' − '+j.ready, need, [need,need+2,total], 'Set the good rivets aside first.')];
    }
    if (j.kind === 'hilt') {
      const need = j.count * 7, left = j.stock - need;
      return [question(j.count+' grips. Each needs 7 cm. How much wood?', j.count+' × 7', need, [need+7,need-7,need], 'Count both pieces for every grip.'),
        question('The strip was '+j.stock+' cm. How much is left?', j.stock+' − '+need, left, [left+7,left,left-3], 'Start with the whole strip. Take away the grips.')];
    }
    if (j.kind === 'mail') {
      const full = Math.floor(j.stock/4), rem = j.stock%4;
      return [question(j.stock+' rings. Four per patch. How many full patches?', j.stock+' ÷ 4', full, [full,full+1,full-1], 'Each patch needs both pairs. Stop before a short patch.'),
        question('Keep the spare rings. How many are left?', j.stock+' − ('+full+' × 4)', rem, [4,rem===2?1:2,rem], 'Take four rings for every full patch.')];
    }
    const left = j.count-j.ready, strokes = left*3;
    return [question(j.count+' blades. '+j.ready+' are clean. How many still need work?', j.count+' − '+j.ready, left, [left+1,left-1,left], 'Move the clean blades off the bench.'),
      question('Three marks on each dull blade. How many marks to polish?', left+' × 3', strokes, [strokes,strokes+3,strokes-3], 'Count the three marks only on the dull blades.')];
  }
  function progress(s, j) {
    const saved = s.torrenOrders?.[j.id];
    const length = samples[j.kind].length + 2;
    if (saved === 'paid') return length;
    return Number.isInteger(saved) && saved >= 0 && saved < length ? saved : 0;
  }
  function advance(s, id, index, input) {
    const job = jobs.find(j => j.id === id);
    if (!job || !s.story?.outfitterQuestComplete || progress(s, job) !== index) return;
    const sample = samples[job.kind];
    const next = index+1, end = sample.length+2;
    if (index >= end) return;
    const expected = index < sample.length ? sample[index] : questions(job)[index-sample.length].answer;
    if (input !== expected) return;
    const result = {...s, torrenOrders:{...s.torrenOrders,[id]:next===end?'paid':next}};
    if (next === end) {
      Object.assign(result, ledger.coins(ledger.wealth(s) + job.silver*10));
      result.maraCounter = {...s.maraCounter, decimalPurse:true, revision:ledger.revision(s)+1};
    }
    return result;
  }
  return {jobs, samples, questions, progress, advance};
});
