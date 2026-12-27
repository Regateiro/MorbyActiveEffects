import { addEffect, buildEffect, removeEffect } from "./active-effects.js";
import { EFFECTS } from "./effect-data.js";
import { targetedTokens } from "./morby-active-effects.js";
import { normalizeInitiativeBonus } from "./utils.js";

/** Valid saving throw abilities, as accepted by the /mae dot command */
const SAVE_ABILITIES = ["str", "dex", "con", "int", "wis", "cha"];

/** Default healing applied by the Aid effect when no value is supplied */
const AID_DEFAULT_HEAL = 5;

/**
 * Show a warning notification, if the Foundry UI is available.
 * @param {string} message Warning text (module prefix is added automatically)
 */
function notify(message) {
    globalThis.ui?.notifications?.warn?.(`Morby Active Effects | ${message}`);
}

/**
 * Check for an alias without matching inherited object properties
 * (e.g. "constructor" must not resolve to an effect).
 * @param {string} alias
 * @returns {boolean}
 */
function hasEffect(alias) {
    return Object.prototype.hasOwnProperty.call(EFFECTS, alias);
}

/**
 * Register the /mae chat command with Foundry's chat-commands library.
 * @param {*} commands The commands API from the chat-commands module
 */
export function cm_register(commands) {
    commands.register({
        name: "/mae",
        module: "morby-active-effects",
        description: "Apply active effects to selected tokens",
        icon: "<i class='fas fa-hand-holding-magic'></i>",
        requiredRole: "NONE",
        callback: handleCommand,
        autocompleteCallback: handleAutoComplete,
        closeOnComplete: true
    });
};

/**
 * Handle the /mae chat command.
 * Two sub-commands: /mae <effect> [value] to apply, /mae clear <effect> to remove.
 * @param {*} _chat Chat context (unused)
 * @param {string} parameters Raw parameter string from the command
 * @param {*} _messageData Message data (unused)
 * @returns {Object} Empty object (expected by the chat-commands library)
 */
/** @visibleForTesting */
export async function handleCommand(_chat, parameters, _messageData) {
    // Collapse repeated whitespace and ignore a trailing space
    const args = String(parameters ?? "").trim().toLowerCase().split(/\s+/);
    const targetCount = Object.keys(targetedTokens).length;

    // Apply effect: /mae <alias> [value] [save]
    if (targetCount > 0 && hasEffect(args[0])) {
        const effectInfo = EFFECTS[args[0]];
        const value = args[1];
        // Effects with a dotsave change take an extra save ability parameter
        const save = effectInfo.changes.some(c => c.key === "flags.mae.dotsave")
            ? (SAVE_ABILITIES.includes(args[2]) ? args[2] : "con")
            : undefined;
        const effectMsg = effectInfo.toChatMessage(value, save);
        await applyEffectToAllTargets(args[0], value, save);
        if (effectMsg) {
            await ChatMessage.create({content: effectMsg});
        };
    // Remove effect: /mae clear <alias>
    } else if (args[0] === "clear") {
        if (hasEffect(args[1])) {
            const effectInfo = EFFECTS[args[1]];
            for (const token of Object.values(targetedTokens)) {
                // Skip tokens the user cannot modify; a failure on one token
                // must not abort clearing the remaining targets.
                if (token.actor?.isOwner === false) continue;
                try {
                    await removeEffect(token.actor, effectInfo.name);
                } catch (err) {
                    console.error(`Morby Active Effects | failed to clear ${effectInfo.name} from token ${token.id}`, err);
                };
            };
            if (targetCount === 0) notify("No tokens are targeted; nothing was cleared.");
        } else if (args[1]) {
            notify(`Unknown effect "${args[1]}".`);
        } else {
            notify("Specify an effect to clear, e.g. /mae clear bless.");
        };
    } else if (hasEffect(args[0])) {
        notify("No tokens are targeted. Target at least one token before applying an effect.");
    } else if (args[0]) {
        notify(`Unknown effect "${args[0]}".`);
    };

    return {};
};

/**
 * Apply an effect to every currently targeted token.
 * Removes any existing effect with the same name first, then builds and adds the new one.
 * @param {string} effectId The alias key in EFFECTS (e.g. "bb", "aid")
 * @param {string} [value] User-supplied override value for unlocked effects
 * @param {string} [save] User-supplied save ability for effects that require one
 */
export async function applyEffectToAllTargets(effectId, value, save) {
    if (!hasEffect(effectId)) return;
    const effectInfo = EFFECTS[effectId];
    for (const token of Object.values(targetedTokens)) {
        // One bad token (e.g. missing permissions) should not abort the rest
        try {
            // Build the effect data, adding each change modified by handleDynamicChanges
            const effect = buildEffect({
                name: effectInfo.name,
                icon: effectInfo.icon,
                origin: `Actor.${token.document.actorId}`,
                seconds: effectInfo.seconds,
            });
            for (const change of effectInfo.changes) {
                effect.changes.push(
                    await handleDynamicChanges(effectInfo, token, change, value, save)
                );
            };
            // Add (replacing any existing effect with the same name to prevent stacking)
            await addEffect(token.actor, effectInfo.name, effect);
            // Aid is special: on application it also heals the target
            if (effectInfo.id === "aid" && token.actor) {
                const heal = value === undefined || value === "" ? AID_DEFAULT_HEAL : Number(value);
                if (Number.isFinite(heal)) {
                    await token.actor.applyDamage(-heal);
                };
            };
        } catch (err) {
            console.error(`Morby Active Effects | failed to apply ${effectInfo.name} to token ${token.id}`, err);
        };
    };
};

