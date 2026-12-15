# Veilfall

**Product requirements · Working draft 0.1 · 15 December 2026**

A single-player fantasy adventure for the browser. Lead three heroes across a changing landscape, fight turn-based battles on a living tabletop, and carry the consequences of your choices to the next encounter.

![The Fallen Abbey in the current playable build](previews/abbey.webp)

## Release proposal

**Make the complete campaign free to play.** Prepare an open-source release that lets players run the game themselves and gives creators a practical way to contribute adventures. Decide on licensing and publication after reviewing rights, hosting costs and maintenance capacity.

**First public milestone** — A polished, self-hostable alpha of the existing 18-battle campaign. Preserve optional world travel. Prioritize a clear first battle, dependable saves and a build someone outside the project can reproduce.

**Next design bet** — Give the journey between two battles a consequence the player can see. Test one settlement, one wandering patrol and one branching quest before adding content across the world.

This draft proposes scope and release criteria. It grants no license, sets no launch date and records no commitment to publish.

---

## 01 · Who the game is for

A player should be able to open a link, understand the danger facing the party and make a satisfying tactical decision in a few minutes. Someone who comes back tomorrow should recognize the place, remember the objective and know what to try next.

### Audiences

| Audience | What they want | Product response |
| --- | --- | --- |
| **Primary · Solo tactics players** | A substantial campaign they can play in short sittings. | Two actions per hero, clear objectives and a reliable resume point after each decision. |
| **Fantasy explorers** | Places worth visiting and stories worth remembering. | Optional travel, identifiable landmarks and choices that change later encounters. |
| **Tabletop groups and creators** | A scenario they can discuss, replay or adapt. | Shareable terrain seeds, readable rules and a documented path to contribute an encounter. |

### The first session

1. **Arrive at the Fallen Abbey.** Show the party, immediate threat and victory condition. Offer a skippable guided turn and an obvious route to settings.
2. **Make a choice.** Preview the difference between moving to higher ground and attacking now. Explain why an unavailable action cannot be used.
3. **See the consequence.** Show damage, the die result and remaining actions. Let the player inspect the log without advancing the enemy turn.
4. **Leave or continue.** Show where the game saved. After victory, train one hero and choose to travel or go straight to the next fight.

### Proposed pacing

Aim for a first meaningful action within two minutes, a typical encounter of 8–15 minutes and a core campaign of roughly 3–5 hours including training and story. These are playtest hypotheses. Measure human play time separately from automated simulations.

**Outside the first release** — Multiplayer, accounts, a live dungeon master, a public mod marketplace, native apps and a subscription service. The game must stand on its own for a single player.

---

## 02 · The tactical campaign

**Playable today.** The Hollow Vale, the White March and the Cinder Throne each contain six battles. The party faces eight enemy types on the road to Veyr. Encounters ask players to clear a field, light two shrines, hold a rune for three rounds or bring down a marked foe.

### The party

| Hero | Signature action | Decision it creates |
| --- | --- | --- |
| Aelira · Ranger | Starfall damages an enemy cluster. | Take a high shot now or wait for enemies to group up. |
| Garran · Warden | Shield Rush closes distance and stuns. | Disrupt an enemy or stay close enough to protect the party. |
| Lyra · Oracle | Renew heals allies around a chosen hero. | Regroup for healing or spread out to take objectives. |

### Alpha requirements

- **C1 · Turns.** Each living hero gets two actions. Show valid moves, targets, costs and cooldowns before commitment. Invalid input spends nothing. Restore the exact remaining enemy queue after interruption.
- **C2 · Readable risk.** A d20 changes damage. Rolls of 1–3 subtract one and 18–20 add three. Preview the range, show the +2 ranged elevation bonus when applicable and explain mitigation in the log.
- **C3 · Terrain.** Keep all six seeded layouts and the 192–352 tile range. At least 60% of the field must be walkable. The 3D view and minimap must agree on every objective, deployment and spring. Each must have a legal route from the party.
- **C4 · Progression.** Award gold and one capped training choice after each nonfinal victory. Keep power, vitality, movement and armor tradeoffs. Offer extra potion capacity for 30 gold. Show the effect before purchase and prevent duplicate rewards on reload.
- **C5 · Recovery.** Retry on the same terrain with training intact. Explain the optional one-battle blessing. Previewing a new layout never changes the save. Applying it requires a clear restart warning.

