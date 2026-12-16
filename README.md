# Veilfall · 0.5.3

A single-player, turn-based 3D tabletop campaign for WebGL 2 browsers. Three heroes cross the Hollow Vale, the White March, and the Cinder Throne in 18 main battles. The first act has eight optional encounters, including the Reedford patrol. All 3D models, materials, lights, fonts and effects run locally.

[Play the campaign](https://veilfall.davidbalzan.com/) · [Watch a tabletop roll](previews/tabletop.mp4) · [Release guide](docs/RELEASE.md) · [Changelog](CHANGELOG.md) · [Contributor guide](CONTRIBUTING.md)

[Draft product requirements](./PRD.md) · [PDF edition](./Veilfall-PRD.pdf)

[Explore the character studio](https://veilfall.davidbalzan.com/scripts/characters/studio) · [Watch the heroes](https://veilfall.davidbalzan.com/previews/hero-motion.mp4)

![Aelira, Garran and Lyra in their campaign attire](previews/fellowship.png)

## Start

Tested with Node.js 26 and npm. Run `npm ci` once, then `npm run dev` and open the local address Vite prints. The default page opens the title menu. The earlier illustrated prototype lives at [classic.html](./classic.html) and keeps a separate save.

## New in the Hollow Vale

- Attack to roll a 3D d20 on the terrain. Each target gets its own roll. A roll of 1–3 subtracts one damage, 4–17 keeps base damage, and 18–20 adds three. The die glows, lifts from the table and shows the result for 2.2 seconds before the attack begins. Review rolls in **Journal → Battle log**. Turning off Animations gives instant results. **Settings → Tilt-shift lens** controls the miniature effect in battle and on the road. Overhead view stays sharp.
- After the Abbey, choose **Visit camp** before training. During battle use **C** or the journal to read previous decisions. Trading, conversations and quests are available at victory or before spending an action after training. Equip purchases from the shared pack. Each hero can carry one weapon, one piece of armor and one relic. Selecting a worn item transfers it or unequips it.
- Ask about the fourth bowl, the deserter’s colours and the girl in the well. Each hero can earn one of two talents. Return to camp after side battles for new conversations. Explore the Reedford ferry route in World before finishing the Vale. Training after the king closes all remaining Vale quests.
- The first act includes camp visits to Ashwick and Dunmere. The travelling merchants stay available in later acts. Final choices are saved permanently. Export before deciding to revisit a different outcome.
- The original spoken mission briefings remain. Additional conversations, chapter scenes and endings are text. The new build reads older campaigns and backs up format 1 before writing format 2.

## Title menu

- Tap the fullscreen icon in the top right or press **F** to enter or leave fullscreen. You can also use **Settings → Fullscreen**, the camera controls in battle or the button next to **Saves** in World.
- If your phone blocks fullscreen in a tab, look for **Add to Home Screen** in its Share or browser menu, then open Veilfall from the new icon. Export an existing campaign from **Campaign files** first, since the Home Screen app may use separate storage.
- Select **New Campaign** for the narrated opening at the Fallen Abbey. Choose **Meet the party** to learn the heroes’ skills or **Skip intro** to go straight to battle. Escape returns to the title before entering the battle.
- **Continue** resumes your local battle, journey or patrol. **Load Campaign** opens file import and backup recovery. The save stays intact when you leave a new introduction before entering battle.
- Use the arrow keys and Enter, Tab through the controls, or tap an option. The speaker at the bottom right mutes all sound. **Settings → Main menu** returns from a battle. The game remembers committed actions and travel progress.
- Shared battlefield links open the preview directly when the saved mission allows it.

## Play

- On the first turn at the Fallen Abbey, the guide follows the selected hero and their remaining actions. Choose **Skip guide** or press **G** to hide it. Turn it back on with **Settings → First turn guide**.
- Choose **Move**, **Strike** or a skill to preview legal targets. Use **←** and **→** or the on-screen arrows, then confirm with **Enter** or the named action button. **Escape** or **×** cancels for free. Clicking a highlighted target directly still performs the action immediately.
- The gold marker shows the selected target. Damage ranges include elevation, Shield Rush, armor and Guard before the target's remaining HP caps the loss. Starfall shows the primary target's range and the number of nearby foes hit. Renew shows total healing across affected allies.
- Click a hero or portrait, then a tile or enemy. Each hero can spend two actions per turn. Click a command to preview the legal targets. A single enemy can be targeted multiple times.
- Aelira can hit a cluster with Starfall. Garran can rush and stun an enemy. Lyra can heal the group around a friendly target. Skills normally recharge in three rounds.
- End your turn to let opponents act. Complete the displayed objective even if the enemies are gone. Land on both gold shrines for a seals mission. On a hold mission, occupy the central rune at the end of three rounds. In a hunt, defeat the crowned enemy. King Osric has a second phase.
- Upgrade a hero between battles. The party also gains health over the campaign. Spend 30 gold for another potion at the start of every future battle.
- The journal shows story, stats, the battle log and campaign progress. The settings menu controls sound, motion, resolution, retries and access to the main menu. The game saves locally for the current browser and site.

## Keep your progress

Open **Settings → Campaign files**, or **Saves** while travelling. Export a JSON file before switching browser, device or site address. Then open the same menu on the destination, choose **Import file**, check the mission, round and seeds, and confirm **Replace and resume**. Import runs locally. Preferences stay on the device. Classic uses its own save system.

**View backup** previews the last save preserved during migration or replacement. Each confirmed import replaces that backup. An unreadable or newer save is protected. If you see **Not saved**, export your current session before closing the page. Download the original separately if offered. If a second tab changed the campaign, reload to pick up that tab’s version after exporting. Free space or enable local storage before importing.

## Audio

The new campaign introduction plays the opening narration. On later missions the first battle input starts any unheard introduction. Open **Settings** first to mute before playing. **All sound**, **Auto narration**, **Ambience** and **Sound effects** are saved in this browser. The journal includes the full text and a play or stop button for the current introduction. World mode has its own button for the same master mute.

On the hosted game, select **Play theme** to hear *Those We Have Forgotten*. Choose **World** in the Hollow Vale to hear its exploration theme. **Title music** and **Travel music** are separate settings. The music recordings are excluded from the source distribution.

The 3D campaign loads prerecorded MP3s from this site. Playing, testing, building and hosting require no ElevenLabs credentials. Classic retains its synthesized audio.

To reproduce the campaign audio locally, extract the dry clips from the 0.5.3 commit with `git archive f413a5f public/audio | tar -x -C /tmp/veilfall-original` after creating that directory. With FFmpeg on the path, run `node scripts/sound.mjs /tmp/veilfall-original/public/audio`. The output goes to `public/audio`. To audition a separate mix, pass another output directory as the second argument.

## Explore the world

Choose **World** (the globe on narrow screens) or press **M** during your turn. The current fight pauses. The party travels on a continuous 16,384 × 16,384 metre landscape with a road linking the 18 campaign sites. The overland view and tactical battles have separate positions. **Resume battle** or **Escape** returns to the current fight from anywhere.

- Walk with **WASD** or the arrow keys. Hold **Shift** to run. Tap the terrain or circular map to travel to a point. Drag to turn or tilt the camera, scroll to zoom, and press **N** on the map to face north.
- **Find ruins** leads to a nearby unexplored site. Each discovery grants two gold once. Blue dots indicate ruins, grey dots indicate visited ruins and the gold dot marks the current mission.
- **Follow beacon** leads to the current campaign site. Choose **Enter battle** when you arrive. Later campaign fights stay locked until you clear the preceding ones.
- Enable **Travel between battles** to return to the road at the cleared site after training. Leaving this unchecked keeps the original direct transition to the next fight.
- Position, discoveries and travel preference save in the campaign. The world takes its seed on first entry. Rerolling a tactical map leaves that world intact. Starting a new campaign resets it.

The browser generates 32 × 32 metre regions locally. It keeps a 5 × 5 window around the party, generates the inner area first, then fills the outer ring incrementally. Unloading releases region geometry and instance transforms. Terrain, vegetation and ruins reproduce from the same world coordinates. Only the journey state and discovery IDs go into the save. The paused battle stays available in memory.

### The Bell at Reedford

During Act I, open **World** and choose **Reedford** or press **R** to follow the road. Speak with Mara and Orrin. Follow the lanterns to recover the bell without combat, or challenge the watch after training and before spending an action in the next battle. You can scout and track the patrol while a fight is paused. Tick **Travel after training** at victory to take the road straight away.

Defeating the watch opens the ferry, clears the patrol and awards eight gold once. The hidden landing opens a shortcut and leaves the patrol on duty. Use the ferry to reach the current mission. You can also ignore the village. Unfinished requests close at the end of Act I.

## Battlefields

Open the map icon beside the journal to preview **River crossing**, **Shattered cloister**, **Twin lakes**, **Split ravine**, **High passes** or **Flooded islands**. Choose a terrain pattern and enter a seed from 0 to 4294967295, or use **Randomize**. Previewing leaves your battle alone. **Generate and restart** restarts this encounter with your existing campaign upgrades. The terrain choice applies to this battle, and the seed carries into later battles. A normal retry keeps the layout. Choose **Share layout** to copy a preview link containing only the generator version, mission, terrain and seed. Opening it while playing a different mission allows preview only. A matching layout still needs your confirmation to restart the battle. Combat rolls are independent.

Each battlefield has 192–352 tiles. The generator connects objectives, protects routes through obstacles and keeps at least 60% of the board walkable. All walkable tiles belong to a single connected area. Diagonal movement needs at least one open side. Timber bridges and stone crossings span water and lava. Ranged attacks against lower ground deal two extra damage. Ending a move on a green spring restores up to six health and uses the spring for the battle.

The first time a save from the 7×6 board loads, figures redeploy on the new map. Health, actions, upgrades, round, objective progress and queued enemy turns carry over. The original save is backed up as `veilfall.abbey.1.original` when browser storage is available.

The square movement grid sits beneath a continuous landscape. Select **Move** to reveal legal destinations on the terrain. The minimap and battlefield preview use the same height and trail data as the 3D view.

## Camera and animation

Click or tap the minimap to jump to a tile. Drag to orbit, scroll or pinch to zoom, and right-drag or Shift-drag to pan. The camera controls on the right switch to an overhead view, focus on the selected miniature, or restore the starting view. Use number keys 1–5 for commands, H to cycle heroes, Tab to move focus, Space to end the turn and Escape to clear targeting.

Use the eye icon to watch a selected hero up close. [See the three heroes in motion](previews/hero-motion.mp4). Aelira and Lyra glance around and change expression as they cast. Garran dips his helmet and shifts his shoulders to brace. **Settings → Animations** controls idle poses, expressions, strides, spellcasting, attacks and hit reactions. New players start with animations off if the browser requests reduced motion.

## Development

- For a development pass, choose one outcome from [the PRD](./PRD.md), implement it with a regression check, then run `npm run verify`. This runs the unit tests, builds once and exercises the board, world travel, audio, Classic, portable saves, Reedford and camp in sequence. Install the browsers once with `npx playwright install chromium webkit`. Review captures in `test-results/` for visual changes.
- `npm run build` creates a static production app in `dist/`. Use `npm run preview` to serve it.
- `npm test` checks 3,888 generated battlefields, camera picking and terrain on 54 landscapes, all 11 character rigs, two full campaigns, save migration and combat rules. Install Chromium with `npx playwright install chromium` for `npm run test:browser`, which exercises the production game with software WebGL. It uses saved battle fixtures to check transitions and late encounters. The classic mode has separate browser checks with `npm run test:classic`.
- `npm run test:travel` exercises region crossings, exploration rewards, reloads, mobile resizing, keyboard travel, return to combat and optional travel after a victory in Chromium.
- `npm run test:audio` exercises audio playback, narration controls, saved preferences and world mute in Chromium.
- `npm run test:menu` exercises the opening, keyboard controls, settings, narration, returning to the title and continuing a save.
- `npm run test:files` and `npm run test:quest` isolate the save and Reedford browser checks. Set `VEILFALL_CHROME=1` to run the 3D suites on installed Google Chrome with GPU acceleration. The default uses Playwright Chromium with software WebGL support.
- `npm run check:encounter` checks the story and eight encounters across 192 generated layouts each. See [Writing a Vale adventure](docs/ADVENTURES.md) to create a conversation and follow-up battle. See [Contributing](CONTRIBUTING.md) to try a different encounter.
- [World generation](src/vale/expanse.js) defines the landscape, sites and active window. [Regions](src/vale/regions.js) creates and disposes terrain and scenery. [Travel](src/vale/travel.js) handles overland controls, camera, map and party.
- [Campaign rules](src/vale/campaign.js) contain the encounters, AI, movement and progression. [Board](src/vale/board.js) handles camera, selection and animation. [Terrain](src/vale/terrain.js) builds the seeded battlefields. [Landscape](src/vale/landscape.js) generates the slopes, shorelines and paths. [Scenery](src/vale/scenery.js) assembles the environments. [Rig](src/vale/rig.js) poses the skeletons embedded in all eleven [character models](scripts/characters/README.md). [UI](src/vale/main.js) handles saves, turns and controls.
- [3D asset credits](ASSETS.md) list the sources for the models and materials. The original prototype has its own [notes and rules credits](CLASSIC.md).
