# 3D asset credits

## Mint

These [CC0](https://creativecommons.org/publicdomain/zero/1.0/) GLBs are local to the game. The eleven character GLBs use Mint base meshes with new facial geometry, costume pieces, crests and creature details. The [character tools](scripts/characters/README.md) bake skeletons, skin weights, material detail and contact shading into the models. The portraits are renders of the same models. Three.js uses Meshoptimizer to decode the characters and simplify repeated scenery.

- [ranger.glb](https://mint.gg/free-3d-models/female-elf-warrior)
- [guard.glb](https://mint.gg/free-3d-models/armored-fantasy-knight)
- [seer.glb](https://mint.gg/free-3d-models/female-sorceress)
- [bone.glb](https://mint.gg/free-3d-models/armored-skeleton-knight)
- [wolf.glb](https://mint.gg/free-3d-models/dire-wolf)
- [lich.glb](https://mint.gg/free-3d-models/lich-undead-sorcerer)
- [demon.glb](https://mint.gg/free-3d-models/armored-demon-lord)
- [troll.glb](https://mint.gg/free-3d-models/cave-troll)
- [golem.glb](https://mint.gg/free-3d-models/stone-golem)
- [dragon.glb](https://mint.gg/free-3d-models/black-dragon)
- [shade.glb](https://mint.gg/free-3d-models/dark-elf-warrior)
- [arch.glb](https://mint.gg/free-3d-models/stone-archway)
- [abbey.glb](https://mint.gg/free-3d-models/ruined-gothic-abbey)
- [column.glb](https://mint.gg/free-3d-models/greek-marble-column)
- [keep.glb](https://mint.gg/free-3d-models/dark-fantasy-castle)
- [tower.glb](https://mint.gg/free-3d-models/dark-wizard-tower)
- [wall.glb](https://mint.gg/free-3d-models/ruined-brick-wall)

## Poly Haven

[CC0 asset license](https://polyhaven.com/license). Downloaded the following scans, textures and lighting data. The models were repacked as GLBs. The fir texture was combined with its alpha mask for branch geometry.

- [fern](https://polyhaven.com/a/fern_02)
- [stones](https://polyhaven.com/a/rock_moss_set_01)
- [idol](https://polyhaven.com/a/gothic_statue)
- [rock](https://polyhaven.com/a/mossy_rock)
- [floor](https://polyhaven.com/a/monastery_stone_floor)
- [soil](https://polyhaven.com/a/forest_ground_04)
- [ash](https://polyhaven.com/a/burned_ground_01)
- [paving](https://polyhaven.com/a/mossy_cobblestone)
- [ice](https://polyhaven.com/a/snow_02)
- [fir](https://polyhaven.com/a/fir_tree_01)
- [forest](https://polyhaven.com/a/forest_slope)

## Libraries

Three.js renders the 3D scene. The interface uses Lucide icons with Cinzel and Alegreya from Fontsource. Copies of the licenses are in public/licenses.

## Campaign audio

The 18 chapter recordings use the mission stories from `src/vale/campaign.js`, George (JBFqnCBsd6RMkjVDRZzb) and Eleven Multilingual v2. The original narration, environmental loops and selected sound effects came from [ElevenLabs](https://elevenlabs.io/) on 15 December 2026.

The current mix includes 18 locally remastered readings, three stereo regional loops and 14 effects. [The offline sound script](scripts/sound.mjs) layers synthesized sounds with the original footsteps, impact, guard and spell recordings. The other cues use original synthesis. The motion preview uses this mix. The Suno themes stay separate.

These recordings are separate from the CC0 model and texture collections. Keep the attribution and verify audio rights before any commercial reuse or open-source redistribution. See [ElevenLabs licensing guidance](https://elevenlabs.io/docs/help-center/account/general/what-happens-to-my-content-after-my-subscription-ends).

## Hosted soundtrack

*Those We Have Forgotten* (title) and *The Hollow Vale* (exploration) were generated with [Suno](https://suno.com/). The hosted game streams MP3 playback copies. The source repository contains neither recording.

## Title and introduction

The original title scene and Fallen Abbey illustration in `public/art/veilfall.webp` and `public/art/abbey-bell.webp` were generated with ImageGen on 15 December 2026. The interface adds the title lettering, crest, menu frame and particles separately. The dialog corners use the project's vector artwork in `public/ornament.svg`. The hero portraits come from the campaign models listed above. The opening reuses the first chapter recording.

The GitHub repository link uses [the mark-github icon from GitHub Octicons](https://github.com/primer/octicons/blob/main/icons/mark-github-24.svg). The MIT license notice is included in `public/licenses/octicons.txt`.

The battle header uses `public/art/vale-banner.webp`, a cloth interpretation of the Veilfall crest generated with ImageGen from an in-game screenshot and encoded as WebP. The main menu keeps the original vector emblem.

The social preview in `public/art/veilfall-og.jpg` was generated with ImageGen from the Veilfall welcome screen and encoded as a 1200 × 630 JPEG.
