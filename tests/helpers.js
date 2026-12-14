import { vi } from "vitest";

/**
 * Build a minimal combatant stub accepted by applyDamage / applyHP / handleRealityBreak.
 * @param {Object} overrides
 * @returns {Object} combatant stub
 */
export function mockCombatant(overrides = {}) {
    return {
        _id: "c1",
        actorId: "actor1",
        tokenId: "token1",
        name: "Test Combatant",
        ...overrides,
    };
}

/**
 * Build a minimal token stub accepted by handleDynamicChanges.
 * @param {Object} overrides
 * @returns {Object} token stub
 */
export function mockToken(overrides = {}) {
    return {
        document: {
            height: 1,
            width: 1,
            actorId: "actor1",
            ...(overrides.document || {}),
        },
        actor: { applyDamage: vi.fn() },
        ...overrides,
    };
}

/**
 * Build a minimal actor stub.
 * @param {Object} overrides
 * @returns {Object} actor stub
 */
export function mockActor(overrides = {}) {
    return {
        applyDamage: vi.fn(),
        applyTempHP: vi.fn(),
        system: {
            attributes: {
                hp: { value: 10, temp: 0, tempmax: 20 },
            },
        },
        ...overrides,
    };
}

/**
 * Populate game.combat with a combat that returns a specific combatant.
 * @param {Object} combatantStub
 * @param {"current"|"previous"} position
 */
export function setCombatCombatant(combatantStub, position = "current") {
    const combat = {
        [position]: { combatantId: combatantStub._id },
        combatants: {
            get: vi.fn((id) => (id === combatantStub._id ? combatantStub : null)),
        },
    };
    game.combat = combat;
}

/**
 * Make actor lookups work for a combatant.
 *
 * `getCombatant` resolves actors through `Combatant#actor` first, falling back to
 * `game.actors.get(combatant.actorId)`. Stub both paths: attach the actor to the
 * combatant when one is supplied and make `game.actors.get` return it by id.
 * @param {Object|string} combatant Combatant stub, or a token id for legacy callers
 * @param {Object} actorStub
 */
export function setActorForToken(combatant, actorStub) {
    if (combatant && typeof combatant === "object") {
        combatant.actor = actorStub;
    }
    game.actors.get = vi.fn((id) => (id === actorStub.id ? actorStub : null));
}

/**
 * Create an EFFECTS-style effectInfo for handleDynamicChanges tests.
 */
export function effectInfo(overrides = {}) {
    return {
        id: "test",
        locked: true,
        changes: [],
        ...overrides,
    };
}

/**
 * Create a change object as found in _EFFECT_INFO entries.
 */
export function changeObj(overrides = {}) {
    return {
        key: "system.bonuses.mwak.attack",
        value: "1d4",
        mode: 2,
        ...overrides,
    };
}
