# Writing a Vale adventure

Camp reads [vale.json](../src/vale/encounters/vale.json). One adventure can span several entries in `scenes` and `battles`. The current campaign uses the same combat and map rules for these encounters and the main story. No rendering changes are needed to write a quest.

## A first conversation

Append this example to `scenes` in a working copy.

```json
{
  "id": "winterbread",
  "after": 1,
  "place": "Ashwick",
  "requires": ["inn"],
  "speaker": "Nessa · Innkeeper",
  "title": "Yesterday’s bread",
  "text": "“I bake an extra loaf every day. Do you remember who it was for?”",
  "choices": [
    {
      "id": "shareloaf",
      "label": "Share it with the village",
      "reply": "The baker’s boy remembers the missing customer. He draws a map in flour.",
      "epilogue": "In Ashwick a hand-drawn map still hangs above the oven."
    },
    {
      "id": "sellloaf",
      "label": "Sell it to a traveller",
      "reply": "She pays in coins stamped with the face of a child.",
      "gold": 3
    }
  ]
}
```

Open camp after the Abbey, answer Nessa in **A bed for a stranger**, then find the new entry under Ashwick. The choice, reward and optional epilogue are saved once. The book of names lets the player reread decisions.

## Connect a battle

Copy the `mill` entry in `battles`. Give the copy a unique ID, name and briefing. Remove its item reward and set `requires` to `["winterbread"]`. Either answer unlocks this battle. To write a debrief, add a new scene requiring the battle ID. Update the optional battle count in the campaign simulation when adding a permanent encounter.

- IDs use lowercase letters and digits, beginning with a letter. Keep IDs stable for saves. Choices and battles share a result namespace.
- `after` counts main victories, from 1 to 6. The last chance to visit is before training after the king. All entries in `requires` must be complete. Set `ferry` to true to require either successful Reedford route.
- Set `hero` to ranger, guard or seer to show a portrait. Choices can grant `gold`, an existing `talent` or an existing unique `item`. See [the catalog](../src/vale/story.js). Each quest item needs one source. New combat effects need a rule and a test.
- A battle uses act 0, terrain 0 through 5, one to five enemy types and a gold reward from 0 to 30. Select clear, seals, hold or hunt. In hunt the first enemy is crowned.
- Keep dialogue plain text. Campaign files contain event IDs. Story text, enemy definitions and equipment effects come from the installed game.

## Check the result

Run `npm run check:encounter` to catch duplicate identifiers, missing or circular prerequisites and unreachable tiles. Run `npm test` for both campaign routes. Test an early retreat, a mid-battle reload, victory and a return to the exact suspended campaign. Confirm that reopening the book never grants the reward again. Run `npm run test:camp` for the browser checks.
