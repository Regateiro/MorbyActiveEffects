# Code Review & Improvement Plan

Review date: 2026-12-05
Scope: `src/`, `tests/`, `Makefile`, `package.json`, `module.json`, `README.md`

> Follow-up: version 0.6.0 also removed the `active-effect-manager-lib` and
> Smart Target hard dependencies. See [`DEPENDENCY_REMOVAL.md`](DEPENDENCY_REMOVAL.md).

## Method

1. Read every source and test file.
2. Established a clean baseline: `npm test` (89 passing) and `make lint` (0 errors).
3. Traced each effect from chat command → effect build → turn hooks → save buttons.
4. Fixed the issues below, adding regression tests for each behavioral change.
5. Re-ran the full suite, lint, and coverage.

## Findings

### Fixed

| # | Severity | Area | Issue | Fix |
|---|----------|------|-------|-----|
| 1 | High | `effect-data.js` | **Burning applied Acid.** The Burning chat message passed `"acid"` to `_toChatMessage`, so its Apply Effect button carried `data-effect-id="acid"`. | Pass `"burning"`. Added a generic test asserting every effect's button id matches `info.id`. |
| 2 | High | `morby-active-effects.js` / `chat-commands.js` | **DOT lost its save ability when applied from chat.** `_toChatMessage` emitted `data-effect-save`, but the click handler only forwarded `effect-id` and `effect-value`. Clicking Apply on `/mae dot 2d6 dex` silently fell back to CON. | Added `applyEffectFromButton()` which forwards the save, and a regression test. |
| 3 | High | `chat-commands.js` | **Aid healed `NaN` when no value was given.** `-Number(undefined)` → `NaN`, passed to `actor.applyDamage`. | Default to 5 and skip non-finite values. Tests cover default, explicit, and invalid values. |
| 4 | Medium | `effects.js` | **`applyDamage` threw when the actor was missing**, unlike `applyHP`. A stale/unowned save button could raise a `TypeError`. | Guard `!combatant || !actor`; test now asserts a clean no-op. |
| 5 | Medium | `morby-active-effects.js` | **Turn effects could run on unrelated combat updates.** `updateCombat` fires for combatant edits (initiative, defeated, …), which could re-apply start/end-of-turn effects. Errors were also left as unhandled rejections. | Added `isTurnChange()` (turn/round key check) and a `.catch()` logger. Unit-tested the predicate. |
| 6 | Medium | `effect-data.js`, `effects.js` | **Chat HTML injection.** Token/actor names and user-supplied values were interpolated into chat content; only quotes were escaped. | New `utils.escapeHtml()` escapes `& < > " '`; applied to names, descriptions, flavors, and button attributes. Tests cover token names and values. |
| 7 | Low | `chat-commands.js` | Applying to several tokens aborted the whole loop if one token failed. | Per-token `try/catch` with a console error; test proves remaining tokens still receive the effect. |
| 8 | Low | `chat-commands.js` | Repeated spaces broke parameter parsing (`/mae  dot   2d6   dex`). | `trim().split(/\s+/)`; tests cover collapsed whitespace and mixed case. |
| 9 | Low | `chat-commands.js` | Unknown commands, missing targets, and `/mae clear` without an effect failed silently. | Added `ui.notifications.warn` feedback; tests cover each path. |
| 10 | Low | `morby-active-effects.js` | Deleting an already-deleted save chat message could throw. | Optional chaining on the retrieved message. |
| 11 | Low | tooling | Lint depended on `npx --yes eslint@8` (network each run, version drift). | Pinned `eslint@^8.57.0` as a devDependency; `make check` runs lint + tests; added `test:coverage`. |
| 12 | Medium | `chat-commands.js` | **Autocomplete crashed for effects without `help` text.** Typing `/mae bless ` read `undefined[0]`. | Optional chaining; `handleAutoComplete` exported and tested. |
| 13 | Low | `chat-commands.js` | `in EFFECTS` matched inherited keys, so `/mae constructor` could resolve to `Object`. | `hasEffect()` own-property check + tests. |
| 14 | Low | `effect-data.js` | `dot` defaulted its damage change to `null` while its help text and chat message said `0`. | Default to `"0"`; regression test added. |
| 15 | Nit | `module.json` | Description typo ("convient"). | Fixed to "convenient". |
| 16 | Nit | `effect-data.js`, `effects.js` | Grammar typos in chat text ("sufferin", "is sees", "X chilled by"). | Corrected. |

### Not changed (deliberate)

- **`module.json` still targets Foundry v10 / dnd5e 2.4.4.** Compatibility is a release decision; the review only kept the existing target.
- **Effects are not proactively applied to unowned tokens.** The library/permissions handle that; the README documents the manual Apply button as the fallback.
- **Voice-of-GM saves must be clicked.** A "Roll Save" button does not automatically resolve success/failure, so deferred triggers (e.g. Regenerate) wait for a click. Automating this would require inspecting the resulting roll and is out of scope.
- **Custom damage types in `traits.*.custom` are ignored** by `getDamageMultiplier`; only `value` sets are read. Adding a `custom` parser is a possible follow-up.
- **`pendingTriggers` is only cleared on `deleteCombat`.** Long combats with repeatedly unresolved Searing Smite saves will retain small entries until combat ends.

## Files changed

| File | Change |
|------|--------|
| `src/utils.js` | New shared `escapeHtml()` helper. |
| `src/effect-data.js` | Burning id fix, HTML escaping, grammar fixes. |
| `src/effects.js` | `isTurnChange()` helper, actor guard, HTML escaping in messages. |
| `src/chat-commands.js` | `applyEffectFromButton()`, whitespace parsing, notifications, per-token isolation, Aid default. |
| `src/morby-active-effects.js` | Forward save from button, turn-change guard + error handling, safe message deletion. |
| `src/module.json` | Version `0.5.10`, description typo. |
| `tests/*.test.js` | Regression tests for every fix above (89 → 122 tests). |
| `package.json`, `Makefile` | Local ESLint, coverage/check targets. |
| `README.md`, `CHANGELOG.md` | Development docs and change log. |

## Validation

```text
npm test          122 passing (3 files)
npm run lint      clean (0 errors, 0 warnings)
make check        lint + tests pass
npm run test:coverage
                  All files: 92% statements, 94% branches
```

Coverage is highest for the effect data and turn logic (`effect-data.js` 100%,
`effects.js` ~99%). The module entry point is lower because its jQuery/hook
handlers are integration-level and are exercised through the extracted helpers.