**Balance test.** Complete all three acts without optional exploration. Compare this with an exploration-heavy run. Investigate any encounter where one upgrade path, repeated ruin farming or a favorable reroll becomes necessary.

---

## 03 · The world between battles

![A party travelling toward the Fallen Abbey in the current world view](previews/world.webp)

**Playable today.** World mode pauses a tactical turn. The party can travel across a seeded 16.384 × 16.384 km landscape. A northbound road links the campaign sites. Discovered ruins grant two gold once. The player can enter the current encounter or resume the paused battle from anywhere.

### Alpha requirements

| ID | Player promise | Acceptance check |
| --- | --- | --- |
| W1 | Travel is optional. | Complete a campaign with travel off. Turn it on and emerge near the cleared site after training. |
| W2 | Exploration is continuous. | Walk, run, tap terrain, select a map destination and interrupt automatic travel. Cross a region edge without a loading screen or a visible terrain seam. |
| W3 | Places persist. | Revisit a ruin after eviction, reload and a tactical reroll. Its position and discovery state match. It awards no second payout. |
| W4 | The party stays oriented. | Show the current mission, distance, direction, visited sites and world limit. A beacon guides the party back. Locked destinations cannot skip campaign progress. |

### Streaming contract

Generate 32 m square regions in the browser. Keep at most 25 active in a 5 × 5 window, prioritize the inner area, cancel stale work on direction changes and release distant geometry. Test diagonal travel, rapid reversals, all four boundaries and repeated returns to combat.

**Tradeoff.** The paused battle and reusable art remain in memory. A cap on regions alone does not establish a memory budget. Profile the combined scene on real devices before claiming broad mobile support.

---

## 04 · A living world, one road at a time

**Proposed for beta.** Start in the Hollow Vale. A settlement and a patrol should give players a reason to remember the road between two missions. Reuse the tactical rules for danger and the journal for consequences.

### Example quest · The Bell at Reedford

At a flooded crossing, a ferrymaster asks the party to retrieve a bell before a patrol reaches the village. The player can take the exposed bridge, search the reeds for a quieter path or leave the request unanswered.

| Choice | Immediate result | Persistent result |
| --- | --- | --- |
| Challenge the patrol | Enter a short optional fight with a visible threat preview. | The ferrymaster opens a safe crossing. The patrol disappears from this route. |
| Find the old path | Follow environmental clues to a ruined landing. | Add a shortcut to the map. The patrol continues to roam. |
| Continue the campaign | Keep the current resources and head for the next mission. | The journal keeps the request available until the act ends. |

### Requirements for the pilot

- **Q1 · Settlement.** One named place, two speaking characters and dialogue that reflects the outcome. All choices work with touch and keyboard. Conversations can be exited safely.
- **Q2 · Roaming threat.** Show patrol direction, encounter risk and an avoidance route. Advance patrols during active travel only. Reconstruct their state when a region returns.
- **Q3 · Encounter ownership.** Start optional combat only between campaign fights. While a fight is paused, allow scouting and dialogue and offer to track the encounter for later. Never overwrite the suspended battle.
- **Q4 · Consequences.** Store quest stage, patrol state, map changes and reward claims together. Reload at every branch, including defeat and retreat. No route can block the main road or duplicate a reward.

**Expansion decision.** Observe ten players. Expand to the other acts only if at least seven can explain a lasting consequence and at least five voluntarily explore again. If they cannot, improve the quest before adding more settlements.

---

## 05 · Presentation, controls and reliability

### Art and sound direction

Aim for the intimacy of painted miniatures in a believable landscape. Preserve the Vale’s dappled moss, the March’s blue snow and the Throne’s ember-lit rock. At battle scale, silhouettes, hazards and legal actions must read first. Close inspection should reward curiosity with material detail and expressive motion.

- **V1 · Motion.** Review idle, travel, attack, casting, hit and defeat poses across all 11 rigs. Check feet on slopes, clothing deformation, camera obstruction and effect timing. Reduced motion must retain the same information and outcomes.
- **V2 · Interaction.** Provide keyboard, mouse and touch paths for essential actions. Include visible focus, action labels, readable contrast and symbols alongside color. Test a narrow portrait screen, landscape and desktop. No hover-only instructions.
- **V3 · Sound.** Distinguish discovery, impact, failure and victory. Offer mute before play and persist the choice. Critical cues also appear visually.

