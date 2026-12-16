import js from "@eslint/js";
import globals from "globals";

export default [
    {
        ignores: ["node_modules/**", "coverage/**", "src/module.zip"],
    },
    js.configs.recommended,
    {
        files: ["src/**/*.js", "tests/**/*.js"],
        languageOptions: {
            ecmaVersion: "latest",
            sourceType: "module",
            globals: {
                ...globals.browser,
                ...globals.node,
                game: "readonly",
                Hooks: "readonly",
                canvas: "readonly",
                ui: "readonly",
                $: "readonly",
                Token: "readonly",
                Actor: "readonly",
                Item: "readonly",
                Combat: "readonly",
                ChatMessage: "readonly",
                Roll: "readonly",
            },
        },
        rules: {
            "no-unused-vars": ["warn", { argsIgnorePattern: "^_" }],
            "no-undef": "off",
            "no-extra-semi": "off",
            "no-case-declarations": "off",
        },
    },
];
