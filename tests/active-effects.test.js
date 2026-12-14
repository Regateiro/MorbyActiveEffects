import { describe, it, expect, vi, beforeEach } from "vitest";

// Test the real native helpers instead of the command-level mock in setup.js.
vi.unmock("../src/active-effects.js");

import { addEffect, buildDuration, buildEffect, EFFECT_MODE, removeEffect } from "../src/active-effects.js";

/** Build an actor stub with an in-memory effects collection. */
function makeActor(effects = []) {
    const list = () => {
        if (Array.isArray(actor.effects)) return actor.effects;
        if (Array.isArray(actor.effects.contents)) return actor.effects.contents;
        if (typeof actor.effects.values === "function") return Array.from(actor.effects.values());
        return [];
    };
    const actor = {
        effects,
        createEmbeddedDocuments: vi.fn(async (_type, data) => {
            const created = data.map((effect, i) => ({ id: `created-${i}`, ...effect }));
            actor.effects = [...list(), ...created];
            return created;
        }),
        deleteEmbeddedDocuments: vi.fn(async (_type, ids) => {
            const removed = list().filter((effect) => ids.includes(effect.id ?? effect._id));
            actor.effects = list().filter((effect) => !ids.includes(effect.id ?? effect._id));
            return removed;
        }),
    };
    return actor;
}

beforeEach(() => {
    game.combat = null;
    game.time.worldTime = 0;
});

/* ---------- buildDuration ---------- */

describe("buildDuration", () => {
    it("returns no duration for a non-positive value", () => {
        expect(buildDuration(0)).toEqual({});
        expect(buildDuration(undefined)).toEqual({});
    });

    it("uses seconds outside of combat", () => {
        game.time.worldTime = 123;

        expect(buildDuration(60)).toEqual({ startTime: 123, seconds: 60 });
    });

    it("uses rounds during combat so effects expire as rounds advance", () => {
        game.combat = { round: 3 };

        expect(buildDuration(60)).toEqual({ startRound: 3, rounds: 10 });
    });

    it("rounds partial rounds up during combat", () => {
        game.combat = { round: 1 };

        expect(buildDuration(7).rounds).toBe(2);
    });
});

/* ---------- buildEffect ---------- */

describe("buildEffect", () => {
    it("builds Foundry v10 ActiveEffect data", () => {
        game.time.worldTime = 50;

        const effect = buildEffect({
            name: "Bless",
            icon: "icons/bless.svg",
            origin: "Actor.a1",
            seconds: 60,
            changes: [{ key: "system.bonuses.mwak.attack", value: "+1d4", mode: 2 }],
        });

        expect(effect).toEqual(expect.objectContaining({
            label: "Bless",
            icon: "icons/bless.svg",
            origin: "Actor.a1",
            duration: { startTime: 50, seconds: 60 },
            disabled: false,
            transfer: false,
            flags: {},
        }));
        expect(effect.changes).toEqual([
            { key: "system.bonuses.mwak.attack", value: "+1d4", mode: 2 },
        ]);
    });

    it("uses a default icon", () => {
        expect(buildEffect({ name: "Bless" }).icon).toBe("icons/svg/aura.svg");
    });

    it("normalizes null/undefined change values and preserves zero", () => {
        const effect = buildEffect({
            name: "Test",
            changes: [
                { key: "a", value: null, mode: 2 },
                { key: "b", value: undefined, mode: 2 },
                { key: "c", value: 0, mode: 2 },
                { key: "d", value: -0.5, mode: 2 },
            ],
        });

        expect(effect.changes.map((change) => change.value)).toEqual(["", "", "0", "-0.5"]);
    });
});

/* ---------- removeEffect ---------- */

describe("removeEffect", () => {
    it("removes every effect matching label or name", async () => {
        const actor = makeActor([
            { id: "e1", label: "Bless" },
            { id: "e2", label: "Bane" },
            { id: "e3", name: "Bless" },
            { _id: "e4", label: "Bless" },
        ]);

        const removed = await removeEffect(actor, "Bless");

        expect(actor.deleteEmbeddedDocuments).toHaveBeenCalledWith("ActiveEffect", ["e1", "e3", "e4"]);
        expect(removed.map((effect) => effect.id ?? effect._id)).toEqual(["e1", "e3", "e4"]);
        expect(actor.effects.map((effect) => effect.label ?? effect.name ?? effect._id)).toEqual(["Bane"]);
    });

    it("does nothing when no matching effect exists", async () => {
        const actor = makeActor([{ id: "e1", label: "Bane" }]);

        await expect(removeEffect(actor, "Bless")).resolves.toEqual([]);
        expect(actor.deleteEmbeddedDocuments).not.toHaveBeenCalled();
    });

    it("handles a missing actor", async () => {
        await expect(removeEffect(null, "Bless")).resolves.toEqual([]);
        await expect(removeEffect({}, "Bless")).resolves.toEqual([]);
    });

    it("supports any iterable effects collection", async () => {
        const actor = makeActor();
        actor.effects = new Set([{ id: "e1", label: "Bless" }]);

        await removeEffect(actor, "Bless");

        expect(actor.deleteEmbeddedDocuments).toHaveBeenCalledWith("ActiveEffect", ["e1"]);
    });

    it("supports a generator-backed effects collection", async () => {
        const actor = makeActor();
        const effects = [{ id: "e1", label: "Bless" }];
        actor.effects = { [Symbol.iterator]: function* () { yield* effects; } };

        await removeEffect(actor, "Bless");

        expect(actor.deleteEmbeddedDocuments).toHaveBeenCalledWith("ActiveEffect", ["e1"]);
    });
});

/* ---------- EFFECT_MODE ---------- */

describe("EFFECT_MODE", () => {
    it("falls back to Foundry v10 modes when CONST is unavailable", () => {
        expect(EFFECT_MODE).toEqual({
            CUSTOM: 0,
            MULTIPLY: 1,
            ADD: 2,
            DOWNGRADE: 3,
            UPGRADE: 4,
            OVERRIDE: 5,
        });
    });
});

/* ---------- addEffect ---------- */

describe("addEffect", () => {
    it("replaces an existing effect with the same name", async () => {
        const actor = makeActor([{ id: "old", label: "Bless" }]);
        const data = { label: "Bless", changes: [{ key: "a", value: "1", mode: 2 }] };

        const created = await addEffect(actor, "Bless", data);

        expect(actor.deleteEmbeddedDocuments).toHaveBeenCalledWith("ActiveEffect", ["old"]);
        expect(actor.createEmbeddedDocuments).toHaveBeenCalledWith("ActiveEffect", [data]);
        expect(created).toEqual(expect.objectContaining({ label: "Bless" }));
        expect(actor.effects).toHaveLength(1);
        expect(actor.effects[0].label).toBe("Bless");
    });

    it("returns null when the actor cannot hold effects", async () => {
        await expect(addEffect(null, "Bless", {})).resolves.toBeNull();
        await expect(addEffect({}, "Bless", {})).resolves.toBeNull();
    });
});
