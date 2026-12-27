# Changelog

Release notes written for players and GMs. For implementation details, file-level
changes, tests and CI, see [DEV_CHANGELOG.md](DEV_CHANGELOG.md).

The format is loosely based on [Keep a Changelog](https://keepachangelog.com/),
and the project follows semantic versioning for the module manifest.

## [0.7.1] - 2026-12-27

### Fixes

- **Turn effects now run once per turn when multiple GMs are connected.** Only
  one GM applies turn-start and turn-end effects, so players and GMs no longer
  see duplicated damage, healing, rolls or chat messages.
- Using `/mae clear` leaves targeted tokens you do not own untouched. If clearing
  an effect from one token fails, the remaining targeted tokens are still
  cleared.
- Switching scenes clears previously targeted tokens, so `/mae` commands cannot
  affect tokens from the scene you left.

### Compatibility

- Verified compatibility with dnd5e/Sieg5e 2.4.41.

## [0.7.0] - 2026-12-13

### What's new

- **Initiative bonuses work everywhere.** Gift of Alacrity and Initiative Bonus
  now apply when initiative is rolled from the combat tracker (including
  "Roll All") as well as from the actor sheet — and they keep working with
  Dynamic Active Effects installed.
- **No companion effect module required.** Bless, Bane, Divine Favor,
  Enlarge/Reduce and Synaptic Static now modify attack and damage rolls on their
  own. Dynamic Active Effects is no longer needed for them.

### Fixes

- Initiative bonuses no longer disappear when Dynamic Active Effects is
  installed. The bonus die is now included when the initiative roll is made.
- Turn effects now reach the right creature for unlinked tokens when the GM is
  viewing a different scene.
- Guidance's description now says "ability checks". Its bonus also applies to
  initiative rolls, since initiative is a Dexterity check.

### Good to know

- The initiative number shown on the sheet does not include the extra die from a
  bonus; the roll itself does.

## [0.6.0] - 2026-12-05

### Changed

- The module no longer requires the Active Effect Manager library; effects now
  use Foundry's built-in effect system.
- The module no longer requires Smart Target. Smart Target remains compatible
  and recommended for alt-click/sticky targeting.
- The module no longer requires Better Combat Damage. Damage is applied through
  the game system.
- Existing effects keep the same names, changes and durations, so existing
  actors and macros continue to work.

### Notes

- As before, players can only create or remove effects on actors they own. The
  chat Apply Effect button lets each player apply an effect to their own token.

## [0.5.10] - 2026-12-05

### Fixed

- The Burning effect's chat button now applies **Burning** instead of Acid.
- The Apply Effect button keeps the save ability chosen for generic Damage Over
  Time. For example, `/mae dot 2d6 dex` uses Dexterity instead of falling back
  to Constitution.
- Aid no longer heals an invalid amount. Omitting the value or entering a
  non-numeric value uses the default 5 instead.
- Applying an effect to a creature that has already been deleted no longer
  causes an error.
- Turn effects only run when the combat turn or round actually changes, so
  unrelated combat updates do not repeat them.
- Using a save request after another client has already removed it no longer
  causes an error.
- Token names and values containing special characters are displayed safely in
  chat messages and buttons.
- Command autocomplete works for effects that have no help text.
- Unknown `/mae` commands show a warning instead of accidentally being treated
  as another command.
- The generic damage-over-time command now defaults its damage to 0 when no
  damage value is given, matching its help text.

### Changed

- Repeated whitespace in `/mae` commands is ignored.
- Unknown effects, missing targets and incomplete clear commands now show a
  warning.
- A failure applying an effect to one token no longer stops the remaining
  targeted tokens from being processed.
- Corrected grammar and wording in chat messages and the module description.

## [0.5.9] and earlier

See the previous releases for changes from 0.5.9 and earlier.
