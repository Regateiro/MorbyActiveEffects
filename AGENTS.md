# Morby Active Effects

FoundryVTT module (D&D 5e) that automates active effects via chat commands.

## Dev Commands

```bash
make lint          # Run eslint on src/ and tests/ (see eslint.config.js)
npm test           # Run the Vitest suite
make test          # Run the Vitest suite through Make
make coverage      # Run Vitest with coverage
make check         # lint + tests
make clean         # Remove module.zip
make compress      # Build module.zip from src/
make install      # Install to ~/.local/share/FoundryVTT/Data/modules/
make release       # Tag the current commit from src/module.json and push it (CI publishes the release)
```

## Architecture

- Entry point: `src/morby-active-effects.js`
- Dependencies: _chatcommands, ATL
- Optional/recommended: Smart Target (targeting UX only; native targeting is used in code)
- System: dnd5e >= 2.4.4 (manifest verified 2.4.41)
- FoundryVTT: >= 10.303
- No external key expansion for attack/damage bonuses: canonical dnd5e keys
  (`system.bonuses.*`) are written directly as ActiveEffect changes. Initiative
  bonuses use `flags.mae.initBonus` and are appended at roll time, because DAE
  classifies `system.attributes.init.bonus` as numeric and breaks dice formulas.

## Code Flow

### 1. Initialization (`morby-active-effects.js`)
```
Hooks.once("ready")
  ├── Init flags.mae {} on all owned actors
  ├── Bind namespaced jQuery events (.mae) with .off() for hot-reload safety:
  │   ├── .mae-apply-effect click → applyEffectFromButton(button)
  │   ├── .mae-save-roll click → actor.rollAbilitySave(abilityId)
  │   ├── .mae-save-success click → remove effect? → applyDamage half? → handleResolvedSaveRequest → delete msg
  │   └── .mae-save-failure click → applyDamage → handleResolvedSaveRequest → delete msg
  └── All handlers guard combatant/actor null checks
```

### 2. Chat Command Registration
```
Hooks.on("chatCommandsReady")
  └── cm_register(commands)
       └── /mae cmd with autocomplete
            ├── handleAutoComplete: O(N) with Set dedup, supports "clear" sub-command
            └── handleCommand:
                 ├── /mae <effect> [value] → applyEffectToAllTargets + ChatMessage
                 └── /mae clear <effect> → for each target:
                      ├── skip when token.actor?.isOwner === false
                      ├── try/catch removeEffect(token.actor, name)
                      └── continue clearing remaining targets if one fails
```

### 3. Effect Application (`chat-commands.js`)
```
applyEffectToAllTargets(effectId, value)
  ├── Guard: effectInfo? → return if missing (stale button safety)
  └── For each targetedToken:
       ├── buildEffect({name, icon, origin, seconds})
       ├── For each change:
       │    └── handleDynamicChanges()
       │         ├── If unlockable effect: override change.value with user value
       │         ├── Enlarge/Reduce: compute ±1 or ±half based on current token dims
       │         └── Return modified change object
       ├── addEffect(token.actor, effectName, effect)
       │    └── Removes any existing effect with the same name first
       └── Special: Aid → token.actor.applyDamage(-value) (heal on apply)
```

