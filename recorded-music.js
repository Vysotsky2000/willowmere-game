/* Uploaded soundtrack, stored as text for the repository publishing route.
   Compact loop renditions are preferred; the original MP3s remain available.
   Callers load only after a player gesture. */
(() => {
  'use strict';
  // The publishing connector accepts small text files. Parts are joined in
  // their original order before decoding, without changing the MP3 bytes.
  const paths = (id, count) => Object.freeze(Array.from({ length: count }, (_, i) =>
    '/assets/music/' + id + '/part-' + String(i + 1).padStart(2, '0') + '.b64'));
  const tracks = Object.freeze(Object.fromEntries(Object.entries({
    village1: 8, birds: 4, puzzle1: 3, alchemist1: 6, strange1: 3, 'three-cries-above-strings': 4
  }).map(([id, count]) => [id, paths(id, count)])));
  const loopTracks = Object.freeze(Object.fromEntries(Object.entries({ village1: 6, birds: 2, puzzle1: 2, alchemist1: 4, strange1: 2, 'three-cries-above-strings': 2 })
    .map(([id, count]) => [id, paths(id + '-loop', count)])));
  function supportsLoop() {
    return Boolean(window.document?.createElement('audio')?.canPlayType?.('audio/ogg; codecs="opus"'));
  }
  async function getBytes(parts, parent, requireOgg) {
    const controller = new AbortController();
    const abort = () => controller.abort();
    parent.addEventListener('abort', abort, { once: true });
    try {
      if (parent.aborted) throw cancelled();
      const received = await Promise.all(parts.map(path =>
        fetch(path, { signal: controller.signal, cache: 'force-cache' }).then(response => {
          if (!response.ok) throw new Error('Music could not be loaded');
          return response.text();
        })));
      if (parent.aborted) throw cancelled();
      const binary = atob(received.join('').trim()), bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      if (!bytes.length || (requireOgg && !binary.startsWith('OggS'))) {
        throw new Error('Invalid music file');
      }
      return bytes;
    } catch (error) {
      controller.abort();
      throw error;
    } finally { parent.removeEventListener('abort', abort); }
  }
  async function getUrl(id, signal) {
    if (supportsLoop()) {
      try {
        const bytes = await getBytes(loopTracks[id], signal, true);
        if (signal.aborted) throw cancelled();
        return URL.createObjectURL(new Blob([bytes], { type: 'audio/ogg' }));
      } catch {
        if (signal.aborted) throw cancelled();
        // Keep the exact uploads as a fallback for unsupported or missing renditions.
      }
    }
    const original = await getBytes(tracks[id], signal, false);
    if (signal.aborted) throw cancelled();
    return URL.createObjectURL(new Blob([original], { type: 'audio/mpeg' }));
  }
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
      current.promise = getUrl(id, current.controller.signal).then(url => {
        if (current.controller.signal.aborted) {
          URL.revokeObjectURL(url);
          throw cancelled();
        }
        cached.set(id, url);
        return url;
      })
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
