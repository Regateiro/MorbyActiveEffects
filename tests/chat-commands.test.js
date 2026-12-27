import { describe, it, expect, vi, beforeEach } from "vitest";
import { handleDynamicChanges, applyEffectToAllTargets, applyEffectFromButton, handleCommand, handleAutoComplete } from "../src/chat-commands.js";
import { addEffect, buildEffect, removeEffect } from "../src/active-effects.js";
import { effectInfo, changeObj, mockToken } from "./helpers.js";
import { targetedTokens } from "../src/morby-active-effects.js";

/** Build a targeted-token stub with an actor that can receive effects. */
function targetToken(id = "t1") {
    return {
        id,
        name: id === "t1" ? "Goblin" : "Orc",
        document: { actorId: `a-${id}`, height: 1, width: 1 },
        actor: { applyDamage: vi.fn() },
    };
}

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
        const change = changeObj({ key: "system.bonuses.mwak.damage", value: "-1d4" });
        const result = await handleDynamicChanges(info, token, change, "");
        expect(result.value).toBe("-1d4");
    });

    describe("initiative bonus value normalisation", () => {
        const initInfo = effectInfo({ id: "initiative-bonus", locked: false });
        const initChange = (value = "+1d8") =>
            changeObj({ key: "flags.mae.initBonus", value });

        it("prefixes a bare user value with +", async () => {
            const result = await handleDynamicChanges(initInfo, mockToken(), initChange(), "5");
            expect(result.value).toBe("+5");
        });

        it("prefixes a bare dice formula with +", async () => {
            const result = await handleDynamicChanges(initInfo, mockToken(), initChange(), "1d8");
            expect(result.value).toBe("+1d8");
        });

        it("keeps an explicit + or - sign", async () => {
            const plus = await handleDynamicChanges(initInfo, mockToken(), initChange(), "+2d4");
            const minus = await handleDynamicChanges(initInfo, mockToken(), initChange(), "-1");
            expect(plus.value).toBe("+2d4");
            expect(minus.value).toBe("-1");
        });

        it("prefixes @ roll-data lookups with +", async () => {
            const result = await handleDynamicChanges(
                initInfo,
                mockToken(),
                initChange(),
                "@abilities.dex.mod",
            );
            expect(result.value).toBe("+@abilities.dex.mod");
        });

        it("trims whitespace before normalising", async () => {
            const result = await handleDynamicChanges(initInfo, mockToken(), initChange(), " 1d8 ");
            expect(result.value).toBe("+1d8");
        });

        it("normalises the default value when no user value is supplied", async () => {
            const result = await handleDynamicChanges(
                initInfo,
                mockToken(),
                initChange("1d8"),
                "",
            );
            expect(result.value).toBe("+1d8");
        });

        it("leaves the locked default value signed", async () => {
            const locked = effectInfo({ id: "gift-of-alacrity", locked: true });
            const result = await handleDynamicChanges(
                locked,
                mockToken(),
                initChange(),
                "ignored",
            );
            expect(result.value).toBe("+1d8");
        });
    });
});

/* ---------- applyEffectToAllTargets ---------- */

