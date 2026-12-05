import { describe, it, expect, vi, beforeEach } from "vitest";
import { handleDynamicChanges, applyEffectToAllTargets, applyEffectFromButton, handleCommand, handleAutoComplete } from "../src/chat-commands.js";
import { effectInfo, changeObj, mockToken } from "./helpers.js";
import { targetedTokens, effectsAPI } from "../src/morby-active-effects.js";

describe("handleDynamicChanges", () => {
    describe("locked / unlocked value override", () => {
        it("overrides change.value when unlocked and value is provided", async () => {
            const info = effectInfo({ locked: false });
            const change = changeObj({ value: "1d6" });
            const result = await handleDynamicChanges(info, mockToken(), change, "8d8");
            expect(result.value).toBe("8d8");
        });

        it("keeps change.value when unlocked and value is empty", async () => {
            const info = effectInfo({ locked: false });
            const change = changeObj({ value: "1d6" });
            const result = await handleDynamicChanges(info, mockToken(), change, "");
            expect(result.value).toBe("1d6");
        });

        it("keeps change.value when locked even if value is provided", async () => {
            const info = effectInfo({ locked: true });
            const change = changeObj({ value: "locked-val" });
            const result = await handleDynamicChanges(info, mockToken(), change, "user-val");
            expect(result.value).toBe("locked-val");
        });
    });

    describe("Reduce sizing", () => {
        it("reduces height by half when token is <= 1", async () => {
            const info = effectInfo({ id: "reduce" });
            const token = mockToken({ document: { height: 1, width: 2 } });
            const change = changeObj({ key: "ATL.height", value: null });
            const result = await handleDynamicChanges(info, token, change, "");
            expect(result.value).toBe(-0.5);
        });

        it("reduces height by 1 when token is > 1", async () => {
            const info = effectInfo({ id: "reduce" });
            const token = mockToken({ document: { height: 3, width: 2 } });
            const change = changeObj({ key: "ATL.height", value: null });
            const result = await handleDynamicChanges(info, token, change, "");
            expect(result.value).toBe(-1);
        });

        it("reduces width by half when token is <= 1", async () => {
            const info = effectInfo({ id: "reduce" });
            const token = mockToken({ document: { height: 2, width: 0.5 } });
            const change = changeObj({ key: "ATL.width", value: null });
            const result = await handleDynamicChanges(info, token, change, "");
            expect(result.value).toBe(-0.25);
        });

        it("reduces width by 1 when token is > 1", async () => {
            const info = effectInfo({ id: "reduce" });
            const token = mockToken({ document: { height: 2, width: 3 } });
            const change = changeObj({ key: "ATL.width", value: null });
            const result = await handleDynamicChanges(info, token, change, "");
            expect(result.value).toBe(-1);
        });
    });

    describe("Enlarge sizing", () => {
        it("sets height to current value when token is <= 1", async () => {
            const info = effectInfo({ id: "enlarge" });
            const token = mockToken({ document: { height: 0.5, width: 2 } });
            const change = changeObj({ key: "ATL.height", value: null });
            const result = await handleDynamicChanges(info, token, change, "");
            expect(result.value).toBe(0.5);
        });

        it("sets height to 1 when token is > 1", async () => {
            const info = effectInfo({ id: "enlarge" });
            const token = mockToken({ document: { height: 3, width: 2 } });
            const change = changeObj({ key: "ATL.height", value: null });
            const result = await handleDynamicChanges(info, token, change, "");
            expect(result.value).toBe(1);
        });

        it("sets width to current value when token is <= 1", async () => {
            const info = effectInfo({ id: "enlarge" });
            const token = mockToken({ document: { height: 2, width: 0.5 } });
            const change = changeObj({ key: "ATL.width", value: null });
            const result = await handleDynamicChanges(info, token, change, "");
            expect(result.value).toBe(0.5);
        });

        it("sets width to 1 when token is > 1", async () => {
            const info = effectInfo({ id: "enlarge" });
            const token = mockToken({ document: { height: 2, width: 3 } });
            const change = changeObj({ key: "ATL.width", value: null });
            const result = await handleDynamicChanges(info, token, change, "");
            expect(result.value).toBe(1);
        });
    });

    describe("save-ability changes (flags.mae.dotsave)", () => {
        it("uses the save value for the dotsave change, ignoring the damage value", async () => {
            const info = effectInfo({ id: "dot", locked: false });
            const change = changeObj({ key: "flags.mae.dotsave", value: "CON" });
            const result = await handleDynamicChanges(info, mockToken(), change, "2d6", "dex");
            expect(result.value).toBe("dex");
        });

        it("keeps the save default when no save value is provided", async () => {
            const info = effectInfo({ id: "dot", locked: false });
            const change = changeObj({ key: "flags.mae.dotsave", value: "CON" });
            const result = await handleDynamicChanges(info, mockToken(), change, "2d6", undefined);
            expect(result.value).toBe("CON");
        });
    });

    it("does not mutate the original change object", async () => {
        const info = effectInfo({ id: "reduce", locked: false });
        const token = mockToken({ document: { height: 3, width: 3 } });
        const change = changeObj({ key: "ATL.height", value: "0" });
        const originalValue = change.value;
        await handleDynamicChanges(info, token, change, "99");
        expect(change.value).toBe(originalValue);
    });

    it("changes unrelated keys are not modified for reduce/enlarge", async () => {
        const info = effectInfo({ id: "reduce" });
        const token = mockToken({ document: { height: 3, width: 3 } });
        const change = changeObj({ key: "system.bonuses.weapon.damage", value: "-1d4" });
        const result = await handleDynamicChanges(info, token, change, "");
        expect(result.value).toBe("-1d4");
    });
});

