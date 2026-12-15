# Working on Veilfall

See [Writing a Vale adventure](docs/ADVENTURES.md) to add a companion conversation, a camp battle and a persistent reward through JSON.


The public playtest repository is available for review. Public contributions and licensing are pending the project owner's decision. See [the conduct guide](CODE_OF_CONDUCT.md).

## Try a different encounter

1. Use Node 26 and run `npm ci`. Start `npm run dev` with a fresh browser profile. Preserve any important campaign with **Settings → Campaign files → Export campaign**.
2. Copy [Reedford](src/vale/encounters/reedford.json) to a scratch file. Change the story, replace the middle enemy with `shade` and set `mode` to `hunt`. The first enemy now carries the crown.
3. Run `npm run check:encounter -- path/to/example.json`. This checks the schema and tests routes across 32 seeds at each of five possible points in Act I. Supply multiple files to check IDs for collisions.
4. To play the variant, replace the contents of the Reedford JSON with the checked example in your working copy. Keep the ID `reedford` for the existing quest. Complete the Abbey, check **Travel after training**, train, press **R** on the road and challenge the watch. Check the preview, win, loss, retreat and reload. Restore the original JSON before using a regular save.

The pilot has one built-in encounter slot. Installing additional quests still requires connecting them to the campaign and travel rules. Encounter data contains plain text and numbers. No scripts or external URLs are loaded from it.

| Field | Constraints |
| --- | --- |
| id | 2–40 characters, starts with a lowercase letter, then lowercase letters, digits or hyphens |
| name, story | Plain text up to 52 and 400 characters respectively |
| act | 0 for this crossing |
| mode | clear, hold, seals or hunt |
| types | One to five entries from wolf, bone, shade, troll, lich, demon, dragon and golem |
| terrain | Index 0–5 in the order shown in the battlefield menu |
| reward | Whole gold amount from 0 to 30 |

## Preparing a change

Run `npx playwright install chromium webkit` once. Run `npm run verify` for each candidate. Document the seed and expected outcome, test results, balance effects, asset size changes and any compatibility impact. Include before and after captures for visual work. Discuss rule changes, new dependencies, save formats and large assets with the maintainer first.

For creative work include the author, source link, original terms, edits, attribution and evidence of permission. Confirm you have the right to distribute the contribution under the agreed terms before submitting it. Review prioritizes preservation of player progress, accessibility, repeatable tests, consistency with the setting and download cost.

Use the issue templates for ordinary defects and encounter ideas. For a suspected security or privacy problem contact the project owner privately through the channel that provided this package. Leave sensitive details, credentials and players' campaign files out of public reports.
