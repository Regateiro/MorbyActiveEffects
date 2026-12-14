/**
 * Native Foundry ActiveEffect helpers.
 *
 * These replace the small subset of the active-effect-manager-lib API that the
 * module used: building effect data, adding effects to token actors, and
 * removing effects by name.
 */

/**
 * Foundry effect change modes, taken from the runtime constant when available.
 * The literal fallback keeps unit tests (which have no Foundry globals) working.
 */
export const EFFECT_MODE = globalThis.CONST?.ACTIVE_EFFECT_MODES ?? {
    CUSTOM: 0,
    MULTIPLY: 1,
    ADD: 2,
    DOWNGRADE: 3,
    UPGRADE: 4,
    OVERRIDE: 5,
};

/** Fallback number of seconds in a combat round. */
const DEFAULT_ROUND_SECONDS = 6;

/**
 * Read the name from an ActiveEffect. Foundry v10 uses `label`; newer versions
 * use `name`.
 * @param {ActiveEffect} effect
 * @returns {string}
 */
function getEffectName(effect) {
    return String(effect?.label ?? effect?.name ?? "");
}

/**
 * Return the effects on an actor as a plain array.
 * @param {Actor} actor
 * @returns {ActiveEffect[]}
 */
function getActorEffects(actor) {
    // Foundry's EmbeddedCollection is iterable, as are plain arrays and Sets.
    return Array.from(actor?.effects ?? []);
}

/**
 * Build duration data for an effect.
 * Temporary effects use rounds while combat is active (so they expire as
 * rounds/turns advance) and seconds otherwise.
 * @param {number} seconds Duration in seconds (0/undefined = no duration)
 * @returns {Object} Foundry duration data
 */
export function buildDuration(seconds) {
    if (!seconds) return {};
    const roundSeconds = globalThis.CONFIG?.time?.roundTime ?? DEFAULT_ROUND_SECONDS;
    const combat = globalThis.game?.combat;
    if (combat) {
        return {
            startRound: combat.round,
            rounds: Math.max(1, Math.ceil(seconds / roundSeconds)),
        };
    }
    return {
        startTime: globalThis.game?.time?.worldTime ?? 0,
        seconds,
    };
}

/**
 * Build plain ActiveEffect data using the Foundry v10 schema.
 * @param {Object} options
 * @param {string} options.name Effect name (stored in `label`)
 * @param {string} [options.icon] Effect icon
 * @param {string} [options.origin] Effect origin
 * @param {number} [options.seconds] Duration in seconds
 * @param {Object[]} [options.changes] Effect changes
 * @returns {Object} ActiveEffect data
 */
export function buildEffect({ name, icon, origin = "", seconds = 0, changes = [] }) {
    return {
        label: name,
        icon: icon || "icons/svg/aura.svg",
        origin,
        duration: buildDuration(seconds),
        changes: changes.map((change) => ({
            key: change.key,
            value: change.value == null ? "" : String(change.value),
            mode: change.mode,
        })),
        disabled: false,
        transfer: false,
        flags: {},
    };
}

/**
 * Remove every active effect with the given name from an actor.
 * @param {Actor} actor
 * @param {string} name Effect name
 * @returns {Promise<ActiveEffect[]>} Deleted effects
 */
export async function removeEffect(actor, name) {
    if (!actor || typeof actor.deleteEmbeddedDocuments !== "function") return [];
    const ids = getActorEffects(actor)
        .filter((effect) => getEffectName(effect) === name)
        .map((effect) => effect.id ?? effect._id)
        .filter(Boolean);
    if (ids.length === 0) return [];
    return actor.deleteEmbeddedDocuments("ActiveEffect", ids);
}

/**
 * Add an effect to an actor, replacing any existing effect with the same name.
 * @param {Actor} actor
 * @param {string} name Effect name
 * @param {Object} effectData ActiveEffect data from {@link buildEffect}
 * @returns {Promise<ActiveEffect|null>} The created effect
 */
export async function addEffect(actor, name, effectData) {
    if (!actor || typeof actor.createEmbeddedDocuments !== "function") return null;
    await removeEffect(actor, name);
    const [created] = await actor.createEmbeddedDocuments("ActiveEffect", [effectData]);
    return created ?? null;
}
