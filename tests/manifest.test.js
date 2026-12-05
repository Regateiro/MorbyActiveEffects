import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";

const manifest = JSON.parse(
    readFileSync(new URL("../src/module.json", import.meta.url), "utf8"),
);
const requiredModules = (manifest.relationships?.requires ?? []).map((entry) => entry.id);

describe("module manifest", () => {
    it("does not require active-effect-manager-lib", () => {
        expect(requiredModules).not.toContain("active-effect-manager-lib");
    });

    it("does not require smarttarget", () => {
        expect(requiredModules).not.toContain("smarttarget");
    });

    it("does not require bettercombatdamage", () => {
        expect(requiredModules).not.toContain("bettercombatdamage");
    });

    it("still requires the chat commands library", () => {
        expect(requiredModules).toContain("_chatcommands");
    });

    it("still requires ATL for token sizing", () => {
        expect(requiredModules).toContain("ATL");
    });
});
