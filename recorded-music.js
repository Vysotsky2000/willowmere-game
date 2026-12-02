/* Uploaded soundtrack, stored as text for the repository publishing route.
   Only compressed MP3 bytes are retained; callers load after a player gesture. */
(() => {
  'use strict';
  // The publishing connector accepts small text files. Parts are joined in
  // their original order before decoding, without changing the MP3 bytes.
  const tracks = Object.freeze(Object.fromEntries(Object.entries({
    village1: 8, birds: 4, puzzle1: 3, alchemist1: 6, strange1: 3
  }).map(([id, count]) => [id, Object.freeze(Array.from({ length: count }, (_, i) =>
    '/assets/music/' + id + '/part-' + String(i + 1).padStart(2, '0') + '.b64'))])));
  const cached = new Map(), pending = new Map();
  function cancelled() {
    const error = new Error('Music request cancelled');
    error.name = 'AbortError';
    return error;
  }
  function load(id, { signal } = {}) {
    if (!Object.hasOwn(tracks, id)) return Promise.reject(new Error('Unknown music track'));
    if (signal?.aborted) return Promise.reject(cancelled());
    if (cached.has(id)) return Promise.resolve(cached.get(id));
    let request = pending.get(id);
    if (!request) {
      request = { controller: new AbortController(), listeners: new Set() };
      pending.set(id, request);
      const current = request;
      current.promise = Promise.all(tracks[id].map(path =>
        fetch(path, { signal: current.controller.signal, cache: 'force-cache' }).then(response => {
          if (!response.ok) throw new Error('Music could not be loaded');
          return response.text();
        })))
        .then(parts => {
          if (current.controller.signal.aborted) throw cancelled();
          const binary = atob(parts.join('').trim()), bytes = new Uint8Array(binary.length);
          for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
          if (!bytes.length) throw new Error('Music file is empty');
          const url = URL.createObjectURL(new Blob([bytes], { type: 'audio/mpeg' }));
          cached.set(id, url);
          return url;
        })
        .catch(error => { current.controller.abort(); throw error; })
        .finally(() => { if (pending.get(id) === current) pending.delete(id); });
    }
    const current = request;
    return new Promise((resolve, reject) => {
      const listener = {};
      const clean = () => {
        current.listeners.delete(listener);
        signal?.removeEventListener('abort', abort);
      };
      const abort = () => {
        clean();
        if (!current.listeners.size && pending.get(id) === current) {
          pending.delete(id);
          current.controller.abort();
        }
        reject(cancelled());
      };
      current.listeners.add(listener);
      signal?.addEventListener('abort', abort, { once: true });
      current.promise.then(url => {
        clean();
        if (signal?.aborted) reject(cancelled());
        else resolve(url);
      }, error => { clean(); reject(error); });
    });
  }
  window.WillowmereRecordedMusic = { load, tracks };
})();
