# Math Quest: The Village of Willowmere — Bitbucket transfer

This public repository package is derived from the **existing ChatGPT Site v82**, not from an older map checkpoint or demo.

- Original Site ID: `appgprj_6ae66e7e69248191b6e9b449f96eb07f`
- Exact upstream Site source commit: `d17b236f583d8ef5f41d361514af92d8e8077cba`
- Exported: 2026-11-05
- Intended Bitbucket repository: `https://bitbucket.org/willowm/willowm.bitbucket.io`
- Public URL after publishing: `https://willowm.bitbucket.io`

## What is here

The original 378 Git-tracked files are preserved in their original relative locations. In particular, `dist/` is the unchanged deployed static build, and `migration-source/` is the TypeScript/PixiJS migration project. To serve the game on Bitbucket Pages, the 67 files in `dist/` were also copied to the repository root. Those additional copies are the only change to the gameplay tree: they make `/village-2d/`, `/combat/`, and the other existing absolute URLs work from the new domain.

Important locations:

| Path | Purpose |
| --- | --- |
| `index.html` | Redirects visitors to the playable village (`/village-2d/`), or to combat on saved encounter URLs |
| `village-2d/index.html` | Active 2D overworld and interactions |
| `combat/index.html` | Math combat and encounter flow |
| `healer/index.html`, `tavern/index.html`, `shop/index.html`, `house-books/index.html` | Indoor RPG areas, NPCs and quests |
| `profile-saves.js` | Browser character/profile saves |
| `skill-challenge.js` | Math checks and skill challenge logic |
| `moon-scare.js`, `listener-encounter.js`, `assets/night-witness-face-v1.webp` | Horror encounters and Night Witness assets |
| `willowmere-music.js`, `assets/willowmere-overworld-theme.mp3` | Original Willowmere music and playback |
| `assets/`, `healer/`, `tavern/`, `shop/`, `house-books/`, `village-2d/` | Runtime sprites, illustrations, audio, layouts |
| `dist/` | **Unmodified original Site v82 deployed tree** (the source of the root copies) |
| `migration-source/` | Unmodified TypeScript/PixiJS migration project, dependencies manifest, source and tests |
| `tests/`, `qa/` | Original upstream tests and verification scripts |

The original artwork, music, saves code, gameplay systems, outdoor hero size (49.6 world units), and larger indoor sprites have not been edited.

## Publishing from an Android phone

See [`UPLOAD_ANDROID.md`](UPLOAD_ANDROID.md). It explains how to use Termux and a Bitbucket API token to push **all files, including binary images and audio**, to the existing repository. The companion `upload_android.sh` stages the files in a freshly cloned repository, makes a non-force commit, and pushes to `main`; it never asks you to send your API token to another person or store it in a URL.

## Bitbucket Pages

Bitbucket Pages serves static files from the default branch's root. The repository must be named `willowm.bitbucket.io` in workspace `willowm`, and the root `index.html` must be lowercase. No Node server is required for the currently deployed browser game. `migration-source/` is optional future development source and is **not** the live runtime.

Do not set Bitbucket Pages to serve `migration-source/` or replace the root with a walkable-map demo.

## Character saves after the domain change

Willowmere character/profile saves are stored locally by the browser, scoped to the origin. The old ChatGPT Site and `https://willowm.bitbucket.io` have different origins, so saves on the old domain will not automatically appear on the new domain. The migration moves save/load **code**, not a user's local save data. Keep the existing Site available until character migration has been tested; do not clear browser storage or overwrite existing profiles.

## Verification notes

The source archive was verified against upstream commit `d17b236f583d8ef5f41d361514af92d8e8077cba`. Original game entry points and binary assets are present. Some upstream tests assume old build paths or generated preview files and may fail independently of the live v82 game. The new Bitbucket domain still requires browser QA after the first push (Android portrait, encounters, interiors, save/load, audio, game paths).

This package contains no account passwords, tokens, or Git credentials. The new Bitbucket commit ID will be different from the original Site commit because the Pages root copies and this documentation are additional files.
