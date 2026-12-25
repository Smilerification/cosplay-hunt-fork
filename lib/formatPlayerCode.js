/** Formats a player's capture code as 4 digits, or "----" if there is none. */
export function formatPlayerCode(code) {
    return code ? String(code).padStart(4, "0") : "----";
}
