import { describe, it, expect, beforeEach } from "vitest";
import { EFFECTS } from "../src/effect-data.js";
import { targetedTokens } from "../src/morby-active-effects.js";

/* ---------- _toChatMessage output ---------- */

describe("toChatMessage formatting", () => {
    beforeEach(() => {
        Object.keys(targetedTokens).forEach(k => delete targetedTokens[k]);
    });

    it("formats single-target message with singular verb", () => {
        targetedTokens["t1"] = { name: "Goblin" };
        const msg = EFFECTS.bless.toChatMessage();
        expect(msg).toContain("Goblin");
        expect(msg).toContain("is");
        expect(msg).toContain("blessed");
        expect(msg).toContain("Apply Effect");
    });

    it("formats multi-target message with 'and' before last name and plural verb", () => {
        targetedTokens["t1"] = { name: "Goblin" };
        targetedTokens["t2"] = { name: "Orc" };
        targetedTokens["t3"] = { name: "Troll" };
        const msg = EFFECTS.bane.toChatMessage();
        expect(msg).toContain("Goblin, Orc and");
        expect(msg).toContain("Troll");
        expect(msg).toContain("are");
        expect(msg).toContain("baned");
    });

    it("includes user-supplied value in the text", () => {
        targetedTokens["t1"] = { name: "Fighter" };
        const msg = EFFECTS.aid.toChatMessage("15");
        expect(msg).toContain("15");
        expect(msg).toContain("aided");
    });

    it("includes damage and save ability for the dot effect", () => {
        targetedTokens["t1"] = { name: "Goblin" };
        const msg = EFFECTS.dot.toChatMessage("2d6", "dex");
        expect(msg).toContain("2d6");
        expect(msg).toContain("DEX");
        expect(msg).toContain("data-effect-save='dex'");
    });

    it("defaults the dot save ability to CON when none provided", () => {
        targetedTokens["t1"] = { name: "Goblin" };
        const msg = EFFECTS.dot.toChatMessage("2d6");
        expect(msg).toContain("CON");
    });

    it("falls back to default value when none provided", () => {
        targetedTokens["t1"] = { name: "Wizard" };
        const msg = EFFECTS.aid.toChatMessage();
        expect(msg).toContain("5");
    });

    it("escapes single quotes in the apply button data attributes", () => {
        targetedTokens["t1"] = { name: "Goblin" };
        const msg = EFFECTS.aid.toChatMessage("5'+3");
        expect(msg).toContain("&#39;");
        expect(msg).toContain("data-effect-value");
    });

    it("escapes HTML in token names", () => {
        targetedTokens["t1"] = { name: "<img src=x onerror=alert(1)>" };
        const msg = EFFECTS.bless.toChatMessage();
        expect(msg).not.toContain("<img");
        expect(msg).toContain("&lt;img");
    });

    it("escapes HTML in user-supplied values", () => {
        targetedTokens["t1"] = { name: "Goblin" };
        const msg = EFFECTS.aid.toChatMessage("<script>alert(1)</script>");
        expect(msg).not.toContain("<script>");
        expect(msg).toContain("&lt;script&gt;");
    });

    it("every effect's apply button references its own effect id", () => {
        targetedTokens["t1"] = { name: "Goblin" };
        for (const key of Object.keys(EFFECTS)) {
            const info = EFFECTS[key];
            const msg = info.toChatMessage();
            expect(msg).toContain(`data-effect-id='${info.id}'`);
        }
    });
});

