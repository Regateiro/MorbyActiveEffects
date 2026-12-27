import { vi, beforeEach } from "vitest";

/**
 * Mock the entry module so chat-commands.js and effects.js share a clean
 * targetedTokens object without running the module's Hooks registrations.
 */
vi.mock("../src/morby-active-effects.js", async () => {
    const actual = await vi.importActual("../src/morby-active-effects.js");
    return {
        targetedTokens: actual.targetedTokens,
    };
});

/**
 * Mock the native ActiveEffect helpers for command/turn-processing tests.
 * The helpers themselves are unit-tested in active-effects.test.js.
 */
vi.mock("../src/active-effects.js", () => ({
    EFFECT_MODE: { CUSTOM: 0, MULTIPLY: 1, ADD: 2, DOWNGRADE: 3, UPGRADE: 4, OVERRIDE: 5 },
    buildEffect: vi.fn(({ name, icon, origin, seconds }) => ({
        label: name,
        icon,
        origin,
        seconds,
        changes: [],
    })),
    addEffect: vi.fn(),
    removeEffect: vi.fn(),
}));

/* ---------- Foundry global mocks ---------- */

/** Mock Hooks: tracks registered callbacks for test-level firing (e.g. "ready") */
let hookRegistry = {};
let onceRegistry = {};

globalThis.Hooks = {
    on: vi.fn((event, fn) => {
        (hookRegistry[event] ??= []).push(fn);
    }),
    once: vi.fn((event, fn) => {
        onceRegistry[event] = fn;
    }),
    callAll: vi.fn((event, ...args) => {
        (hookRegistry[event] ?? []).forEach((fn) => fn(...args));
        if (onceRegistry[event]) {
            onceRegistry[event](...args);
            delete onceRegistry[event];
        }
    }),
    /** Test helper: fire all callbacks for an event */
    _fire(event, ...args) {
        return Hooks.callAll(event, ...args);
    },
    /** Test helper: reset registry between tests */
    _reset() {
        hookRegistry = {};
        onceRegistry = {};
    },
};

/** Mock game object — reset per test via beforeEach */
const freshGame = () => {
    const user = { isGM: true, _id: "test-gm" };
    return {
        user,
        users: { activeGM: user },
        modules: {
            get: vi.fn().mockReturnValue(null),
        },
        combat: null,
        scenes: [],
        time: { worldTime: 0 },
        actors: {
            tokens: {},
            filter: vi.fn().mockReturnValue([]),
            get: vi.fn(),
        },
        messages: {
            get: vi.fn().mockReturnValue({ delete: vi.fn() }),
        },
    };
};

globalThis.game = Object.defineProperties(freshGame(), {
    userId: { get() { return this.user._id; }, configurable: true },
});

/** Foundry UI notification stub */
globalThis.ui = {
    notifications: {
        warn: vi.fn(),
    },
};

/** Foundry CONFIG stub (round timing) */
globalThis.CONFIG = {
    time: { roundTime: 6 },
};

/** Mock Roll — evaluates to a fixed total unless overridden via mockRollTotal */
let mockRollTotal = 10;
let mockRollShouldThrow = false;

globalThis.Roll = class MockRoll {
    constructor(formula) {
        if (mockRollShouldThrow) throw new Error("Invalid formula");
        this._formula = String(formula);
        this.total = mockRollTotal;
    }
    async evaluate() {
        return this;
    }
    async toMessage(..._args) {
        // no-op in tests
    }
};

/** Convenience: set the total the next Roll will produce */
globalThis.setRollTotal = (n) => {
    mockRollTotal = n;
};

/** Convenience: make the next Roll throw on construction */
globalThis.setRollThrow = (shouldThrow = true) => {
    mockRollShouldThrow = shouldThrow;
};

globalThis.ChatMessage = {
    create: vi.fn(),
};

globalThis.$ = vi.fn(() => ({
    on: vi.fn().mockReturnThis(),
    off: vi.fn().mockReturnThis(),
    data: vi.fn(),
    closest: vi.fn(() => ({ data: vi.fn() })),
}));

/** Minimal Token stubs */
globalThis.Token = class MockToken {};

/* ---------- Reset per test ---------- */

beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, "error").mockImplementation(() => {});
    // Reset game to a fresh copy
    Object.assign(globalThis.game, freshGame());
    // Reset mock roll helpers
    mockRollTotal = 10;
    mockRollShouldThrow = false;
    Hooks._reset();
});
