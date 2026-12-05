# Changelog

All notable changes to this module are documented here.
The format is loosely based on [Keep a Changelog](https://keepachangelog.com/),
and the project follows semantic versioning for the module manifest.

## [0.5.10] - 2026-12-05

### Fixed

- Burning effect now applies **Burning** from its chat button instead of Acid.
- The Apply Effect button now forwards the save ability chosen for generic Damage
  Over Time (`/mae dot 2d6 dex` keeps `dex` instead of falling back to CON).
- Aid no longer applies `NaN` healing when used without a value; it defaults to 5
  and ignores non-numeric input.
- `applyDamage` no longer throws when the combatant has no resolvable actor.
- Turn effects only run when the combat turn or round actually changes, avoiding
  duplicate processing on unrelated combat updates.
- Deleting a save request that another client already removed no longer throws.
- HTML is escaped in chat messages and buttons to prevent token-name/value injection.
- Autocomplete no longer throws for effects that lack help text (e.g. `/mae bless `).
- Command lookup no longer resolves inherited object keys such as `constructor`.
- The generic `dot` effect now defaults its damage to `0` instead of `null`, matching its help text.

### Changed

- Repeated whitespace in `/mae` commands is normalized.
- Unknown effects, missing targets, and incomplete `clear` commands now show a warning.
- A failure applying an effect to one token no longer aborts the remaining targets.
- Fixed grammar/typos in several chat messages and the manifest description.

### Tooling

- ESLint is pinned as a local dev dependency for reproducible linting.
- Added `npm run test:coverage`, `make coverage`, and `make check`.

## [0.5.9] and earlier

See the repository git history and release tags.
