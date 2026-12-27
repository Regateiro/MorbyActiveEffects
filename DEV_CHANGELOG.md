# Development changelog

Technical notes for maintainers. Player- and GM-facing notes live in
[CHANGELOG.md](CHANGELOG.md). Older technical history is available in the git
log and release tags.

## [0.7.1] - 2026-12-27

### Fixed

- `updateCombat` and `deleteCombat` hooks are gated on
  `game.user === game.users.activeGM` rather than `game.user.isGM`, so multiple
  GM-role clients do not process the same turn twice.
- `/mae clear` skips unowned actors and wraps per-token removal in `try/catch`,
  continuing with remaining targets.
- `clearTargetedTokens()` clears tracked targets on `canvasReady` and
  `canvasTearDown`.
- dnd5e relationship verified version bumped to 2.4.41.

### Tests

- Added entry-module tests for active-GM hook gating and scene target clearing;
  clear-path ownership/error tests added. Test suite is now 161 tests across 6
  files.
- Added a Makefile `clean` target removing `module.zip`.

## [0.7.0] - 2026-12-13

### Changed

- Attack and damage bonuses are now written to the canonical per-action dnd5e
  paths (`system.bonuses.mwak/rwak/msak/rsak.attack|damage`) instead of
  `All-Attacks` / `weapon.damage`, which dnd5e itself never reads. The module no
  longer relies on any external key expansion (DAE or otherwise).
- Gift of Alacrity and Initiative Bonus store their bonus in
  `flags.mae.initBonus`, and a wrapper around `Actor5e#getInitiativeRoll`
  appends it to the roll formula on every path (actor sheet, combat tracker
  "Roll All", per-combatant rolls, macros). The initial 0.7.0 implementation
  wrote `system.attributes.init.bonus`, but DAE classifies that path as a
  numeric effect field and evaluates/coerces dice formulas during data
  preparation, so `+1d8` was lost for DAE users.
- Removed the `dnd5e.preRollInitiative` hook. In this fork it fired for
  actor-sheet rolls and the combat tracker's per-combatant dice button, but not
  for "Roll All" or macro/API calls; it also depended on the private
  `Roll._formula` field. The roll-time wrapper replaces it.
- `getCombatant` now resolves actors through `Combatant#actor`, falling back to
  `game.actors.get(combatant.actorId)`. This also handles unlinked-token
  synthetic actors when the GM is viewing another scene.
- `EFFECT_MODE` is derived from `CONST.ACTIVE_EFFECT_MODES` with a literal
  fallback, and the actor effect lookup now uses the collection's iterator.
- Manifest: module version `0.7.0`, Foundry compatibility `10.303`, dnd5e
  `verified` `2.4.39` (minimum remains `2.4.4`).

### Added

- Input normalisation for user-supplied initiative bonuses: values without a
  sign gain a leading `+`, including `@` roll-data lookups, so stacked formulas
  stay valid (`"2"` + `"@abilities.dex.mod"` → `"2+@abilities.dex.mod"`).
- CI workflow (`.github/workflows/release.yml`) that validates the tag against
  `src/module.json`, requires a tag ref, runs lint/tests, builds `module.zip`,
  and publishes a GitHub release with a rewritten release manifest.

### Tests

- 157 Vitest tests across 5 files, covering commands, effect data, turn
  processing, effect helpers and autocomplete.

### Notes

- No migration is required: effects created by versions up to 0.6.0 already use
  `flags.mae.initBonus`, and the roll-time wrapper reads that same field.
- The `getInitiativeRoll` wrapper skips rolls while `actor._cachedInitiativeRoll`
  is set: that cached roll was produced by the wrapper, so its formula already
  contains the bonus (prevents doubling on sheet and dialog rolls).
- Dice initiative bonuses are applied correctly to rolls but do not appear in
  `init.total` or the sheet initiative badge, because `simplifyBonus` returns 0
  for non-deterministic formulas.
- `system.bonuses.abilities.check` also feeds initiative, so Guidance and
  Synaptic Static affect initiative rolls in addition to ability checks.
