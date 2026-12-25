/** Logs the useful parts of a Supabase database error. */
export function logDbError(message, error) {
    console.error(`❌ ${message}:`, {
        code: error.code,
        message: error.message,
        details: error.details,
        hint: error.hint,
    });
}
