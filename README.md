# Morby Active Effects

This module is being designed to automate some inconvenient effects and conditions that require constant attention from both the players and the DM, as well as automating some effects that can be automated in FoundryVTT.

This includes adding bonuses to attack/damage rolls, dealing damage/healing at the start or end of the turn, add bonuses to initiative, etc.

## Supported Effects

The list of supported effects/conditions is shown in the table below.

| Effect Name          | Description                                     | Custom Value (Default) | Command                        | Aliases           |
| -------------------- | ----------------------------------------------- | ---------------------- | ------------------------------ | ----------------- |
| Aid                  | +X to current and maximum HP                    | Yes (5)                | /mae aid \<X\>                 |                   |
| Acid                 | +X acid damage at the start of turn             | Yes (0)                | /mae acid \<X\>                |                   |
| Bane                 | -1d4 to attacks and saving throws               | No                     | /mae bane                      |                   |
| Barkskin             | 16 minimum to AC                                | No                     | /mae barkskin                  | bark              |
| Bless                | +1d4 to attacks and saving throws               | No                     | /mae bless                     |                   |
| Burning              | +X fire damage at the start of turn             | Yes (0)                | /mae burning \<X\>             | burn              |
| Confusion            | Random actions each turn                        | No                     | /mae confusion                 |                   |
| Divine Favor         | +1d4 to weapon damage                           | No                     | /mae divine-favor              | df                |
| Damage Over Time     | +X damage at the start of turn on failed save    | Yes (\<damage\>)        | /mae dot \<X\> \<save\>         |                   |
| Blood Boil           | +7d6 damage at the end of turn on failed save   | No                     | /mae blood-boil                | bb                |
| Enlarge              | +1d4 to weapon damage + token size              | No                     | /mae enlarge                   |                   |
| Ensnaring Strike     | +X damage at the start of turn                  | Yes (1d6)              | /mae ensnaring-strike \<X\>    | es                |
| Gift of Alacrity     | +1d8 to initiative rolls                        | No                     | /mae gift-of-alacrity          | goa               |
| Greater Malison      | -1d8 to saving throws                           | No                     | /mae greater-malison           | gm                |
| Guidance             | +1d4 to ability checks                          | No                     | /mae guidance                  |                   |
| Heroism              | X temp HP at the start of turn                  | Yes (0)                | /mae heroism \<X\>             |                   |
| Id Insinuation       | +2d6 damage at the end of turn                 | No                     | /mae id-insinuation            | ii                |
| Immolation           | +6d6 damage at the end of turn on failed save   | No                     | /mae immolation                | im                |
| Initiative Bonus     | +X to initiative rolls                          | Yes (1d8)              | /mae initiative-bonus \<X\>    | init-bonus, ib    |
| Killing Winds        | +4d12 damage at the end of turn on failed save  | No                     | /mae killing-winds             | kw                |
| Lacerated            | +X damage at the start of turn                  | Yes (0)                | /mae lacerated  \<X\>          | lace              |
| Melf's Acid Arrow    | +X damage at the end of turn                    | Yes (2d4)              | /mae melfs-acid-arrow \<X\>    | acid-arrow, maa   |
| Phantasmal Killer    | +X damage at the end of turn on failed save     | Yes (6d10)             | /mae phantasmal-killer \<X\>   | pkiller, pk       |
| Reality Break        | +6\|8\|10d12 damage at the end of turn          | No                     | /mae reality-break             | rbreak, rb        |
| Reduce               | -1d4 to weapon damage - token size              | No                     | /mae reduce                    |                   |
| Regenerate           | +X healing at the start of turn                 | Yes (10)               | /mae regenerate \<X\>          | regen             |
| Searing Smite        | +1d6 damage at the start of turn on failed save | No                     | /mae searing-smite             | sm                |
| Synaptic Static      | -1d6 to attacks and ability checks              | No                     | /mae synaptic-static           | ss                |
| Tasha's Caustic Brew | +X damage at the start of turn                  | Yes (2d4)              | /mae tashas-caustic-brew \<X\> | caustic-brew, tcb |
| Vitriolic Sphere     | +X damage at the end of turn                    | Yes (5d4)              | /mae vitriolic-sphere \<X\>    | vsphere, vs       |
| Voracious Poison     | +16d8 damage at the end of turn on failed save  | No                     | /mae voracious-poison          | vpoison, vp       |
| Weird                | +11d10 damage at the end of turn on failed save | No                     | /mae weird                     |                   |