### Proposed release budgets

| Area | Acceptance target | How to verify |
| --- | --- | --- |
| First play | Interactive within 12 seconds on a cold desktop visit at 20 Mbps and 80 ms latency. | Record five clean loads. Report the median and actual bytes to first input. |
| Motion | At least 30 fps for 95% of a representative five-minute route on agreed reference devices. | Record normal and lower quality on an integrated-GPU laptop and a midrange phone. Include a crowded battle. |
| Streaming | No crossing pause over 150 ms in the recorded route. No sustained growth in live geometry across ten identical out-and-back trips. | Measure frame times, memory and renderer resources after warm-up. |
| Compatibility | Complete the first fight, travel, reload and return on supported browsers. | Test current Chromium, Firefox and Safari on desktop, Android Chrome and iOS Safari. Publish the tested matrix. |

These are proposed targets. Existing automated checks do not certify frame rate or real-device compatibility. Give unsupported WebGL 2 devices an actionable explanation and preserve stored progress.

---

## 06 · Saves, portability and player trust

**Current baseline.** The browser stores campaign progress, settings and travel discoveries for the current site. The game already handles an earlier board format. Clearing storage or changing the site can separate a player from a save.

### Alpha requirements

| ID | Requirement | Acceptance check |
| --- | --- | --- |
| S1 | Save committed actions and travel progress, including a suspended battle. | Interrupt movement, enemy resolution, training and discovery. Restore the same outcome, counts and turn ownership. |
| S2 | Give each save and generator a version. Keep a recoverable copy before migration. | Load fixtures from supported releases. Reject a newer unsupported format with an explanation and leave the original intact. |
| S3 | Export and import a portable campaign file. | Export on one host and resume on another. Validate size, version, ranges, IDs and relationships. Preview the replacement and request confirmation. |
| S4 | Make failure visible. | With storage blocked, full or malformed, keep play available where possible, explain the risk and offer export. Never silently replace a damaged campaign. |
| S5 | Keep destructive actions distinct. | Retry, regenerate, import and new campaign each describe exactly what changes. Cancel leaves the save unchanged. |

### Privacy and distribution

The proposed public build requires no account. Keep saves on the player’s device and ship art, fonts and effects with the game. Do not send gameplay telemetry by default. Document any hosting logs and retention before public launch. Bug reports should let players include the mission, version and seeds without uploading their save.

### Replays and sharing

A shareable battlefield needs the mission ID, terrain style, generator version and seed. Dice rolls remain independent. A future link should open a preview and ask before replacing a battle. A campaign export is a separate, player-controlled file.

**Later consideration** — Multiple local save slots, installable offline play and opt-in sync. Revisit sync only if playtests show meaningful loss of continuity across devices.

---

## 07 · Free and open-source release

**Decision pending.** Free access sets the price of the official game. An open-source license determines what others may do with the code. Treat these as separate decisions.

### Recommended starting position

