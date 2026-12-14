# Changelog

Release notes written for players and GMs. For implementation details, file-level
changes, tests and CI, see [DEV_CHANGELOG.md](DEV_CHANGELOG.md).

The format is loosely based on [Keep a Changelog](https://keepachangelog.com/),
and the project follows semantic versioning for the module manifest.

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
  installed. DAE treats the system's initiative-bonus field as a number, so the
  dice bonus is now applied when the roll is made instead.
- Turn effects now reach the right creature for unlinked tokens when the GM is
  viewing a different scene.
- Guidance's description now says "ability checks". Its bonus also applies to
  initiative rolls, since initiative is a Dexterity check.

### Good to know

- The initiative number shown on the sheet does not include the extra die from a
  bonus; the roll itself does.

## [0.6.0] - 2026-12-05

### Changed

- Removed the hard dependency on `active-effect-manager-lib`; effects now use
  Foundry's built-in effect system.
- Removed the hard dependency on `smarttarget`. Smart Target remains compatible
  and recommended for alt-click/sticky targeting, but it is no longer required.
- Removed the unused `bettercombatdamage` dependency. Damage is applied through
  the game system.
- Effects keep the same names, changes, and durations, so existing actors and
  macros continue to work.

### Notes

- As before, a player can only create/remove effects on actors they own. The chat
  Apply Effect button lets each player apply an effect to their own token.

## [0.5.10] - 2026-12-05

### Fixed

- Burning effect now applies **Burning** from its chat button instead of Acid.
- The Apply Effect button now forwards the save ability chosen for generic Damage
  Over Time (`/mae dot 2d6 dex` keeps `dex` instead of falling back to CON).
- Aid no longer applies `NaN` healing when used without a value; it defaults to 5
  and ignores non-numeric input.
- Applying an effect to a creature that no longer exists no longer throws.
- Turn effects only run when the combat turn or round actually changes, avoiding
  duplicate processing on unrelated combat updates.
- Deleting a save request that another client already removed no longer throws.
- HTML is escaped in chat messages and buttons to prevent token-name/value injection.
- Autocomplete no longer throws for effects that lack help text (e.g. `/mae bless `).
- Unknown commands no longer match built-in object names such as `constructor`.
- The generic `dot` effect now defaults its damage to `0` instead of `null`, matching its help text.

### Changed

- Repeated whitespace in `/mae` commands is normalized.
- Unknown effects, missing targets, and incomplete `clear` commands now show a warning.
- A failure applying an effect to one token no longer aborts the remaining targets.
- Fixed grammar/typos in several chat messages and the manifest description.

## [0.5.9] and earlier

See the repository git history and release tags.