To use one of the effects in the table, just target the tokens that you wish to apply the effect to and write the command in chat as shown. If the command includes an  `<X>`, replace it with the value you wish the effect to use. For example, if you wish to apply an Heroism effect that gives 4 temporary HP each turn, you need to target the tokens and write `/mae heroism 4` into the chat. If the `<X>` value is not provided, the default value will be used instead.

For effects with large names, such as Id Insinuation, you may use an alias instead of the name, i.e. `/mae ii <X>`.

Bonuses are written directly to the system's canonical ActiveEffect paths (for
example `system.bonuses.mwak.attack`). Initiative bonuses are stored in a module
flag and appended to the roll formula when initiative is rolled, so Dynamic
Active Effects (DAE) is not required and cannot coerce the dice expression.

Because `system.bonuses.abilities.check` also feeds initiative, Guidance and
Synaptic Static affect initiative rolls as well as ability checks. Dice-based
initiative bonuses apply correctly to the roll itself, but they are not shown in
`init.total` or the sheet's initiative badge (those use a deterministic preview).

### Generic Damage Over Time

The `dot` effect is a generic damage-over-time. It takes two parameters: the damage formula and the save ability (one of `str`, `dex`, `con`, `int`, `wis`, `cha`). If the save ability is omitted it defaults to `con`. The damage is rolled and applied at the **start of the affected creature's turn**, then a **save is requested at the end of that same turn**; a successful save ends the effect. Until then it keeps triggering every turn.

For example, to deal `2d6` damage at the start of each turn with a Dexterity save at the end of the turn to end it, target the tokens and write `/mae dot 2d6 dex` into the chat. If you wish to override the default `con` save, write the desired ability as the second parameter, e.g. `/mae dot 1d8 wis`.

### Token Ownership and Applying Effects

Upon executing a command to apply an effect, the effect will only be automatically applied on tokens you have ownership over, as a player will usually lack the permissions to create effects on another player's character token.

However, upon executing a command, a chat message will also appear which indicates on whom the effect is being placed and contains a button that allows the affected players to target their own tokens and apply the effect themselves.

### Clearing Effects

To clear effects applied by the Morby Active Effects module, you can just delete the effect from the token using the character sheet, or by using the clear command while targeting the desired token as follows: `/mae clear <effect name>`. The clear command skips tokens you do not own and continues clearing the remaining targets if removing an effect from one token fails.

## Targeting Tokens

Effects are applied to the tokens you target using Foundry's native targeting. Target
tokens with the standard controls (by default, right-click a token) and target
multiple tokens with the same controls or with any targeting module you use.

The module listens to Foundry's `targetToken` hook, so any module that updates
native token targeting is compatible. [Smart Target](https://foundryvtt.com/packages/smarttarget)
is recommended if you like alt-click/sticky targeting — it makes targeting easier,
but it is no longer a required dependency. Tracked targets are cleared when the
scene changes, so commands cannot act on tokens from a previous scene.

### Turn Processing

Start-of-turn and end-of-turn effects are processed only by the active GM
(`game.users.activeGM`). When multiple GM clients are connected, the other GMs do
not apply duplicate damage, healing, rolls, or effect updates.

## Requirements

- Foundry VTT 10.303+
- dnd5e or Sieg5e system 2.4.4+ (manifest verified against 2.4.41)
- `_chatcommands` and `ATL` modules
- [Smart Target](https://foundryvtt.com/packages/smarttarget) is optional and recommended for targeting UX; native Foundry targeting is used by the module

## Development

The module source lives in `src/`. Install the dev dependencies and run the checks with:

```bash
npm ci               # install dev dependencies (Vitest, ESLint, coverage)
npm test             # run the Vitest suite
npm run lint         # lint src/ and tests/
npm run test:coverage
make check           # lint + tests
make clean           # remove module.zip
```

To build and install the module locally:

```bash
make compress        # create module.zip from src/
make install         # install into ~/.local/share/FoundryVTT/Data/modules/
```

See [`docs/CODE_REVIEW.md`](docs/CODE_REVIEW.md) for review notes,
[`docs/DEPENDENCY_REMOVAL.md`](docs/DEPENDENCY_REMOVAL.md) for the 0.6.0 dependency
cleanup, and [`CHANGELOG.md`](CHANGELOG.md) for release history.

## Future Module Features

A GUI to apply the effects on targeted tokens is being considered so that players are not required to use the chat commands.