| Material | Proposal | What must be resolved |
| --- | --- | --- |
| Project-owned code and tooling | Use the [MIT License](https://opensource.org/license/mit). It permits commercial reuse, including closed-source forks, with the required notices. | Confirm ownership and willingness to allow that reuse. If keeping distributed changes open matters more, evaluate copyleft before accepting contributions. |
| Original story, documentation and art | Consider [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) for material the project can license. | Identify authors, give credit, link the license and indicate changes. Review generated work separately. |
| Third-party assets and software | Preserve each item’s existing terms. | Record source, creator, version, license evidence, edits and required notices for every shipped file. |
| Name and crest | Publish a separate policy for identifying the official build and community forks. | Check the working name and crest before investing in a public launch. |

The [Open Source Definition](https://opensource.org/osd) permits commercial activity. A noncommercial restriction would conflict with an open-source positioning. If commercial forks are unacceptable, keep the licensing decision open.

### Review before publication

- The workspace contains dependency notices in `public/licenses/` and no root project license. Confirm who can license the original contributions, then add approved terms with clear directory coverage.
- [Poly Haven](https://polyhaven.com/license) and [Mint’s ranger listing](https://mint.gg/free-3d-models/female-elf-warrior) describe CC0 assets. Match each distributed model, material, portrait and derivative against the inventory in `ASSETS.md`. This is a preliminary source check.
- The build also ships Classic. Preserve its [SRD 5.2.1](https://www.dndbeyond.com/srd) attribution and change description. Check the generated illustrations documented in `ART.md`, the crest, screenshots and video separately. Exclude unresolved files from both source and builds.
- Test the release archive and hosted build for the same credits. If any essential asset remains unresolved, replace it or hold publication.

---

## 08 · Building a sustainable project

**Proposed operating model.** One named maintainer owns release decisions, save compatibility and the official campaign. Contributors can propose encounters, report bugs, improve accessibility and host their own builds. Confirm maintenance capacity before promising support or release frequency.

### What a contributor should be able to do

1. **Run it.** From a clean checkout, follow a documented Node version, install locked dependencies, run tests and build a static site. Start the game without private credentials or a proprietary service.
2. **Change one encounter.** Use a small example with a stable ID, objective, enemy roster, story, terrain rules and reward. Validate missing IDs, unreachable objectives and unsupported combinations before loading it.
3. **Submit a reviewable change.** Include a seed, before-and-after evidence, tests and provenance for new media. Explain the expected effect on balance, download size and existing saves.
4. **Receive a clear decision.** Publish review criteria, how to report private security issues and which changes require design discussion. Require contributor confirmation that submitted work can be distributed under the applicable terms.

### Release and maintenance

- **Alpha.** Provide a versioned source archive, playable static build, changelog, contribution guide, code of conduct, issue templates, asset inventory and rollback instructions. Verify a second person can self-host the build. Document root-path hosting and test any claimed subpath support.
- **Beta.** Extract a small validated, data-only encounter format from the first-party content. Have an outside contributor add one scenario without editing the renderer. Defer arbitrary script execution, uploads and a hosted content catalogue.
- **Ongoing.** Run rules, save, generator and browser checks on releases. Rehearse restoring the previous build with a newer save. Publish supported versions and known limitations.

### Funding hypothesis

Keep all official gameplay free. Start with a capped static-hosting budget. Estimate monthly transfer from measured cold loads, repeat visits and cache hits. Consider voluntary sponsorship only after ownership, expenses and reporting are clear. Defer paid power, advertising and paid access to core content.

---

## 09 · Delivery and evidence

**Sequence by evidence.** The milestones below are proposals. Calendar dates follow a team and capacity decision.

| Stage | Deliverable | Exit condition |
| --- | --- | --- |
| **Now · Private playtest** | Current campaign, six terrain patterns and world travel. | Observe first-time players. Establish performance, completion and accessibility baselines. Review rights and name a maintainer. |
| **Alpha · Public candidate** | Requirements C1–C5, W1–W4, V1–V3 and S1–S5. Guided opening, portable saves, release archive and tested hosting path. | Complete all 18 battles, pass migration and browser checks, meet agreed budgets and resolve distribution rights. Publish source only after license approval. |
| **Beta · Living world** | Reedford pilot, Q1–Q4 and a contributor-authored encounter. | Pass the consequence test, demonstrate a working contribution path and confirm that optional rewards preserve campaign balance. |
| **1.0 · Stable campaign** | Polished three-act story, balanced final encounter, documented saves and supported devices. | Two independent complete playthroughs, no known progress blockers or data-loss defects, and a rehearsed release rollback. |

### First playtest scorecard

Recruit ten first-time players across desktop and touch. Observe without coaching, record consented notes and treat this small group as directional evidence. These thresholds are proposed goals.

- **Understanding.** At least eight identify the first objective and take a legal action within two minutes.
- **Tactics.** At least seven finish the opening battle without help and explain a positional advantage they used.
- **Continuity.** At least nine can leave, reload and find their next action. Any observed loss of progress blocks release.
- **World value.** At least six voluntarily visit a landmark after learning that travel is optional. Ask why the others declined.

### Decisions for the project owner

1. Approve a free official campaign and decide whether commercial reuse of the code is acceptable.
2. Choose whether Classic ships with the main release or moves to a separately reviewed archive.
3. Confirm the maintainer, hosting ceiling and reference devices. Decide whether mobile is supported at alpha or remains a preview.
4. Review the first playtest before expanding the world. Prioritize the largest obstacle to finishing and returning to the campaign.