/* ---------- applyEffectToAllTargets ---------- */

describe("applyEffectToAllTargets", () => {
    beforeEach(() => {
        Object.keys(targetedTokens).forEach(k => delete targetedTokens[k]);
    });

    it("no-ops when no tokens are targeted", async () => {
        await applyEffectToAllTargets("bless");
        expect(effectsAPI.removeEffectOnToken).not.toHaveBeenCalled();
        expect(effectsAPI.addEffectOnToken).not.toHaveBeenCalled();
    });

    it("returns early when effectId is unknown", async () => {
        const token = { id: "t1", name: "Goblin", document: { actorId: "a1" } };
        targetedTokens["t1"] = token;
        await expect(applyEffectToAllTargets("nonexistent")).resolves.toBeUndefined();
        expect(effectsAPI.addEffectOnToken).not.toHaveBeenCalled();
    });

    it("does not resolve inherited object keys as effects", async () => {
        const token = { id: "t1", name: "Goblin", document: { actorId: "a1" } };
        targetedTokens["t1"] = token;
        await expect(applyEffectToAllTargets("constructor")).resolves.toBeUndefined();
        expect(effectsAPI.addEffectOnToken).not.toHaveBeenCalled();
    });

    it("removes existing effect, builds default, adds it to all targeted tokens", async () => {
        const token = { id: "t1", name: "Goblin", document: { actorId: "a1", height: 1, width: 1 } };
        targetedTokens["t1"] = token;

        await applyEffectToAllTargets("bless");

        expect(effectsAPI.removeEffectOnToken).toHaveBeenCalledWith("t1", "Bless");
        expect(effectsAPI.buildDefault).toHaveBeenCalledWith(null, "Bless", expect.any(String));
        expect(effectsAPI.addEffectOnToken).toHaveBeenCalledWith("t1", "Bless", expect.objectContaining({
            origin: "Actor.a1",
        }));
    });

    it("sets effect duration from effectInfo.seconds", async () => {
        const token = { id: "t1", name: "Goblin", document: { actorId: "a1", height: 1, width: 1 } };
        targetedTokens["t1"] = token;

        await applyEffectToAllTargets("bless");

        expect(effectsAPI.addEffectOnToken).toHaveBeenCalledWith(
            "t1",
            "Bless",
            expect.objectContaining({ isTemporary: true, seconds: 60 }),
        );
    });

    it("applies Aid healing to each token", async () => {
        const token = { id: "t1", name: "Goblin", document: { actorId: "a1", height: 1, width: 1 }, actor: { applyDamage: vi.fn() } };
        targetedTokens["t1"] = token;

        await applyEffectToAllTargets("aid", "10");

        expect(token.actor.applyDamage).toHaveBeenCalledWith(-10);
    });

    it("uses the default Aid healing when no value is provided", async () => {
        const token = { id: "t1", name: "Goblin", document: { actorId: "a1", height: 1, width: 1 }, actor: { applyDamage: vi.fn() } };
        targetedTokens["t1"] = token;

        await applyEffectToAllTargets("aid");

        expect(token.actor.applyDamage).toHaveBeenCalledWith(-5);
    });

    it("does not apply NaN healing for a non-numeric Aid value", async () => {
        const token = { id: "t1", name: "Goblin", document: { actorId: "a1", height: 1, width: 1 }, actor: { applyDamage: vi.fn() } };
        targetedTokens["t1"] = token;

        await applyEffectToAllTargets("aid", "lots");

        expect(token.actor.applyDamage).not.toHaveBeenCalled();
    });

    it("continues applying to remaining tokens when one token fails", async () => {
        const token1 = { id: "t1", name: "Goblin", document: { actorId: "a1", height: 1, width: 1 } };
        const token2 = { id: "t2", name: "Orc", document: { actorId: "a2", height: 1, width: 1 } };
        targetedTokens["t1"] = token1;
        targetedTokens["t2"] = token2;
        effectsAPI.removeEffectOnToken.mockRejectedValueOnce(new Error("no permission"));

        await applyEffectToAllTargets("bless");

        expect(effectsAPI.addEffectOnToken).toHaveBeenCalledTimes(1);
        expect(effectsAPI.addEffectOnToken).toHaveBeenCalledWith("t2", "Bless", expect.any(Object));
    });

    it("defaults dot damage to 0 instead of null when no value is given", async () => {
        const token = { id: "t1", name: "Goblin", document: { actorId: "a1", height: 1, width: 1 } };
        targetedTokens["t1"] = token;

        await applyEffectToAllTargets("dot");

        expect(effectsAPI.addEffectOnToken).toHaveBeenCalledWith(
            "t1",
            "Damage Over Time",
            expect.objectContaining({
                changes: expect.arrayContaining([
                    expect.objectContaining({ key: "flags.mae.dot", value: "0" }),
                ]),
            }),
        );
    });

    it("applies the dot effect with damage and save changes", async () => {
        const token = { id: "t1", name: "Goblin", document: { actorId: "a1", height: 1, width: 1 } };
        targetedTokens["t1"] = token;

        await applyEffectToAllTargets("dot", "2d6", "dex");

        expect(effectsAPI.buildDefault).toHaveBeenCalledWith(null, "Damage Over Time", expect.any(String));
        expect(effectsAPI.addEffectOnToken).toHaveBeenCalledWith("t1", "Damage Over Time", expect.objectContaining({
            changes: expect.arrayContaining([
                expect.objectContaining({ key: "flags.mae.dot", value: "2d6" }),
                expect.objectContaining({ key: "flags.mae.dotsave", value: "dex" }),
            ]),
        }));
    });

    it("processes multiple targeted tokens", async () => {
        const token1 = { id: "t1", name: "Goblin", document: { actorId: "a1", height: 1, width: 1 } };
        const token2 = { id: "t2", name: "Orc", document: { actorId: "a2", height: 1, width: 1 } };
        targetedTokens["t1"] = token1;
        targetedTokens["t2"] = token2;

        await applyEffectToAllTargets("bless");

        expect(effectsAPI.removeEffectOnToken).toHaveBeenCalledTimes(2);
        expect(effectsAPI.addEffectOnToken).toHaveBeenCalledTimes(2);
    });
});

