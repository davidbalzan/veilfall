# Veilfall 0.5.3 playtest release

## Running or hosting

For source builds, use Node.js 26 (tested with 26.14.0), run `npm ci`, then `npm run build` and `npm run preview`. For a static package, unpack the web ZIP and run an HTTP server from the directory containing index.html. For example, use `python3 -m http.server 8080 --bind 127.0.0.1` and open http://127.0.0.1:8080/.

The hosted release uses `npm run build:score` with the two approved MP3s in `.work/score/main-theme.mp3` and `.work/score/hollow-vale.mp3`. This copies both tracks to public URLs in the build. Run `VEILFALL_CHROME=1 node tests/score.mjs` to check playback before deploying. Keep the masters outside the project. The default `npm run build` needs neither recording and omits the music controls.

Serve the complete directory at the origin root with correct JavaScript, CSS, font and MP3 types. Use HTTPS for public play. Paths under a subdirectory and direct file opening are unsupported. Deploy atomically and revalidate HTML and assets without content hashes. Keep previous hashed JS and CSS available for active sessions where possible. Retain the licenses directory. No API credentials, database or audio generation service is required.

The 3D campaign requires WebGL 2. Prefer hardware acceleration. Software rendering can be very slow. Use the campaign files button on the loading error screen to rescue a save if graphics initialization fails. Classic lives at /classic.html and keeps separate progress.

## Release checks

1. Install the browsers with `npx playwright install chromium webkit`. Run `npm run verify`. To run 3D tests on an installed Chrome use `VEILFALL_CHROME=1 npm run verify`. Inspect captures in test-results, including the small-screen guide, forecast, file preview and village.
2. Run `VEILFALL_CHROME=1 npm run test:startup` with other workloads quiet. Compare five fresh visits at 1280 × 800, 20 Mbps and 80 ms latency. The script selects New Campaign and skips the introduction. It counts bytes for completed network requests through the first enabled action, then confirms that Move opens the target picker. Additional scenery, material detail, audio and world travel bring later downloads.
3. Build from the source ZIP in a clean directory. Compare every production file including licenses/assets.txt and the audio clips. Check for unwanted private files or credentials. Verify the archive checksums with `shasum -a 256 -c SHA256SUMS` from the package directory.
4. Test with a disposable browser profile. Move, reload, enter World, return, export, preview and cancel an import. Verify the deployed entry point, audio and credits. Record the deployment ID and keep the last compatible build.

## Rollback rehearsal

0.5 uses save format 2 and terrain generator 1. Camp choices, equipment, the king’s second phase and final outcomes persist. Format 1 saves from 0.4 and 0.3 are backed up on migration. Old builds reject format 2. The reader accepts compatible legacy files. Older versions do not understand a suspended quest. Preserve the current version and ask players to export before moving between versions.

For a 0.2 fallback, build a **separate copy** of the previous source with its storage key in src/vale/main.js changed from `veilfall.abbey.1` to `veilfall.rollback.02`. Keep that version visibly identified as temporary. In the current source tree, build and run `VEILFALL_CHROME=1 node tests/rollback.mjs /absolute/path/to/isolated-old/dist`. The rehearsal opens the fallback at the same local origin as a saved patrol, verifies byte-for-byte preservation, then restores the current version and verifies both battles.

If a rollback is required, restore the compatible or isolated build as a unit. Announce that the fallback uses separate progress. Keep the current save untouched. Restore the corrected version, check the patrol and confirm the exact party state after retreat. Never clear browser storage as a recovery measure.

## Privacy and release decisions

Game progress and preferences use local browser storage. Files are read in the browser. Shared links use a URL fragment containing the terrain version, mission, style and seed. The game has no account system or gameplay telemetry. Static hosts can receive request metadata. Confirm the production host's log settings and retention before a wider launch.

The source repository and hosted playtest are public. No project-wide license has been granted. Review ownership, the ElevenLabs recordings, third-party terms, Classic attribution, generated artwork, name and crest before redistributing. See [asset notes](../ASSETS.md), [Classic](../CLASSIC.md), [illustrations](../ART.md) and [the product draft](../PRD.md).

## Evidence and limits

The 0.3 desktop cold-load run on an Apple M3 Pro using Chrome and Metal recorded 11.382, 10.632, 10.834, 11.464 and 11.810 seconds. The median visit transferred 18,498,471 bytes through readiness. An earlier build blocking on material detail and distant architecture took 15.748 seconds at the median. These are local preview measurements under simulated network conditions. They do not predict every hosted visit.

The automated rules checks include two 18-battle simulations, seven additional camp battles on the exploration route, all 20 die orientations and all 11 rigs. Browser coverage includes Chrome for the 3D game and Playwright Chromium and WebKit for Classic. Resizing a browser cannot qualify a physical phone. Outstanding checks include the five-minute frame and memory route on reference devices, 3D Safari and Firefox testing, independent self-hosting and encounter creation, and human playthroughs. Use [the playtest sheet](PLAYTEST.md) to record results.
