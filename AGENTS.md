# Working on Living Line

Living Line is about handling a particular cutting: aim it, bend it, prune it, and return to the same material later. Start with this page and the tests nearest your change. Read the relevant section below before editing behavior. There is no cover-to-cover prerequisite.

## Rules that travel with every change

- The botanical graph owns plant identity, shape and attachment. Keep `src/core/` free of Three.js, browser, DOM, camera and pointer types. Meshes, pick targets, highlights and camera presentation can be discarded and rebuilt.
- Reserve the full graph before placement. A valid seat uses that graph at its previewed location; cancelled or invalid placement spends no ordinal. Keep generator output deterministic, preserve the frozen `one-branch-v1` fixture and retain old generators for saved work. Version new stock explicitly. See the [material catalog](src/core/materialCatalog.ts) for what this checkout actually offers.
- Each gesture has one owner. Recompute previews from the immutable acquisition snapshot. Only an ordinary release by that owner commits. Interruption rolls back and never saves a preview. Arrange edits plants; Step Back handles the camera. A missed or interrupted plant drag never turns into a camera drag.
- Aim and Bend preserve stock length, root attachment and unrelated material. Prune removes exactly what the preview identified; keep inactive records as history. Do not reroll the rest of a plant to make an edit look right.
- Operate on committed state for saves. Undo/Remove, replacing a bowl, and making a working copy are explicit commands with their own save rules. Viewing a kept work must not edit the original. Unknown or unreadable saved material must not be silently dropped or overwritten.
- Keep a change to one concern. Say whether it preserves a law or intentionally revises one. For a revision, update the relevant contract section and tests, plus generator, schema or migration if affected. A future game loop should consume committed state or events. Do not put new gesture or material rules in rendering code.

## Read for the work in hand

| If you are changing… | Open this part first | Check nearby evidence |
| --- | --- | --- |
| A generator, node, stalk or mesh | [Identity and determinism](docs/BEHAVIORAL_CONTRACT.md#1-canonical-identity-and-determinism), [graph invariants](docs/BEHAVIORAL_CONTRACT.md#2-graph-and-material-invariants), then the section named for the material, if present | [Core tests](tests/core) and [presentation tests](tests/presentation); compare the same seed and view for a visual change. |
| Aim, Bend, Prune, placement, hit targets or camera ownership | [Craft operations](docs/BEHAVIORAL_CONTRACT.md#3-craft-operations), [transaction ownership](docs/BEHAVIORAL_CONTRACT.md#4-transaction-and-gesture-ownership), [target arbitration](docs/BEHAVIORAL_CONTRACT.md#5-deterministic-target-arbitration) | [Input tests](tests/input); for touch changes use the [ten-minute craft path](tests/browser/PHONE_WEB_TEST_CARD.md#ten-minute-craft-path) and the relevant [interruption cases](tests/browser/PHONE_WEB_TEST_CARD.md#transaction-interruption-matrix). |
| Imports, autosave, Undo, Garden or Visit | [Persistence and recovery](docs/BEHAVIORAL_CONTRACT.md#6-persistence-and-recovery), then the feature heading (e.g. [Garden and explicit bowl commands](docs/BEHAVIORAL_CONTRACT.md#garden-and-explicit-bowl-commands)) | [App tests](tests/app); check an existing saved bowl and a failed/cancelled operation, not just a fresh save. |
| Lighting, photographs, backdrop, UI or vessel | Search the [contract](docs/BEHAVIORAL_CONTRACT.md) for the exact feature heading; use the [dependency map](ARCHITECTURE.md#dependency-direction) when ownership crosses layers | Relevant app/presentation tests; check the rendered result for a visual change. For mobile layout or camera, use the matching heading in the [phone card](tests/browser/PHONE_WEB_TEST_CARD.md#required-web-shell-preflight). |
| Copy, docs or packaging only | The affected page, build entry or workflow. Check named defaults and commands on the target branch. | Verify the changed links, output or packaging; no physical gesture claim follows from a docs edit. |

The [behavioral contract](docs/BEHAVIORAL_CONTRACT.md) remains authoritative. Its dated studies describe particular builds: a registered generator is not necessarily default tray stock, and a private preview is not necessarily on main. If sources disagree, identify the feature, branch, applicable revision and test before changing behavior. Development reports and screenshots are evidence to consult for a specific question, not onboarding assignments.

## Handoff

For code/build changes, install with `npm ci`, use focused tests while working, then run `npm run verify` (typecheck, tests, build, distribution checks). Keep generated outputs, dependencies, coverage and machine-specific files out of git. Preserve the [physical-phone gates](tests/browser/PHONE_WEB_TEST_CARD.md#passfail) for interaction work. Report what you actually checked: unit tests, browser rendering, emulation, and physical touch/Pencil play answer different questions.
