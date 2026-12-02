# Uploaded soundtrack review

Base: `3103f20b4023e7e10d2c73e5cece797b203b3008`.

## Implemented

- Updated village recording, Alchemist room recording, and crow battle recording.
- Puzzle recording in Reedglass mechanisms and optional workshop repairs.
- Provisional mystery recording in Reedglass arrival, rest, and completion.
- Existing music preferences, save files, game progression, original MP3, and
  unrelated procedural scores are preserved.
- No assignment for the later tense or little-loop uploads.

The authenticated publishing API accepts text and rejects requests above its
payload limit. The uploaded MP3 bytes are therefore packaged without any audio
transcoding in base64 parts. Each part is at most 512 KiB plus its newline.
Only the currently requested track is fetched, after a user gesture. See the
source hashes in `assets/music/sources.json` and the reconstruction asset test.

## Verified

- `npm test`: 519 tests passed; zero failures.
- Asset reconstruction matches all five original SHA-256 digests and byte counts.
- Focused runtime tests exercise load sharing, cancellation, retry, mute,
  late promises, hidden pages, restored pages, scene changes, and music controls.
- Music scene tests cover Reedglass transitions and workshop repair restoration.
- `git diff --check` passes.

## Remaining release check

`qa/uploaded-soundtrack-portrait.py` is prepared for 393×852 and 320×680 with
disposable fresh and progressed saves. Its Python syntax has been checked.
Actual browser playback and rendered phone controls have **not** been verified:
the available Chromium launcher points to a missing executable, and the standard
Playwright browser installation is blocked with HTTP 403 from its download host.

Run that script in an environment with Chromium, inspect its screenshots, and
audition the transitions before merging. The Willowmere Build skill requires
these rendered mobile checks; unit tests alone do not satisfy that release gate.

No audio instrumentation, musical mood, or loop seam has been judged by listening
in this session. Runtime levels were chosen conservatively using measured
loudness. This change belongs in a draft PR until the remaining checks pass.