/**
 * Apply the effect referenced by an "Apply Effect" chat button.
 * Reads the effect id, user value and (for DOT effects) the save ability stored
 * in the button's data attributes, then applies the effect to all targets.
 * @param {{data: Function}} button jQuery-wrapped button element
 */
export async function applyEffectFromButton(button) {
    await applyEffectToAllTargets(
        button.data("effect-id"),
        button.data("effect-value"),
        button.data("effect-save")
    );
};

/**
 * Modify an effect's change value based on the token's current state.
 * Handles dynamic sizing for Enlarge/Reduce (computes ±1 or ±half based on current token dims).
 * @param {Object} effectInfo The effect definition from _EFFECT_INFO
 * @param {Token} token The targeted token (for sizing calculations)
 * @param {Object} change The raw change object from the effect definition
 * @param {string} [value] User-supplied override value
 * @param {string} [save] User-supplied save ability (applied to the flags.mae.dotsave change)
 * @returns {Object} The modified change object with updated value
 */
/** @visibleForTesting */
export async function handleDynamicChanges(effectInfo, token, change, value, save) {
    change = Object.assign({}, change);
    // The save ability is stored in its own flag rather than the user value
    if (change.key === "flags.mae.dotsave") {
        change.value = save || change.value;
    // Unlocked effects accept the user-supplied value; locked effects keep their default
    } else if (!effectInfo.locked) {
        change.value = value || change.value;
    };

    // Initiative bonuses concatenate as formula strings, so a bare user value
    // (e.g. "5" or "1d8") needs a sign to stay valid when effects stack.
    if (change.key === "system.attributes.init.bonus" || change.key === "flags.mae.initBonus") {
        change.value = normalizeInitiativeBonus(change.value);
    };

    switch (effectInfo.id) {
        case "reduce":
            // Reduce by 1 square (or half if already <= 1)
            if (change.key.includes("height")) {
                const currentHeight = Number(token.document.height);
                change.value = currentHeight <= 1 ? -currentHeight / 2 : -1;
            };
            if (change.key.includes("width")) {
                const currentWidth = Number(token.document.width);
                change.value = currentWidth <= 1 ? -currentWidth / 2 : -1;
            };
            break;
        case "enlarge":
            // Increase by 1 square (or double if already <= 1)
            if (change.key.includes("height")) {
                const currentHeight = Number(token.document.height);
                change.value = currentHeight <= 1 ? currentHeight : 1;
            };
            if (change.key.includes("width")) {
                const currentWidth = Number(token.document.width);
                change.value = currentWidth <= 1 ? currentWidth : 1;
            };
            break;
    };

    return change;
}

/**
 * Provide autocomplete suggestions for the /mae command.
 * Single-parameter mode: suggest matching effect aliases (deduped by commands field).
 * Two-parameter mode: /mae clear <alias> suggests aliases; /mae <alias> shows help text.
 * @param {*} menu The autocomplete menu (provides maxEntries and helper methods)
 * @param {string} alias The alias parameter (unused, raw parameters used instead)
 * @param {string} parameters The raw parameter string from the chat input
 * @returns {Array} Array of autocomplete entry elements
 */
/** @visibleForTesting */
export function handleAutoComplete(menu, alias, parameters) {
    // Keep the trailing empty entry ("aid ".split -> ["aid", ""]) so the
    // second-parameter help branch is detected, while collapsing double spaces.
    parameters = String(parameters ?? "").toLowerCase().split(/\s+/);

    let entries = [];
    const seen = new Set();

    // First parameter: autocomplete effect aliases
    if (parameters.length === 1) {
        for (const key of Object.keys(EFFECTS)) {
            if (!key.startsWith(parameters[0])) continue;
            if (seen.has(EFFECTS[key].commands)) continue;
            seen.add(EFFECTS[key].commands);
            entries.push(game.chatCommands.createInfoElement(EFFECTS[key].commands));
        }
        // If "clear" also matches, add a separator before it
        if (entries.length > 0 && "clear".startsWith(parameters[0])) {
            entries.length = Math.min(entries.length, menu.maxEntries - 2);
            entries.push(game.chatCommands.createSeparatorElement());
        }
        if ("clear".startsWith(parameters[0])) {
            entries.push(game.chatCommands.createInfoElement("clear - remove effect from token"));
        }
    // Second parameter: depends on the first
    } else if (parameters.length >= 2) {
        switch (parameters[0]) {
            case "clear":
                // /mae clear <alias> — suggest matching aliases
                for (const key of Object.keys(EFFECTS)) {
                    if (!key.startsWith(parameters[1])) continue;
                    if (seen.has(EFFECTS[key].commands)) continue;
                    seen.add(EFFECTS[key].commands);
                    entries.push(game.chatCommands.createInfoElement(EFFECTS[key].commands));
                }
                break;
            default:
                // /mae <alias> — show the effect's help text if available
                if (hasEffect(parameters[0]) && EFFECTS[parameters[0]].help?.[parameters.length - 2]) {
                    entries.push(game.chatCommands.createInfoElement(EFFECTS[parameters[0]].help[parameters.length - 2]));
                }
                break;
        }
    }

    entries.length = Math.min(entries.length, menu.maxEntries);
    return entries;
};