/* ---------- applyEffectFromButton ---------- */

describe("applyEffectFromButton", () => {
    beforeEach(() => {
        Object.keys(targetedTokens).forEach(k => delete targetedTokens[k]);
    });

    /** Build a jQuery-like button stub whose data() returns the given values. */
    function button(data) {
        return { data: vi.fn((key) => data[key]) };
    }

    it("forwards the effect id and value from the button data", async () => {
        targetedTokens["t1"] = { id: "t1", name: "Goblin", document: { actorId: "a1", height: 1, width: 1 } };

        await applyEffectFromButton(button({ "effect-id": "aid", "effect-value": "8" }));

        expect(effectsAPI.addEffectOnToken).toHaveBeenCalledWith(
            "t1",
            "Aid",
            expect.objectContaining({
                changes: expect.arrayContaining([
                    expect.objectContaining({ key: "system.attributes.hp.tempmax", value: "8" }),
                ]),
            }),
        );
    });

    it("forwards the save ability stored on the button (regression: DOT lost its save)", async () => {
        targetedTokens["t1"] = { id: "t1", name: "Goblin", document: { actorId: "a1", height: 1, width: 1 } };

        await applyEffectFromButton(button({ "effect-id": "dot", "effect-value": "2d6", "effect-save": "dex" }));

        expect(effectsAPI.addEffectOnToken).toHaveBeenCalledWith(
            "t1",
            "Damage Over Time",
            expect.objectContaining({
                changes: expect.arrayContaining([
                    expect.objectContaining({ key: "flags.mae.dot", value: "2d6" }),
                    expect.objectContaining({ key: "flags.mae.dotsave", value: "dex" }),
                ]),
            }),
        );
    });

    it("defaults the DOT save to CON when the button has no save data", async () => {
        targetedTokens["t1"] = { id: "t1", name: "Goblin", document: { actorId: "a1", height: 1, width: 1 } };

        await applyEffectFromButton(button({ "effect-id": "dot", "effect-value": "1d8" }));

        expect(effectsAPI.addEffectOnToken).toHaveBeenCalledWith(
            "t1",
            "Damage Over Time",
            expect.objectContaining({
                changes: expect.arrayContaining([
                    expect.objectContaining({ key: "flags.mae.dotsave", value: "CON" }),
                ]),
            }),
        );
    });
});

