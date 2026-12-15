# Veilfall

A single-player, browser-based tabletop adventure. Chapter I follows Aelira through the Hollow Vale. A run takes four or five successful encounters. Your choices at Ember Camp and Hollow Bridge determine the route.

## Play locally

Use a recent Node.js release and npm. Run `npm ci` once, then `npm run dev` and open the local address Vite prints. The game loads its art and fonts locally. Progress and preferences are stored in the browser for that site.

Select a glowing map marker to preview a route, or press **Begin Journey** for Thorn Pass. Swipe horizontally across the map on narrow screens. You can inspect each encounter without committing. A roll spends any bonuses you selected and saves the outcome immediately.

- Match or beat the target with a d20 and your skill bonus. Failure costs health. You can retry or choose another open path.
- Spending one focus rolls two dice and keeps the higher roll. Spending 12 gold adds 3. Combine them for difficult checks.
- The Rune Circle rewards you with a permanent bonus at the gate. Thorn Pass offers gold instead.
- Stop at the Watchtower for supplies or head straight to Ashen Rise.
- A potion restores up to 8 health. Drink it before reaching zero.

## Development

- `npm test` runs the game logic tests.
- `npm run build` creates a static production app in `dist/`. Use `npm run preview` to serve it locally.
- `npx playwright install chromium webkit` installs the browsers for `npm run test:browser`, which builds the game and plays both endings with controlled dice.
- The rules, encounter text, and route graph are in [src/game.js](src/game.js). [src/main.js](src/main.js) renders the map and handles dialogs and saves. [ART.md](ART.md) lists the original art prompts and asset paths.

## Attribution

This work includes material from the System Reference Document 5.2.1 (“SRD 5.2.1”) by Wizards of the Coast LLC, available at https://www.dndbeyond.com/srd. The SRD 5.2.1 is licensed under the Creative Commons Attribution 4.0 International License, available at https://creativecommons.org/licenses/by/4.0/legalcode.

Veilfall adapts d20 checks and advantage with fixed ranger bonuses, focus and gold costs, and encounter-specific consequences. The setting, characters, and story are original.

The interface uses Lucide icons and the Cinzel and Alegreya fonts from Fontsource. The fonts and icons are packaged with their licenses in the installed dependencies.
