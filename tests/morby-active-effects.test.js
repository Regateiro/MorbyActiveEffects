import { describe, it, expect, vi } from "vitest";

const mockResetCombatState = vi.fn();
const mockHandleTurnEnd = vi.fn(async () => {});
const mockHandleTurnStart = vi.fn(async () => {});

vi.doMock("../src/effects.js", () => ({
    applyDamage: vi.fn(),
    getCombatant: vi.fn(() => ({ combatant: null, actor: null })),
    handleResolvedSaveRequest: vi.fn(),
    handleTurnEndEffects: mockHandleTurnEnd,
    handleTurnStartEffects: mockHandleTurnStart,
    isTurnChange: vi.fn((changed) => Boolean(changed && ("turn" in changed || "round" in changed))),
    resetCombatState: mockResetCombatState,
}));

/** Import a fresh copy of the entry module so its Hook registrations are captured. */
async function loadModule() {
    vi.resetModules();
    Hooks._reset();
    return vi.importActual("../src/morby-active-effects.js");
}

describe("scene targeting hooks", () => {
    it("clears targeted tokens when the canvas becomes ready or is torn down", async () => {
        const mod = await loadModule();
        mod.targetedTokens.t1 = { id: "t1" };

        Hooks.callAll("canvasReady");
        expect(mod.targetedTokens).toEqual({});

        mod.targetedTokens.t2 = { id: "t2" };
        Hooks.callAll("canvasTearDown");
        expect(mod.targetedTokens).toEqual({});
    });
});

describe("active GM combat hooks", () => {
    it("runs updateCombat and deleteCombat only for game.users.activeGM", async () => {
        await loadModule();
        const activeGM = game.user;
        const otherGM = { isGM: true, _id: "other-gm" };
        game.users = { activeGM };

        Hooks.callAll("updateCombat", {}, { turn: 1 });
        await Promise.resolve();
        await Promise.resolve();
        Hooks.callAll("deleteCombat");
        expect(mockHandleTurnEnd).toHaveBeenCalledTimes(1);
        expect(mockHandleTurnStart).toHaveBeenCalledTimes(1);
        expect(mockResetCombatState).toHaveBeenCalledTimes(1);

        game.user = otherGM;
        Hooks.callAll("updateCombat", {}, { turn: 2 });
        await Promise.resolve();
        await Promise.resolve();
        Hooks.callAll("deleteCombat");
        expect(mockHandleTurnEnd).toHaveBeenCalledTimes(1);
        expect(mockHandleTurnStart).toHaveBeenCalledTimes(1);
        expect(mockResetCombatState).toHaveBeenCalledTimes(1);
    });
});
