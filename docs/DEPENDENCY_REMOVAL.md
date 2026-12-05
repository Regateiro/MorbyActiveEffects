# Removing the old hard dependencies

Date: 2026-12-05
Version: 0.6.0

## Goal

Drop the hard dependencies on `active-effect-manager-lib`, `smarttarget`, and
`bettercombatdamage` without changing how effects behave for users.

## Smart Target

Smart Target was never imported or called by this module. It is a targeting UX
module: when the user alt-clicks a token, Smart Target calls Foundry's native
`token.setTarget(...)`, which fires the core `targetToken` hook. Morby Active
Effects consumes that hook:

```js
Hooks.on("targetToken", (user, token, targeted) => {
    if (user._id !== game.userId) return;
    if (targeted) targetedTokens[token.id] = token;
    else delete targetedTokens[token.id];
});
```

So the actual contract is **Foundry native targeting**, not Smart Target.
Removing Smart Target from `requires`:

- does not uninstall it for users who like it;
- keeps it fully compatible (it still fires `targetToken`);
- lets users who prefer standard right-click targeting use the module without an
  extra dependency.

It is documented in the README as recommended for alt-click/sticky targeting.

## active-effect-manager-lib

The module used exactly three operations from the library:

| Old API | Native replacement |
| --- | --- |
| `effectsAPI.buildDefault(null, name, icon)` | `buildEffect({ name, icon, origin, seconds })` |
| `effectsAPI.addEffectOnToken(tokenId, name, effect)` | `addEffect(token.actor, name, effectData)` |
| `effectsAPI.removeEffectOnToken(tokenId, name)` | `removeEffect(token.actor, name)` |

The replacement lives in `src/active-effects.js` and uses Foundry v10's native
`ActiveEffect` document schema (`label`, `icon`, `origin`, `duration`, `changes`,
`disabled`, `transfer`, `flags`).

### Behavior preserved

- **Same names**: the effect label is still the entry's `name` from
  `effect-data.js`, so `removeEffect` and the clear command match existing
  effects created by older versions.
- **Same changes**: change keys and modes are unchanged (`system.*`, `flags.mae.*`,
  `ATL.*`).
- **Same durations**: temporary effects use rounds while a combat is active and
  seconds outside combat, matching the library's behavior.
- **Replace on re-apply**: adding an effect removes any effect with the same name
  first, so effects do not stack.
- **Unlinked tokens**: the effect is created on `token.actor`, which is the token's
  synthetic actor when the token is unlinked.

### Behavior notes

- The library could route add/remove calls through a GM socket when a GM was
  connected. The native implementation runs with the current user's permissions.
  A player can therefore create/remove effects on actors they own (their own
  character), which matches the documented workflow. To apply an effect to
  another player's token, that player can use the Apply Effect chat button on
  their own token, or the GM can run the command.
- If cross-ownership automation is needed later, it can be added with Foundry's
  native `game.socket` or an optional `socketlib` integration, without
  reintroducing the effect-manager library.
## Better Combat Damage

`bettercombatdamage` was never imported or called by this module. Damage is
applied with the dnd5e-native `actor.applyDamage(...)`, and the module does not
depend on Better Combat Damage's chat-card formatting. It was removed from
`requires`; users who like that module can keep it enabled, but it is no longer
required.

## Remaining hard requirements

The manifest still requires:

- `_chatcommands` — registers the `/mae` command and autocomplete;
- `ATL` — applies the `ATL.width`/`ATL.height` changes used by Enlarge/Reduce.

## Tests

`tests/active-effects.test.js` covers the native helpers directly:

- duration in and out of combat;
- v10 effect shape and change normalization;
- removal by `label`/`name`, including all duplicates;
- embedded-collection (`effects.contents`) handling;
- add-replaces-existing behavior and missing-actor guards.

`tests/chat-commands.test.js` and `tests/effects.test.js` mock the helper module
and verify that commands and turn processing call it with the expected actor,
name, and effect data.
