import { removeEffect } from "./active-effects.js";
import { applyEffectFromButton, cm_register } from "./chat-commands.js";
import { applyDamage, getCombatant, handleResolvedSaveRequest, handleTurnEndEffects, handleTurnStartEffects, isTurnChange, resetCombatState } from "./effects.js";

/** Map of tokenId → Token for the current user's targets */
export const targetedTokens = {};

Hooks.once("ready", () => {
    // Ensure all owned actors have the mae flags object initialized
    game.actors.filter((actor) => actor.isOwner)
        .filter((actor) => !actor.flags?.mae)
        .forEach((actor) => actor.update({"flags.mae": {}}));

    // Namespaced jQuery events — .off(ns) on re-init prevents handler accumulation on hot-reload
    const ns = '.mae';
    $(document).off(ns)
        .on(`click${ns}`, '.mae-apply-effect', async function () {
            await applyEffectFromButton($(this));
        })
        .on(`click${ns}`, '.mae-save-roll', async function () {
            const { actor } = getCombatant($(this).data('combatant-id'));
            if (!actor) return;
            const abilityId = $(this).data('ability-id');
            await actor.rollAbilitySave(abilityId.toLowerCase());
        })
        .on(`click${ns}`, '.mae-save-success', async function () {
            const { combatant, actor } = getCombatant($(this).data('combatant-id'));
            if (!combatant) return;
            const formula = $(this).data('effect-formula');
            const effectName = $(this).data('effect-name');
            const removeOnSave = Boolean($(this).data('remove'));
            const halfDamage = Boolean($(this).data('half-damage'));
            const timestamp = $(this).data('timestamp');
            const damageType = $(this).data('damage-type') || null;

            // Remove the effect if the save removes it
            if (removeOnSave) {
                await removeEffect(actor, effectName);
            };
            // Apply half damage if the effect deals half on a successful save
            if (halfDamage) {
                await applyDamage(combatant.id, formula, effectName, true, true, damageType);
            };
            // Decrement pending save counter and fire deferred triggers if all resolved
            await handleResolvedSaveRequest(timestamp);
            // Clean up the chat message (it may already have been removed by another client)
            const message = game.messages.get($(this).closest(".chat-message").data('message-id'), false);
            await message?.delete();
        })
        .on(`click${ns}`, '.mae-save-failure', async function () {
            const { combatant } = getCombatant($(this).data('combatant-id'));
            if (!combatant) return;
            const formula = $(this).data('effect-formula');
            const effectName = $(this).data('effect-name');
            const timestamp = $(this).data('timestamp');
            const damageType = $(this).data('damage-type') || null;

            // Apply full damage on a failed save (direct = true, bypasses the per-combatant accumulator)
            await applyDamage(combatant.id, formula, effectName, false, true, damageType);
            await handleResolvedSaveRequest(timestamp);
            const message = game.messages.get($(this).closest(".chat-message").data('message-id'), false);
            await message?.delete();
        });
});

Hooks.on("chatCommandsReady", commands => {
    cm_register(commands);
});

/** Append any active initBonus to the initiative roll formula */
Hooks.on("dnd5e.preRollInitiative", (actor, roll) => {
    if(actor?.isOwner) {
        if(actor.flags?.mae?.initBonus) {
            roll._formula += (" + " + actor.flags.mae.initBonus);
        };
    };
});

/**
 * Process turn-end effects (previous combatant), then turn-start (current combatant).
 * Both accumulate damage in a per-combatant map that is flushed at the end of each phase.
 */
Hooks.on("updateCombat", (combat, changed) => {
    if(!game.user.isGM) return;
    // Combat documents also update when combatants change (initiative, defeated,
    // etc.). Only process effects when the turn or round actually advances.
    if (!isTurnChange(changed)) return;
    handleTurnEndEffects(combat)
        .then(() => handleTurnStartEffects(combat))
        .catch((err) => console.error("Morby Active Effects | failed to process turn effects", err));
});

/** Combat teardown — clear any pending deferred triggers (e.g. Regenerate) and reset the damage accumulator */
Hooks.on("deleteCombat", () => {
    if (!game.user.isGM) return;
    resetCombatState();
});

/** Track which tokens the current user has targeted */
Hooks.on("targetToken", (user, token, targeted) => {
    if (user._id === game.userId) {
        if(targeted) {
            targetedTokens[token.id] = token;
        } else {
            delete targetedTokens[token.id];
        };
    };
});