describe("applyEffectToAllTargets", () => {
    beforeEach(() => {
        Object.keys(targetedTokens).forEach(k => delete targetedTokens[k]);
    });

    it("no-ops when no tokens are targeted", async () => {
        await applyEffectToAllTargets("bless");
        expect(addEffect).not.toHaveBeenCalled();
    });

    it("returns early when effectId is unknown", async () => {
        targetedTokens["t1"] = targetToken();
        await expect(applyEffectToAllTargets("nonexistent")).resolves.toBeUndefined();
        expect(addEffect).not.toHaveBeenCalled();
    });

    it("does not resolve inherited object keys as effects", async () => {
        targetedTokens["t1"] = targetToken();
        await expect(applyEffectToAllTargets("constructor")).resolves.toBeUndefined();
        expect(addEffect).not.toHaveBeenCalled();
    });

    it("builds the effect and adds it to each targeted token actor", async () => {
        const token = targetToken();
        targetedTokens["t1"] = token;

        await applyEffectToAllTargets("bless");

        expect(buildEffect).toHaveBeenCalledWith(expect.objectContaining({
            name: "Bless",
            icon: expect.any(String),
            origin: "Actor.a-t1",
            seconds: 60,
        }));
        expect(addEffect).toHaveBeenCalledWith(
            token.actor,
            "Bless",
            expect.objectContaining({ origin: "Actor.a-t1" }),
        );
    });

    it("applies Aid healing to each token", async () => {
        const token = targetToken();
        targetedTokens["t1"] = token;

        await applyEffectToAllTargets("aid", "10");

        expect(token.actor.applyDamage).toHaveBeenCalledWith(-10);
    });

    it("uses the default Aid healing when no value is provided", async () => {
        const token = targetToken();
        targetedTokens["t1"] = token;

        await applyEffectToAllTargets("aid");

        expect(token.actor.applyDamage).toHaveBeenCalledWith(-5);
    });

    it("does not apply NaN healing for a non-numeric Aid value", async () => {
        const token = targetToken();
        targetedTokens["t1"] = token;

        await applyEffectToAllTargets("aid", "lots");

        expect(token.actor.applyDamage).not.toHaveBeenCalled();
    });

    it("continues applying to remaining tokens when one token fails", async () => {
        const token1 = targetToken("t1");
        const token2 = targetToken("t2");
        targetedTokens["t1"] = token1;
        targetedTokens["t2"] = token2;
        addEffect.mockRejectedValueOnce(new Error("no permission"));

        await applyEffectToAllTargets("bless");

        expect(addEffect).toHaveBeenCalledTimes(2);
        expect(addEffect).toHaveBeenLastCalledWith(token2.actor, "Bless", expect.any(Object));
    });

    it("defaults dot damage to 0 instead of null when no value is given", async () => {
        const token = targetToken();
        targetedTokens["t1"] = token;

        await applyEffectToAllTargets("dot");

        expect(addEffect).toHaveBeenCalledWith(token.actor, "Damage Over Time", expect.objectContaining({
            changes: expect.arrayContaining([
                expect.objectContaining({ key: "flags.mae.dot", value: "0" }),
            ]),
        }));
    });

    it("applies the dot effect with damage and save changes", async () => {
        const token = targetToken();
        targetedTokens["t1"] = token;

        await applyEffectToAllTargets("dot", "2d6", "dex");

        expect(buildEffect).toHaveBeenCalledWith(expect.objectContaining({ name: "Damage Over Time" }));
        expect(addEffect).toHaveBeenCalledWith(token.actor, "Damage Over Time", expect.objectContaining({
            changes: expect.arrayContaining([
                expect.objectContaining({ key: "flags.mae.dot", value: "2d6" }),
                expect.objectContaining({ key: "flags.mae.dotsave", value: "dex" }),
            ]),
        }));
    });

    it("processes multiple targeted tokens", async () => {
        const token1 = targetToken("t1");
        const token2 = targetToken("t2");
        targetedTokens["t1"] = token1;
        targetedTokens["t2"] = token2;

        await applyEffectToAllTargets("bless");

        expect(addEffect).toHaveBeenCalledTimes(2);
        expect(addEffect).toHaveBeenCalledWith(token1.actor, "Bless", expect.any(Object));
        expect(addEffect).toHaveBeenCalledWith(token2.actor, "Bless", expect.any(Object));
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
        const token = targetToken();
        targetedTokens["t1"] = token;

        await applyEffectFromButton(button({ "effect-id": "aid", "effect-value": "8" }));

        expect(addEffect).toHaveBeenCalledWith(
            token.actor,
            "Aid",
            expect.objectContaining({
                changes: expect.arrayContaining([
                    expect.objectContaining({ key: "system.attributes.hp.tempmax", value: "8" }),
                ]),
            }),
        );
    });

    it("forwards the save ability stored on the button (regression: DOT lost its save)", async () => {
        const token = targetToken();
        targetedTokens["t1"] = token;

        await applyEffectFromButton(button({ "effect-id": "dot", "effect-value": "2d6", "effect-save": "dex" }));

        expect(addEffect).toHaveBeenCalledWith(
            token.actor,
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
        const token = targetToken();
        targetedTokens["t1"] = token;

        await applyEffectFromButton(button({ "effect-id": "dot", "effect-value": "1d8" }));

        expect(addEffect).toHaveBeenCalledWith(
            token.actor,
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

    it("applies an effect with extra whitespace and mixed case", async () => {
        const token = targetToken();
        targetedTokens["t1"] = token;

        await handleCommand({}, "  BLESS  ", {});

        expect(addEffect).toHaveBeenCalledWith(token.actor, "Bless", expect.any(Object));
        expect(ChatMessage.create).toHaveBeenCalled();
    });

    it("collapses repeated whitespace when parsing dot damage and save", async () => {
        const token = targetToken();
        targetedTokens["t1"] = token;

        await handleCommand({}, "dot   2d6   dex", {});

        expect(addEffect).toHaveBeenCalledWith(
            token.actor,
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
        const token = targetToken();
        targetedTokens["t1"] = token;

        await handleCommand({}, "clear bless", {});

        expect(removeEffect).toHaveBeenCalledWith(token.actor, "Bless");
    });

    it("continues clearing remaining tokens when removing from one fails", async () => {
        const token1 = targetToken("t1");
        const token2 = targetToken("t2");
        targetedTokens["t1"] = token1;
        targetedTokens["t2"] = token2;
        removeEffect.mockRejectedValueOnce(new Error("no permission"));

        await handleCommand({}, "clear bless", {});

        expect(removeEffect).toHaveBeenCalledTimes(2);
        expect(removeEffect).toHaveBeenLastCalledWith(token2.actor, "Bless");
        expect(console.error).toHaveBeenCalled();
    });

    it("skips tokens the user does not own when clearing", async () => {
        const owned = targetToken("t1");
        const foreign = targetToken("t2");
        owned.actor.isOwner = true;
        foreign.actor.isOwner = false;
        targetedTokens["t1"] = owned;
        targetedTokens["t2"] = foreign;

        await handleCommand({}, "clear bless", {});

        expect(removeEffect).toHaveBeenCalledTimes(1);
        expect(removeEffect).toHaveBeenCalledWith(owned.actor, "Bless");
    });

    it("warns when no tokens are targeted", async () => {
        await handleCommand({}, "bless", {});

        expect(ui.notifications.warn).toHaveBeenCalledWith(expect.stringContaining("No tokens"));
        expect(addEffect).not.toHaveBeenCalled();
    });

    it("warns about unknown effects", async () => {
        await handleCommand({}, "not-an-effect", {});

        expect(ui.notifications.warn).toHaveBeenCalledWith(expect.stringContaining("Unknown effect"));
    });

    it("does not treat inherited object keys as effects", async () => {
        targetedTokens["t1"] = targetToken();

        await handleCommand({}, "constructor", {});

        expect(addEffect).not.toHaveBeenCalled();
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
