# Uploaded Willowmere soundtrack

These files contain the user's original MP3 bytes, encoded as base64 text for
the authenticated Bitbucket publishing route. They have not been remastered,
trimmed, or recompressed. `sources.json` records the original names, byte counts,
durations, and SHA-256 digests; the asset test verifies each decoded payload.

| Asset | Scene |
| --- | --- |
| `village1/` | Village overworld |
| `alchemist1/` | Alchemist workshop and its connected rooms |
| `birds/` | Crow battles |
| `three-cries-above-strings/` | Rat battles, including the healer-cottage ambush |
| `puzzle1/` | Reedglass mechanisms and optional workshop repair puzzles |
| `strange1/` | Reedglass discovery, rest, and completion |

`recorded-music.js` fetches only the track requested after the player enables
music or makes a game gesture. It reconstructs an `audio/mpeg` Blob URL in the
browser. Each track is split into 512 KiB text parts to fit the publishing API;
its parts are requested concurrently and joined before decoding. This text
packaging adds roughly one third to the stored/uncached
transfer size; it avoids an additional audio decode or a quality-changing
transcode. The browser's media element handles MP3 playback. New cues reuse
the existing mute controls and pause while the page is hidden.

The old `/assets/willowmere-overworld-theme.mp3` and procedural scores remain
available as fallbacks. The archived `dist/` tree is not the live Pages game
and is not changed by this soundtrack update.

The later uploads `tense1_001.mp3` and `littleloop_001.mp3` are not assigned by
this update. Their placement needs a listening decision; file analysis alone
does not establish their mood or a musically seamless loop.