### 4. Per-Turn Processing (`effects.js`)
```
Hooks.on("updateCombat") — active GM only (game.user === game.users.activeGM)
  └── handleTurnEndEffects(combat.previous)
       ├── Guard: combat.previous null? (round 1) → return
       ├── Init per-combatant accumulator: damageByCombatant[combatant._id] = 0
       ├── TURN_END_EFFECTS registry (in order):
       │   ├── Id Insinuation → requestSave(WIS, 2d6 psychic, removeOnSave=true)
       │   ├── Melf's Acid Arrow → applyDamage + removeEffect
       │   ├── Vitriolic Sphere → applyDamage + removeEffect
       │   ├── Lacerated → requestSave(CON, removeOnSave=true)
       │   ├── Gashed → requestSave(CON, removeOnSave=true)
       │   ├── Greater Malison → requestSave(CHA, removeOnSave=true)
       │   ├── Blood Boil → requestSave(CON, 7d6)
       │   ├── Immolation → requestSave(DEX, 6d6)
       │   ├── Killing Winds → requestSave(CON, 4d12)
       │   ├── Phantasmal Killer → requestSave(WIS, 6d10)
       │   ├── Voracious Poison → requestSave(CON, 16d8)
       │   ├── Weird → requestSave(WIS, 11d10)
       │   ├── Synaptic Static → requestSave(INT, removeOnSave=true)
       │   ├── Reality Break → requestSave(WIS, removeOnSave=true)
       │   └── Confusion → requestSave(WIS, removeOnSave=true)
       └── Flush accumulator: actor.applyDamage(netDamage)

  └── handleTurnStartEffects(combat.current)
       ├── Guard: combat.current null? → return
       ├── Init per-combatant accumulator: damageByCombatant[combatant._id] = 0
       ├── TURN_START_EFFECTS registry (in order):
       │   ├── Heroism → applyHP(temp)
       │   ├── Lacerated → applyDamage
       │   ├── Gashed → applyDamage
       │   ├── Ensnaring Strike → applyDamage
       │   ├── Tasha's Caustic Brew → applyDamage
       │   ├── Reality Break → handleRealityBreak() [d10 table]
       │   │   ├── 1-2: Stunned + 6d12 damage
       │   │   ├── 3-5: DEX save vs 8d12 (half on success)
       │   │   ├── 6-8: Prone + 10d12 damage
       │   │   └── 9-10: Blinded + 10d12 damage
       │   ├── Confusion → handleConfusion() [d10 table]
       │   │   ├── 1: Random direction movement, no action
       │   │   ├── 2-6: No movement or action
       │   │   ├── 7-8: Random melee attack
       │   │   └── 9-10: Acts normally
       │   ├── Searing Smite → requestSave(CON, 1d6)
       │   └── Regenerate → applyHP(heal) + remove Lacerated
       │        └── (DELAYED via pendingTriggers if saves pending)
       └── Flush accumulator: actor.applyDamage(netDamage)
```

### 5. Damage/HP System (`effects.js`)
```
applyDamage(combatantId, formula, effectName, halfDamage=false, direct=false)
  ├── Skip if no formula
  ├── try/catch: Roll formula → console.error + return on invalid formula
  ├── Roll the formula (new Roll)
  ├── direct=true → actor.applyDamage(amount) (save-click path)
  ├── direct=false → damageByCombatant[combatantId] += amount (turn-processing path, flushed later)
  └── ChatMessage: "{name} suffers {total} points of damage from {effectName}!"

applyHP(combatantId, isTemporary, formula, effectName, direct=false)
  ├── try/catch: Roll formula → console.error + return on invalid formula
  ├── If temporary: actor.applyTempHP(total) — notes if existing tempHP > total
  ├── If healing:
  │   ├── direct=true → actor.applyDamage(-total) (save-click path)
  │   └── direct=false → damageByCombatant[combatantId] -= total (turn-processing path)
  └── ChatMessage: "{name} gains/recovers {total} HP from {effectName}!"
```

### 6. Save Request & Resolution
```
requestSave(combatantId, formula, save, effectName, timestamp, removeOnSave, halfDamage)
  └── ChatMessage whispered to GM (HTML-escaped to prevent XSS):
       └── [Roll {save} Save button] [Success button] [Failure button]

Save Success (.mae-save-success click):
  ├── combatant/actor null guard
  ├── removeOnSave? → removeEffect(actor, effectName)
  ├── halfDamage? → applyDamage(halfDamage=true, direct=true)
  ├── handleResolvedSaveRequest(timestamp)
  └── delete chat message

Save Failure (.mae-save-failure click):
  ├── combatant null guard
  ├── applyDamage(direct=true)
  ├── handleResolvedSaveRequest(timestamp)
  └── delete chat message

handleResolvedSaveRequest(timestamp):
  └── pendingTriggers[timestamp].saveRequests—
       └── Floor check: counter > 0 before decrement (prevents double-click orphaning)
       └── If 0: await pendingTriggers[timestamp].trigger() + cleanup
```