describe("EFFECTS auto-generation", () => {
    it("contains every primary key from _EFFECT_INFO's commands field", () => {
        expect(EFFECTS.aid).toBeDefined();
        expect(EFFECTS.bane).toBeDefined();
        expect(EFFECTS.barkskin).toBeDefined();
        expect(EFFECTS.bless).toBeDefined();
        expect(EFFECTS.confusion).toBeDefined();
        expect(EFFECTS.weird).toBeDefined();
    });

    it("maps secondary aliases to the same info object as the primary key", () => {
        expect(EFFECTS.bark).toBe(EFFECTS.barkskin);
        expect(EFFECTS.bb).toBe(EFFECTS["blood-boil"]);
        expect(EFFECTS.df).toBe(EFFECTS["divine-favor"]);
        expect(EFFECTS.es).toBe(EFFECTS["ensnaring-strike"]);
        expect(EFFECTS.goa).toBe(EFFECTS["gift-of-alacrity"]);
        expect(EFFECTS.gm).toBe(EFFECTS["greater-malison"]);
        expect(EFFECTS.ii).toBe(EFFECTS["id-insinuation"]);
        expect(EFFECTS.im).toBe(EFFECTS.immolation);
        expect(EFFECTS.ib).toBe(EFFECTS["initiative-bonus"]);
        expect(EFFECTS["init-bonus"]).toBe(EFFECTS["initiative-bonus"]);
        expect(EFFECTS.kw).toBe(EFFECTS["killing-winds"]);
        expect(EFFECTS.lace).toBe(EFFECTS.lacerated);
        expect(EFFECTS.maa).toBe(EFFECTS["melfs-acid-arrow"]);
        expect(EFFECTS["acid-arrow"]).toBe(EFFECTS["melfs-acid-arrow"]);
        expect(EFFECTS.pk).toBe(EFFECTS["phantasmal-killer"]);
        expect(EFFECTS.pkiller).toBe(EFFECTS["phantasmal-killer"]);
        expect(EFFECTS.rb).toBe(EFFECTS["reality-break"]);
        expect(EFFECTS.rbreak).toBe(EFFECTS["reality-break"]);
        expect(EFFECTS.regen).toBe(EFFECTS.regenerate);
        expect(EFFECTS.sm).toBe(EFFECTS["searing-smite"]);
        expect(EFFECTS.ss).toBe(EFFECTS["synaptic-static"]);
        expect(EFFECTS.tcb).toBe(EFFECTS["tashas-caustic-brew"]);
        expect(EFFECTS["caustic-brew"]).toBe(EFFECTS["tashas-caustic-brew"]);
        expect(EFFECTS.vs).toBe(EFFECTS["vitriolic-sphere"]);
        expect(EFFECTS.vsphere).toBe(EFFECTS["vitriolic-sphere"]);
        expect(EFFECTS.vp).toBe(EFFECTS["voracious-poison"]);
        expect(EFFECTS.vpoison).toBe(EFFECTS["voracious-poison"]);
    });

    it("provides toChatMessage on every entry", () => {
        for (const key of Object.keys(EFFECTS)) {
            const info = EFFECTS[key];
            expect(info.toChatMessage).toBeInstanceOf(Function);
        }
    });

    it("every entry has required fields", () => {
        for (const key of Object.keys(EFFECTS)) {
            const info = EFFECTS[key];
            expect(info.id).toBeTypeOf("string");
            expect(info.name).toBeTypeOf("string");
            expect(info.icon).toBeTypeOf("string");
            expect(info.commands).toBeTypeOf("string");
            expect(Array.isArray(info.changes)).toBe(true);
            expect(typeof info.seconds).toBe("number");
        }
    });

    it("enlarge and reduce are distinct info objects", () => {
        expect(EFFECTS.enlarge).not.toBe(EFFECTS.reduce);
    });
});

describe("bonus change keys", () => {
    const attackTypes = ["mwak", "rwak", "msak", "rsak"];
    const weaponAttacks = ["mwak", "rwak"];
    const uniqueEffects = () => [...new Set(Object.values(EFFECTS))];

    it("applies all-attack bonuses to every attack type explicitly", () => {
        for (const id of ["bless", "bane", "synaptic-static"]) {
            const keys = EFFECTS[id].changes
                .map((change) => change.key)
                .filter((key) => key.endsWith(".attack"));
            expect(keys.sort()).toEqual(attackTypes.map((type) => `system.bonuses.${type}.attack`).sort());
        }
    });

    it("applies weapon damage bonuses to melee and ranged weapon attacks only", () => {
        for (const id of ["divine-favor", "enlarge", "reduce"]) {
            const keys = EFFECTS[id].changes
                .map((change) => change.key)
                .filter((key) => key.startsWith("system.bonuses.") && key.endsWith(".damage"));
            expect(keys.sort()).toEqual(weaponAttacks.map((type) => `system.bonuses.${type}.damage`).sort());
        }
    });

    it("does not rely on non-canonical shorthand keys", () => {
        for (const info of uniqueEffects()) {
            for (const change of info.changes) {
                expect(change.key).not.toBe("system.bonuses.All-Attacks");
                expect(change.key).not.toBe("system.bonuses.weapon.damage");
            }
        }
    });

    it("stores initiative bonuses in the module flag with a leading +", () => {
        for (const id of ["gift-of-alacrity", "initiative-bonus"]) {
            const keys = EFFECTS[id].changes.map((change) => change.key);
            expect(keys).toContain("flags.mae.initBonus");

            for (const change of EFFECTS[id].changes) {
                if (change.key !== "flags.mae.initBonus") continue;
                expect(change.mode).toBe(2);
                expect(change.value.startsWith("+")).toBe(true);
                expect(change.value).toBe("+1d8");
            }
        }
    });

    it("does not write initiative bonuses to the system init.bonus path", () => {
        for (const info of uniqueEffects()) {
            for (const change of info.changes) {
                expect(change.key).not.toBe("system.attributes.init.bonus");
            }
        }
    });
});
