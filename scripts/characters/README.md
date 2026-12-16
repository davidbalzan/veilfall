# Veilfall character workshop

Open the [hosted studio](https://veilfall.davidbalzan.com/scripts/characters/studio) or run `npm run dev` from the repository root and open [the local studio](http://127.0.0.1:5173/scripts/characters/studio.html). Drag a figure to turn it, use the wheel or Detail for close-ups, and use the arrow keys to change characters. The studio loads the same GLBs and procedural poses as the campaign.

Open [Aelira in close-up](http://127.0.0.1:5173/scripts/characters/studio.html?detail#ranger) to inspect the eyes. **Action** previews the selected hero’s skill. **React** plays the hit reaction. **Pause** holds the exact pose while you rotate the camera. The studio starts paused on systems with reduced motion enabled.

## Rebuild

The game uses the checked-in GLBs directly. To edit the sculpts, start with the original 2048-pixel Mint GLBs from [the asset list](../../ASSETS.md). Name each file after its entry there and place it in `.work/cast/original`, or set `CAST_SOURCE` to that directory. The authoring pass expects the original static meshes. Reusing the finished models as inputs would apply the new layers twice.

From the repository root with Node 26 and the game dependencies installed, run the following commands.

```sh
npm ci --prefix scripts/characters
node scripts/characters/build.mjs
VEILFALL_CHROME=1 node scripts/characters/portraits.mjs
node --test tests/rig.test.js
```

Pass names such as `ranger guard seer` to the build script to replace only those assets. The portrait step uses a temporary local Vite server and installed Chrome. Omit the environment variable to use Playwright Chromium.

## Geometry and animation

Each mesh faces +Z. One standing height is one unit in the file. The ornament and surface routines use thousandths of that height. The runtime centers figures on their hips so asymmetrical capes and ornaments do not move the selection point.

- `bind.mjs` finds connected foot geometry, places joints, and smooths skin weights across UV seams.
- `face.mjs`, `heroes.mjs` and `adversaries.mjs` build fitted surfaces with the primitives in `geometry.mjs`. Each finish shares a draw call across its pieces. `regalia.mjs` fits braids, brow ridges, pendants and heraldry to those surfaces. Aelira and Lyra use two extra joints on each side so the tips of the locks can trail the head.
- Aelira and Lyra have a separate skinned mesh named `Expression`. Its five morph targets control blinking, left and right gaze, concentration and a softer expression. Keep vertex order identical across all five sculpts. Only the face stores displacements, so the costume and body share the same geometry across expressions.
- `finish.mjs` creates the metal normal and roughness maps and the seamless swatches for skin, hair and woven fabric. `occlusion.mjs` estimates contact shading from 48 directions in the bind pose.
- `build.mjs` packs four influences per vertex and writes glTF 2.0 with EXT_meshopt_compression. Use a viewer with Meshopt support. Animations are calculated in [rig.js](../../src/vale/rig.js) from movement and combat events.