### 7. Target Tracking & Initiative
```
Hooks.on("targetToken") → targetedTokens[token.id] = token (add/remove)
Hooks.on("canvasReady") / Hooks.on("canvasTearDown") → clearTargetedTokens()
  (scene changes cannot reuse stale targets from the previous scene)

Gift of Alacrity / Initiative Bonus → ActiveEffect change on
  flags.mae.initBonus (ADD, value "+1d8").
  A wrapper around Actor5e#getInitiativeRoll appends the flag formula to the
  roll terms on every path (actor sheet, combat tracker "Roll All",
  per-combatant rolls, macros), with or without DAE.
  Every value is sign-prefixed, including `@` lookups
  ("2" + "@abilities.dex.mod" → "2+@abilities.dex.mod").

Why not system.attributes.init.bonus: DAE classifies that path as a numeric
effect field and evaluates/coerces dice formulas during data preparation, so
"+1d8" was lost. Effects created by earlier module versions already store the
bonus in flags.mae.initBonus, so they work with the wrapper without migration.

No dnd5e.preRollInitiative hook is used. In this fork that hook fires for
actor-sheet rolls and the combat tracker's per-combatant dice button
(module/applications/combat/combat-tracker.mjs → rollInitiativeDialog), but
NOT for combat tracker "Roll All" / Combat#rollInitiative or macro/API calls,
and it relied on the private Roll._formula field.

Behavioural notes:
  - `init.total` and the sheet initiative badge use `simplifyBonus`, which
    returns 0 for non-deterministic formulas. Dice bonuses therefore do not
    appear in that preview; the actual initiative roll is correct.
  - `system.bonuses.abilities.check` also feeds initiative, so Guidance and
    Synaptic Static affect initiative rolls as well as ability checks.
```

### 8. Data Layer (`effect-data.js`)
```
_EFFECT_INFO: 30 effect definitions (id, name, icon, commands, changes[], locked, seconds, help, toChatMessage)
  ├── changes: [{key: dnd5e/ATL/flag path, value: formula, mode: ADD|UPGRADE|OVERRIDE}]
  │   ├── dnd5e paths → system.bonuses.*, system.attributes.*
  │   │   NOTE: initiative bonuses use flags.mae.initBonus with a leading "+";
  │   │   the getInitiativeRoll wrapper appends it at roll time (not an
  │   │   init.bonus AE change, which DAE coerces to a number).
  │   │   NOTE: attack/damage bonuses are written per action type
  │   │   (mwak/rwak/msak/rsak). dnd5e itself never reads
  │   │   `system.bonuses.All-Attacks` or `system.bonuses.weapon.damage`;
  │   │   the module no longer relies on any external key expansion
  │   │   (tests/data.test.js enforces this).
  │   ├── ATL paths → ATL.width, ATL.height (token sizing)
  │   └── Flag paths → flags.mae.* (custom tracking for turn-processing)
  ├── locked: true = fixed value, false = accepts user override
  └── seconds: effect duration

EFFECTS: auto-generated from _EFFECT_INFO.commands field
  └── Splits "barkskin | bark" → EFFECTS.barkskin + EFFECTS.bark (no manual alias map)
```

### Key Functions

```
resetCombatState() — exported from effects.js
  ├── Clears pendingTriggers
  └── Clears damageByCombatant
  Called from: Hooks.on("deleteCombat") — active GM only
```

### Multi-GM Safety

Both `updateCombat` and `deleteCombat` check `game.user === game.users.activeGM`
so multiple connected GM-role clients do not process turn effects twice.
Canvas target state is cleared on `canvasReady` and `canvasTearDown`.

### Error Handling

- try/catch on all `new Roll(formula).evaluate()` calls — invalid formulas log to console and return early
- All handlers guard on null combatant/actor before accessing properties
- Native helper guards: `addEffect`/`removeEffect` no-op for missing actors or embedded-document support
- Input validation: stale button effectId → no-op via `hasEffect()`
- XSS prevention: `escapeHtml()` from `utils.js` escapes `& < > " '` in chat descriptions, flavors, and HTML attributes
