/**
 * An expected failure whose message may be shown to the player.
 *
 * Production hides the message of any error thrown by a server action (React
 * error #441), so actions must return these with toActionFailure instead.
 */
export class UserFacingError extends Error {
    constructor(message) {
        super(message);
        this.name = "UserFacingError";
    }
}

/** Converts an expected error to a failed result; rethrows anything else. */
export function toActionFailure(err) {
    if (err instanceof UserFacingError) {
        return { ok: false, error: err.message };
    }
    throw err;
}
