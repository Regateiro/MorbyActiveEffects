/**
 * Normalise a value used as an ActiveEffect change on `system.attributes.init.bonus`.
 *
 * Initiative bonuses are combined by concatenating formula strings, so the value
 * must be a signed expression. Existing `+`/`-` signs and blank values are
 * preserved; everything else (including bare numbers and `@` roll-data lookups)
 * gets a leading `+`, so `"2"` + `"@abilities.dex.mod"` becomes
 * `"2+@abilities.dex.mod"` rather than `"2@abilities.dex.mod"`.
 * @param {*} value Raw bonus value (user input or legacy effect data)
 * @returns {string} Normalised formula fragment
 */
export function normalizeInitiativeBonus(value) {
    const text = value == null ? "" : String(value).trim();
    if (text === "") return "";
    if (text.startsWith("+") || text.startsWith("-")) return text;
    return `+${text}`;
}

/**
 * Escape a value for safe interpolation into HTML text or attribute values.
 * Covers the characters that can break out of text nodes or quoted attributes.
 * @param {*} value Value to escape (coerced to string)
 * @returns {string} HTML-safe string
 */
export function escapeHtml(value) {
    return String(value)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}
