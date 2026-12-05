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
