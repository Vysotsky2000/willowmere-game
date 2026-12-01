# Players roster

The game uses anonymous Firebase Auth in the existing Willowmere test project. Each local save generation has its own identity. The persistent roster is stored at `/players/{uid}`. The only public fields are `displayName` and a set of earned badge IDs under `achievements`. Gameplay works offline and pending updates retry on reconnect or the next game visit.

For release, merge **only** the `rules.players` subtree from `database.rules.json` into the existing Realtime Database rules. Preserve the private connection diagnostic and other project paths. The included Firebase configuration is for local emulator testing. With the new rules active, repeat the sample-player smoke test before publishing Pages.

Run the portrait checks with local Firebase Auth and Realtime Database emulators:

```sh
firebase emulators:exec --only auth,database --project demo-willowmere --config players/firebase.json 'WM_CHROME=/usr/bin/chromium python qa/players-streak-portrait.py'
```