/* ---------- handleCommand ---------- */

describe("handleCommand", () => {
    beforeEach(() => {
        Object.keys(targetedTokens).forEach(k => delete targetedTokens[k]);
    });

    function target() {
        return { id: "t1", name: "Goblin", document: { actorId: "a1", height: 1, width: 1 } };
    }

    it("applies an effect with extra whitespace and mixed case", async () => {
        targetedTokens["t1"] = target();

        await handleCommand({}, "  BLESS  ", {});

        expect(effectsAPI.addEffectOnToken).toHaveBeenCalledWith("t1", "Bless", expect.any(Object));
        expect(ChatMessage.create).toHaveBeenCalled();
    });

    it("collapses repeated whitespace when parsing dot damage and save", async () => {
        targetedTokens["t1"] = target();

        await handleCommand({}, "dot   2d6   dex", {});

        expect(effectsAPI.addEffectOnToken).toHaveBeenCalledWith(
            "t1",
            "Damage Over Time",
            expect.objectContaining({
                changes: expect.arrayContaining([
                    expect.objectContaining({ key: "flags.mae.dot", value: "2d6" }),
                    expect.objectContaining({ key: "flags.mae.dotsave", value: "dex" }),
                ]),
            }),
        );
    });

    it("clears an effect from all targeted tokens", async () => {
        targetedTokens["t1"] = target();

        await handleCommand({}, "clear bless", {});

        expect(effectsAPI.removeEffectOnToken).toHaveBeenCalledWith("t1", "Bless");
    });

    it("warns when no tokens are targeted", async () => {
        await handleCommand({}, "bless", {});

        expect(ui.notifications.warn).toHaveBeenCalledWith(expect.stringContaining("No tokens"));
        expect(effectsAPI.addEffectOnToken).not.toHaveBeenCalled();
    });

    it("warns about unknown effects", async () => {
        await handleCommand({}, "not-an-effect", {});

        expect(ui.notifications.warn).toHaveBeenCalledWith(expect.stringContaining("Unknown effect"));
    });

    it("does not treat inherited object keys as effects", async () => {
        targetedTokens["t1"] = target();

        await handleCommand({}, "constructor", {});

        expect(effectsAPI.addEffectOnToken).not.toHaveBeenCalled();
        expect(ui.notifications.warn).toHaveBeenCalledWith(expect.stringContaining("Unknown effect"));
    });

    it("warns when clearing without naming an effect", async () => {
        await handleCommand({}, "clear", {});

        expect(ui.notifications.warn).toHaveBeenCalledWith(expect.stringContaining("Specify an effect"));
    });

    it("stays silent on empty input", async () => {
        await handleCommand({}, "   ", {});

        expect(ui.notifications.warn).not.toHaveBeenCalled();
    });
});

/* ---------- handleAutoComplete ---------- */

describe("handleAutoComplete", () => {
    function menu(maxEntries = 10) {
        return { maxEntries };
    }

    beforeEach(() => {
        game.chatCommands = {
            createInfoElement: vi.fn((text) => ({ text })),
            createSeparatorElement: vi.fn(() => ({ separator: true })),
        };
    });

    it("suggests deduplicated aliases for the first parameter", () => {
        const entries = handleAutoComplete(menu(), "", "bar");

        expect(entries).toHaveLength(1);
        expect(entries[0].text).toBe("barkskin | bark");
    });

    it("shows help text for an effect that has it", () => {
        const entries = handleAutoComplete(menu(), "", "aid ");

        expect(entries).toHaveLength(1);
        expect(entries[0].text).toContain("Defaults to 5");
    });

    it("does not throw for effects without help text", () => {
        expect(() => handleAutoComplete(menu(), "", "bless ")).not.toThrow();
        expect(handleAutoComplete(menu(), "", "bless ")).toEqual([]);
    });

    it("suggests aliases after the clear sub-command", () => {
        const entries = handleAutoComplete(menu(), "", "clear bar");

        expect(entries).toHaveLength(1);
        expect(entries[0].text).toBe("barkskin | bark");
    });

    it("caps entries at menu.maxEntries", () => {
        const entries = handleAutoComplete(menu(2), "", "");

        expect(entries.length).toBeLessThanOrEqual(2);
    });
});
